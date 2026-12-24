// 글을 못 읽는 아이를 위한 음성 안내.
// 앱의 문장은 미리 녹음한 자연스러운 목소리로 읽고, 녹음에 없는 글(직접 지은 제목 등)만 기기 음성으로 읽습니다.
import { plan, type Clip } from '../domain/speechplan';
import { audioContext } from './audio';
import { music } from './music';
import { stretch } from './stretch';

export interface Narrator {
  speak(text: string, instead?: string): void;
  stop(): void;
}

interface Index {
  /** 목소리를 만든 엔진 */
  voice?: string;
  files: string[];
  /** 조각 → [꾸러미 번호, 시작, 길이] */
  clips: Record<string, [number, number, number]>;
}

const BASE = './voice/';

/** 녹음 꾸러미를 받아 조각을 꺼냅니다. */
class VoiceBank {
  private index: Promise<Index | null> | null = null;
  private packs = new Map<number, Promise<ArrayBuffer>>();
  private decoded = new Map<string, AudioBuffer>();

  open() {
    return (this.index ??= fetch(`${BASE}index.json`).then((r) => (r.ok ? (r.json() as Promise<Index>) : null)).catch(() => null).then((v) => {
      if (!v) this.index = null; // 다음에 다시 시도
      return v;
    }));
  }

  private pack(i: Index, n: number) {
    let p = this.packs.get(n);
    if (!p) {
      p = fetch(BASE + i.files[n]).then((r) => {
        if (!r.ok) throw new Error('voice pack');
        return r.arrayBuffer();
      });
      p.catch(() => this.packs.delete(n));
      this.packs.set(n, p);
    }
    return p;
  }

  async clip(ctx: AudioContext, key: string): Promise<AudioBuffer> {
    const hit = this.decoded.get(key);
    if (hit) return hit;
    const i = (await this.open())!;
    const [n, at, size] = i.clips[key]!;
    const buffer = await ctx.decodeAudioData((await this.pack(i, n)).slice(at, at + size));
    this.decoded.set(key, buffer);
    if (this.decoded.size > 60) this.decoded.delete(this.decoded.keys().next().value!);
    return buffer;
  }

  /** 오프라인에서도 말할 수 있도록 공용 꾸러미와 우리 펫 이름을 미리 받아 둡니다. */
  async prepare(names: string[]) {
    const i = await this.open();
    if (!i) return;
    const wanted = new Set(i.files.flatMap((f, n) => (f.startsWith('name-') ? [] : [n])));
    for (const name of names) if (i.clips[name]) wanted.add(i.clips[name]![0]);
    for (const n of wanted) await this.pack(i, n).catch(() => {});
  }
}

/** 기기에 있는 한국어 목소리 중 자연스러운 것을 고릅니다. */
function koreanVoice(synth: SpeechSynthesis) {
  const score = (v: SpeechSynthesisVoice) =>
    (/natural|neural|premium|enhanced|online|google|siri/i.test(v.name + v.voiceURI) ? 2 : 0) + (/yuna|유나|sunhi|선히/i.test(v.name) ? 1 : 0);
  return synth.getVoices().filter((v) => v.lang.replace('_', '-').toLowerCase().startsWith('ko')).sort((a, b) => score(b) - score(a))[0];
}

class AppNarrator implements Narrator {
  enabled = true;
  rate = 0.95;
  private names: string[] = [];
  private bank = new VoiceBank();
  private token = 0;
  private sources: AudioBufferSourceNode[] = [];

  /** 펫·그림 이름을 알려 주는 곳 */
  private source: () => Promise<string[]> = async () => [];

  /** 이름을 어디서 가져올지 정하고, 말할 준비를 합니다. */
  async connect(source: () => Promise<string[]>) {
    this.source = source;
    await this.refresh();
    await this.bank.prepare(this.names);
  }

  async credit() {
    return (await this.bank.open())?.voice ?? '기기 음성';
  }

  private async refresh() {
    // 긴 이름부터 찾아야 "별"과 "별이"가 섞이지 않습니다.
    const names = await this.source().catch(() => []);
    this.names = [...new Set(names.map((n) => n.trim()).filter(Boolean))].sort((a, b) => b.length - a.length);
  }

  /** instead: 녹음에 없는 글(직접 지은 제목 등)일 때 대신 할 말 */
  speak(text: string, instead?: string) {
    this.stop();
    if (!this.enabled || !text) return;
    void this.play(text, this.token, instead);
  }

  stop() {
    this.token++;
    for (const s of this.sources) {
      s.onended = null;
      try {
        s.stop();
      } catch {
        /* 이미 끝남 */
      }
    }
    if (this.sources.length) music.duck(false);
    this.sources = [];
    window.speechSynthesis?.cancel();
  }

  private async play(text: string, mine: number, instead?: string): Promise<void> {
    const index = await this.bank.open();
    if (mine !== this.token) return;
    const match = () => index && plan(text, this.names, (k) => !!index.clips[k]);
    let clips = match();
    if (index && !clips) {
      await this.refresh(); // 방금 이름을 지은 친구일 수 있습니다.
      if (mine !== this.token) return;
      clips = match();
    }
    if (!clips) {
      // 테스트에서 빠진 문장을 찾는 데 씁니다.
      if (index && !instead) window.dispatchEvent(new CustomEvent('kk-voice-miss', { detail: text }));
      if (index && instead) return this.play(instead, mine);
      return this.device(text);
    }
    const ctx = audioContext();
    if (!ctx) return; // 아직 화면을 만지지 않아 소리를 낼 수 없습니다.
    try {
      const buffers = await Promise.all(clips.map((c) => this.bank.clip(ctx, c.key)));
      if (mine === this.token) this.line(ctx, clips, buffers, mine);
    } catch {
      if (mine === this.token) this.device(text);
    }
  }

  private line(ctx: AudioContext, clips: Clip[], buffers: AudioBuffer[], mine: number) {
    const tempo = this.rate / 0.95;
    let at = ctx.currentTime + 0.03;
    music.duck(true);
    this.sources = buffers.map((buffer, i) => {
      const s = ctx.createBufferSource();
      s.buffer = Math.abs(tempo - 1) < 0.02 ? buffer : stretch(ctx, buffer, tempo);
      s.connect(ctx.destination);
      s.start(at);
      at += s.buffer.duration + clips[i]!.gap / tempo;
      return s;
    });
    this.sources[this.sources.length - 1]!.onended = () => {
      if (mine !== this.token) return;
      this.sources = [];
      music.duck(false);
    };
  }

  private device(text: string) {
    const synth = window.speechSynthesis;
    if (!synth) return;
    try {
      const voice = koreanVoice(synth);
      for (const part of text.match(/[^.!?]+[.!?]*["”']?/g) ?? [text]) {
        if (!part.trim()) continue;
        const u = new SpeechSynthesisUtterance(part.trim());
        u.lang = 'ko-KR';
        u.rate = this.rate;
        u.pitch = 1.02;
        if (voice) u.voice = voice;
        synth.speak(u);
      }
    } catch {
      /* 음성을 지원하지 않는 환경 */
    }
  }
}

export const narrator = new AppNarrator();
export const say = (text: string, instead?: string) => narrator.speak(text, instead);
