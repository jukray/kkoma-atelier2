// 부모가 읽어 주는 목소리를 녹음하고 재생합니다.
import { audioContext } from './audio';
import { music } from './music';

let playing: AudioBufferSourceNode | null = null;
let token = 0;

export const canRecord = () => !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined';

export async function startRecording(): Promise<{ stop(): Promise<string> }> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  music.hold(true);
  const rec = new MediaRecorder(stream);
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => chunks.push(e.data);
  rec.start();
  return {
    stop: () =>
      new Promise((resolve, reject) => {
        rec.onstop = () => {
          music.hold(false);
          stream.getTracks().forEach((t) => t.stop());
          const fr = new FileReader();
          fr.onload = () => resolve(fr.result as string);
          fr.onerror = () => reject(fr.error);
          fr.readAsDataURL(new Blob(chunks, { type: rec.mimeType }));
        };
        rec.stop();
      }),
  };
}

export function stopPlayback() {
  token++;
  try {
    playing?.stop();
  } catch {
    /* 이미 끝남 */
  }
  playing = null;
  music.duck(false);
}

export async function playRecording(dataUrl: string): Promise<boolean> {
  stopPlayback();
  const mine = token;
  const ctx = audioContext();
  if (!ctx) return false;
  try {
    const bin = atob(dataUrl.slice(dataUrl.indexOf(',') + 1));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const buffer = await ctx.decodeAudioData(bytes.buffer);
    if (mine !== token) return true;
    playing = ctx.createBufferSource();
    playing.buffer = buffer;
    playing.connect(ctx.destination);
    playing.onended = () => mine === token && music.duck(false);
    music.duck(true);
    playing.start();
    return true;
  } catch {
    return false;
  }
}
