// 이용 시간 시계. 설정과 따로 저장해서 화면 전체를 다시 그리지 않습니다.
import type { Repository } from '../data/repository';
import type { Usage } from '../domain/types';

const TICK = 5;
const SAVE_EVERY = 30;
const today = () => new Date().toLocaleDateString('sv-SE');

export class UsageClock {
  private unsaved = 0;
  private listeners = new Set<() => void>();
  private constructor(private repo: Repository, private usage: Usage) {}

  static async open(repo: Repository) {
    return new UsageClock(repo, await repo.getUsage());
  }

  get seconds() {
    return this.usage.date === today() ? this.usage.seconds : 0;
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  };

  start() {
    const id = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      this.set(this.seconds + TICK);
      this.unsaved += TICK;
      if (this.unsaved >= SAVE_EVERY) this.save();
    }, TICK * 1000);
    const hide = () => document.visibilityState === 'hidden' && this.save();
    document.addEventListener('visibilitychange', hide);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', hide);
    };
  }

  reset() {
    this.set(0);
    this.save();
  }

  private set(seconds: number) {
    this.usage = { date: today(), seconds };
    this.listeners.forEach((fn) => fn());
  }

  private save() {
    this.unsaved = 0;
    this.repo.saveUsage(this.usage).catch(() => {});
  }
}
