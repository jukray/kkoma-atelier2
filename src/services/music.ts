// 배경음악. 음원 파일 없이 화면마다 다른 잔잔한 곡을 즉석에서 연주합니다.
import { audioContext, audioReady } from './audio';

export type Track = 'home' | 'draw' | 'care' | 'sea' | 'space' | 'park' | 'dino' | 'snow' | 'candy' | 'sky' | 'story' | 'night';

interface Song {
  bpm: number;
  /** 으뜸음 (MIDI) */
  root: number;
  /** 화음 진행: 음계의 몇 번째 음에서 시작하는지 */
  chords: number[];
  wave: OscillatorType;
  /** 가락이 울리는 빈도 0~1 */
  density: number;
  minor?: boolean;
}

const SONGS: Record<Track, Song> = {
  home: { bpm: 92, root: 60, chords: [0, 5, 3, 4], wave: 'triangle', density: 0.6 },
  draw: { bpm: 72, root: 57, chords: [0, 3, 0, 4], wave: 'sine', density: 0.4 },
  care: { bpm: 100, root: 62, chords: [0, 3, 4, 0], wave: 'triangle', density: 0.65 },
  sea: { bpm: 76, root: 58, chords: [0, 2, 3, 4], wave: 'sine', density: 0.5 },
  space: { bpm: 66, root: 55, chords: [0, 5, 2, 3], wave: 'sine', density: 0.45 },
  park: { bpm: 116, root: 60, chords: [0, 4, 3, 4], wave: 'triangle', density: 0.75 },
  dino: { bpm: 96, root: 53, chords: [0, 3, 5, 4], wave: 'triangle', density: 0.6 },
  snow: { bpm: 80, root: 65, chords: [0, 5, 3, 4], wave: 'sine', density: 0.6 },
  candy: { bpm: 112, root: 64, chords: [0, 3, 0, 4], wave: 'triangle', density: 0.7 },
  sky: { bpm: 74, root: 63, chords: [0, 2, 5, 3], wave: 'sine', density: 0.5 },
  story: { bpm: 68, root: 60, chords: [0, 3, 5, 4], wave: 'sine', density: 0.35 },
  night: { bpm: 56, root: 57, chords: [0, 3, 0, 4], wave: 'sine', density: 0.3 },
};
const SCALE = [0, 2, 4, 5, 7, 9, 11];
const PENTA = [0, 2, 4, 7, 9];
const VOLUME = 0.5;

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
const degree = (root: number, d: number) => root + SCALE[d % 7]! + 12 * Math.floor(d / 7);

let enabled = true;
let held = false;
let track: Track | null = null;
let timer: ReturnType<typeof setInterval> | undefined;
let out: GainNode | null = null;
let step = 0;
let nextAt = 0;
let motif: number[] = [];

function voice(c: AudioContext, freq: number, at: number, dur: number, peak: number, attack: number, wave: OscillatorType) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = wave;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(peak, at + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(out!);
  o.start(at);
  o.stop(at + dur + 0.05);
}

/** 두 마디 가락을 만들어 되풀이하고, 가끔 새로 바꿔 지루하지 않게 합니다. */
function compose(density: number) {
  let n = 2 + ((Math.random() * 3) | 0);
  return Array.from({ length: 16 }, (_, i) => {
    if (Math.random() > (i % 4 === 0 ? density + 0.3 : density * 0.7)) return -1;
    n = Math.max(0, Math.min(9, n + ((Math.random() * 5) | 0) - 2));
    return n;
  });
}

function play(c: AudioContext, song: Song, at: number, beat: number) {
  const inBar = step % 8;
  const chord = song.chords[Math.floor(step / 8) % song.chords.length]!;
  if (step % 64 === 0) motif = compose(song.density);
  if (inBar === 0) {
    for (const d of [0, 2, 4]) voice(c, hz(degree(song.root - 12, chord + d)), at, beat * 4.2, 0.035, beat * 0.8, 'sine');
    voice(c, hz(degree(song.root - 24, chord)), at, beat * 1.8, 0.07, 0.03, 'sine');
  }
  if (inBar === 4) voice(c, hz(degree(song.root - 24, chord + 4)), at, beat * 1.4, 0.045, 0.03, 'sine');
  const n = motif[step % 16]!;
  if (n >= 0) voice(c, hz(song.root + 12 + PENTA[n % 5]! + 12 * Math.floor(n / 5)), at, beat * 1.3, 0.05, 0.012, song.wave);
}

function tick() {
  if (!track || !audioReady()) return;
  const c = audioContext()!;
  if (!out) {
    out = c.createGain();
    out.gain.value = 0;
    out.connect(c.destination);
  }
  // 누군가 말하는 동안에는 작게 연주합니다.
  const talking = !!window.speechSynthesis?.speaking || speakers > 0;
  out.gain.setTargetAtTime(talking ? VOLUME * 0.3 : VOLUME, c.currentTime, 0.25);
  if (nextAt < c.currentTime) nextAt = c.currentTime + 0.06;
  const song = SONGS[track];
  const beat = 60 / song.bpm;
  while (nextAt < c.currentTime + 0.4) {
    play(c, song, nextAt, beat);
    nextAt += beat / 2;
    step++;
  }
}

function sync() {
  const on = enabled && !held && track !== null;
  if (on && !timer) timer = setInterval(tick, 120);
  if (!on) {
    clearInterval(timer);
    timer = undefined;
    silence();
  }
}

/** 이미 예약한 음까지 부드럽게 지웁니다. */
function silence() {
  const old = out;
  out = null;
  if (!old) return;
  old.gain.cancelScheduledValues(old.context.currentTime);
  old.gain.setTargetAtTime(0, old.context.currentTime, 0.15);
  setTimeout(() => old.disconnect(), 1500);
}

let speakers = 0;
export const music = {
  play(next: Track) {
    if (next === track) return;
    track = next;
    step = 0;
    nextAt = 0;
    silence();
    sync();
  },
  setEnabled(v: boolean) {
    if (v === enabled) return;
    enabled = v;
    sync();
  },
  /** 녹음하는 동안에는 멈춥니다. */
  hold(v: boolean) {
    held = v;
    sync();
  },
  /** 녹음된 목소리가 나오는 동안 작게 */
  duck(v: boolean) {
    speakers = v ? 1 : 0;
  },
  get state() {
    return { track, playing: !!timer };
  },
};
