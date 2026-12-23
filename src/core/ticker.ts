// 화면의 모든 캔버스 애니메이션이 함께 쓰는 프레임 루프.
// 보이지 않는 캔버스는 그리지 않고, 가만히 있는 동작은 초당 30장으로 줄여 배터리를 아낍니다.
interface Entry {
  fn: (now: number) => void;
  fps: () => number;
  last: number;
  visible: boolean;
}

const entries = new Map<Element, Entry>();
let raf = 0;

const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver((list) => {
  for (const e of list) {
    const entry = entries.get(e.target);
    if (entry) entry.visible = e.isIntersecting;
  }
  wake();
});

function loop(now: number) {
  raf = 0;
  for (const e of entries.values()) {
    if (!e.visible || now - e.last < 1000 / e.fps() - 4) continue;
    e.last = now;
    e.fn(now);
  }
  wake();
}

function wake() {
  if (!raf && [...entries.values()].some((e) => e.visible)) raf = requestAnimationFrame(loop);
}

/** el이 화면에 보이는 동안 fn을 부릅니다. 돌려준 함수를 부르면 멈춥니다. */
export function animate(el: Element, fn: (now: number) => void, fps: () => number = () => 60) {
  entries.set(el, { fn, fps, last: 0, visible: true });
  observer?.observe(el);
  wake();
  return () => {
    entries.delete(el);
    observer?.unobserve(el);
  };
}

/** 마지막으로 손가락이 닿은 곳. 펫이 그쪽을 바라봅니다. */
export const pointer = { x: 0, y: 0, at: -1e9 };
if (typeof window !== 'undefined') {
  const track = (e: PointerEvent) => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.at = performance.now();
  };
  for (const type of ['pointerdown', 'pointermove'] as const) window.addEventListener(type, track, { passive: true, capture: true });
}
