// 글을 못 읽는 아이를 위한 음성 안내. 추후 고품질 TTS로 바꿀 수 있게 인터페이스를 둡니다.
export interface Narrator {
  speak(text: string): void;
  stop(): void;
}

/** 기기에 있는 한국어 목소리 중 자연스러운 것을 고릅니다. */
function koreanVoice(synth: SpeechSynthesis) {
  const score = (v: SpeechSynthesisVoice) =>
    (/natural|neural|premium|enhanced|online|google|siri/i.test(v.name + v.voiceURI) ? 2 : 0) + (/yuna|유나|sunhi|선히/i.test(v.name) ? 1 : 0);
  return synth.getVoices().filter((v) => v.lang.replace('_', '-').toLowerCase().startsWith('ko')).sort((a, b) => score(b) - score(a))[0];
}

class BrowserNarrator implements Narrator {
  enabled = true;
  rate = 0.95;
  speak(text: string) {
    const synth = window.speechSynthesis;
    if (!this.enabled || !synth) return;
    try {
      synth.cancel();
      const voice = koreanVoice(synth);
      // 문장마다 나눠 읽으면 숨 쉬는 틈이 생겨 덜 기계적으로 들립니다.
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
  stop() {
    window.speechSynthesis?.cancel();
  }
}

export const narrator = new BrowserNarrator();
export const say = (text: string) => narrator.speak(text);
