// 문제 기록. 이 기기 안에만 최근 20건을 남기고, 부모 메뉴에서 볼 수 있습니다.
export interface Problem {
  at: number;
  where: string;
  message: string;
}

const KEY = 'kk-problems';
let where = '';
export const setWhere = (name: string) => (where = name);

export function problems(): Problem[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as Problem[];
  } catch {
    return [];
  }
}

export function recordProblem(e: unknown) {
  const err = e as { message?: string; stack?: string } | undefined;
  const message = `${err?.message ?? String(e)}\n${(err?.stack ?? '').slice(0, 500)}`.trim();
  try {
    const list = problems();
    if (list[0]?.message === message) return; // 같은 문제가 이어지면 한 번만
    localStorage.setItem(KEY, JSON.stringify([{ at: Date.now(), where, message }, ...list].slice(0, 20)));
  } catch {
    /* 기록할 수 없는 환경 */
  }
}

export function clearProblems() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* 무시 */
  }
}

export function watchProblems() {
  window.addEventListener('error', (e) => e.error && recordProblem(e.error));
  window.addEventListener('unhandledrejection', (e) => recordProblem(e.reason));
}
