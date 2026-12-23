// 효과음은 Web Audio로 합성합니다. 오디오 파일이 필요 없어 오프라인에서도 납니다.
export type Sfx = 'tap' | 'pop' | 'sparkle' | 'chew' | 'gulp' | 'bubble' | 'boing' | 'snore' | 'fanfare' | 'purr';

let ctx: AudioContext | null = null;
let enabled = true;

export function setSfxEnabled(v: boolean) {
  enabled = v;
}

/** iOS Safari는 사용자가 터치한 뒤에야 소리를 낼 수 있습니다. */
export function unlockAudio() {
  try {
    ctx ??= new (window.AudioContext || (window as any).webkitAudioContext)();
    // 아이폰은 전화나 화면 잠금 뒤에 'interrupted' 상태가 됩니다.
    if (ctx.state !== 'running') void ctx.resume().catch(() => {});
  } catch {
    ctx = null;
  }
}

export const audioReady = () => ctx?.state === 'running';

/** 놀이에서 쓰는 맑은 건반 소리 */
export function note(freq: number) {
  if (!enabled || !ctx) return;
  tone(freq, 0, 0.5, 'triangle', 0.16);
  tone(freq * 2, 0, 0.3, 'sine', 0.04);
}

/** 앱을 내려 두면 소리를 멈추고, 돌아오면 이어서 냅니다. */
export function followVisibility() {
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.visibilityState === 'hidden') void ctx.suspend().catch(() => {});
    else void ctx.resume().catch(() => {});
  });
}

/** 사용자가 터치한 뒤에 만들어진 오디오 장치 */
export function audioContext() {
  unlockAudio();
  return ctx;
}

function tone(freq: number, at: number, dur: number, type: OscillatorType = 'sine', gain = 0.14, slideTo?: number) {
  const c = ctx!;
  const t = c.currentTime + at;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.05);
}

export function sfx(name: Sfx) {
  if (!enabled || !ctx) return;
  switch (name) {
    case 'tap': tone(520, 0, 0.09, 'triangle', 0.1); break;
    case 'pop': tone(300, 0, 0.14, 'sine', 0.18, 760); break;
    case 'sparkle': [1047, 1319, 1568, 2093].forEach((f, i) => tone(f, i * 0.07, 0.25, 'sine', 0.08)); break;
    case 'chew': [0, 0.18, 0.36].forEach((d) => tone(190, d, 0.1, 'square', 0.06, 110)); break;
    case 'gulp': [0, 0.25].forEach((d) => tone(240, d, 0.16, 'sine', 0.18, 520)); break;
    case 'bubble': tone(400 + Math.random() * 500, 0, 0.09, 'sine', 0.07, 1400); break;
    case 'boing': tone(180, 0, 0.3, 'sine', 0.18, 520); break;
    case 'snore': tone(95, 0, 0.9, 'sawtooth', 0.035, 70); tone(240, 1.0, 0.7, 'sine', 0.03, 190); break;
    case 'fanfare': [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.13, i === 3 ? 0.55 : 0.18, 'triangle', 0.13)); break;
    case 'purr': [0, 0.08, 0.16].forEach((d) => tone(130, d, 0.07, 'triangle', 0.09)); break;
  }
}
