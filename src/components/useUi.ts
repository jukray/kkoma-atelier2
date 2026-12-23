// 화면 배율. CSS는 rem으로 커지고, 코드에서 정하는 크기는 이 함수로 같은 비율만큼 키웁니다.
import { useSyncExternalStore } from 'react';

const subscribe = (fn: () => void) => {
  window.addEventListener('resize', fn);
  return () => window.removeEventListener('resize', fn);
};
export const uiScale = () => (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16) / 16;

/** 휴대폰 기준 크기를 지금 화면에 맞는 px로 바꿔 주는 함수 */
export function useUi() {
  const k = useSyncExternalStore(subscribe, uiScale);
  return (px: number) => Math.round(px * k);
}
