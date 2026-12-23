// 글을 못 읽는 아이를 위한 음성 안내. 추후 고품질 TTS로 바꿀 수 있게 인터페이스를 둡니다.
export interface Narrator {
  speak(text: string): void;
  stop(): void;
}

class BrowserNarrator implements Narrator {
  enabled = true;
  rate = 0.95;
  speak(text: string) {
    const synth = window.speechSynthesis;
    if (!this.enabled || !synth) return;
    try {
      synth.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'ko-KR';
      u.rate = this.rate;
      u.pitch = 1.15;
      const voice = synth.getVoices().find((v) => v.lang.startsWith('ko'));
      if (voice) u.voice = voice;
      synth.speak(u);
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
