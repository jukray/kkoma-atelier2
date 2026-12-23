// 자체 제작 아이콘. 글을 몰라도 뜻이 보이도록 색과 모양을 크게 씁니다.
import type { ReactNode } from 'react';

const INK = '#3d3356';

const line = (d: string, extra?: ReactNode) => (
  <g fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
    {extra}
  </g>
);
const shape = (d: string, fill: string) => <path d={d} fill={fill} stroke={INK} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />;
const circle = (cx: number, cy: number, r: number, fill: string, sw = 3) => <circle cx={cx} cy={cy} r={r} fill={fill} stroke={INK} strokeWidth={sw} />;

const ICONS = {
  draw: <>{shape('M8 8h26v34H8z', '#fff')}{line('M14 18c5-6 8 5 13-1M14 28h12')}{shape('M38 8l8 6-17 26-9 4 1-10z', '#ffd23f')}{shape('M38 8l8 6-4 6-8-6z', '#ff8f8f')}</>,
  pet: <>{circle(14, 17, 6, '#ffac5c')}{circle(25, 11, 6, '#ffac5c')}{circle(36, 17, 6, '#ffac5c')}{shape('M25 22c-9 0-15 9-15 15 0 7 7 6 15 4 8 2 15 3 15-4 0-6-6-15-15-15z', '#ffac5c')}</>,
  adventure: <>{shape('M6 12l12-5 14 5 12-5v31l-12 5-14-5-12 5z', '#bdeacb')}{line('M18 7v31M32 12v31')}{shape('M25 14c-5 0-8 4-8 8 0 6 8 13 8 13s8-7 8-13c0-4-3-8-8-8z', '#ff5a5f')}{circle(25, 22, 3, '#fff', 2)}</>,
  book: <>{shape('M25 13C19 8 11 8 5 10v30c6-2 14-2 20 3 6-5 14-5 20-3V10c-6-2-14-2-20 3z', '#d0b8ff')}{line('M25 13v30')}{shape('M35 15l2.500 5 5.500 .800-4 4 1 5.500-5-2.700-5 2.700 1-5.500-4-4 5.500-.800z', '#ffd23f')}</>,
  gallery: <>{shape('M6 9h38v32H6z', '#ffd23f')}{shape('M11 14h28v22H11z', '#bde3ff')}{shape('M11 36l9-12 7 8 4-4 8 8z', '#8ed16f')}{circle(32, 21, 3.5, '#fff', 2)}</>,
  pets: <>{shape('M9 22l1-15 11 8h8l11-8 1 15c3 4 3 9 1 12-3 6-9 9-16 9s-13-3-16-9c-2-3-2-8-1-12z', '#f6d9a8')}{circle(19, 27, 2.5, INK, 0)}{circle(31, 27, 2.5, INK, 0)}{line('M20 34c3 3 7 3 10 0')}</>,
  house: <>{shape('M11 22h28v21H11z', '#ffc978')}{shape('M5 24L25 7l20 17z', '#e8735f')}{shape('M21 43V31h8v12z', '#8a5a44')}</>,
  library: <>{shape('M8 10h9v32H8z', '#ff8f8f')}{shape('M17 14h9v28h-9z', '#59c3f5')}{shape('M29 12l9-2 7 31-9 2z', '#8ed16f')}{line('M5 43h40')}</>,
  pencil: <>{shape('M33 6l11 11-24 24-14 3 3-14z', '#ffd23f')}{shape('M33 6l11 11-6 6-11-11z', '#ff8f8f')}{shape('M9 30l11 11-14 3z', '#f6d9a8')}</>,
  marker: <>{shape('M30 6l14 14-20 20-14-14z', '#59c3f5')}{shape('M10 26l14 14-6 3-11-11z', '#fff')}{shape('M7 32l11 11-13 3z', INK)}</>,
  crayon: <>{shape('M31 7l12 12-23 23-12-12z', '#ff5a5f')}{shape('M8 30l12 12-15 4z', '#ff5a5f')}{line('M26 12l12 12M13 25l12 12')}</>,
  brush: <>{shape('M43 5c3 3 1 6-2 9L27 29l-7-7 15-13c3-3 5-7 8-4z', '#c99365')}{shape('M20 22l7 7c-1 9-9 16-21 15 6-4 3-8 6-14 2-5 5-7 8-8z', '#9b6ee8')}</>,
  bucket: <>{shape('M9 23l17-17 18 18-17 17c-2 2-5 2-7 0L9 30c-2-2-2-5 0-7z', '#e8e4ff')}{shape('M10 25h33L27 41c-2 2-5 2-7 0L9 30c-1-1-1-3 1-5z', '#4fd1c5')}{shape('M43 30s5 7 5 10a5 5 0 01-10 0c0-3 5-10 5-10z', '#4fd1c5')}</>,
  eraser: <>{shape('M29 8l15 15-20 20H13L6 36c-2-2-2-4 0-6z', '#ff85b3')}{shape('M17 19l15 15-9 9H13L6 36c-2-2-2-4 0-6z', '#fff')}{line('M28 44h16')}</>,
  undo: line('M16 10L7 19l9 9M8 19h21c8 0 13 5 13 11s-5 11-13 11h-6'),
  redo: line('M34 10l9 9-9 9M42 19H21c-8 0-13 5-13 11s5 11 13 11h6'),
  back: line('M29 10L14 25l15 15'),
  next: line('M21 10l15 15-15 15'),
  play: shape('M16 9l25 16-25 16z', '#2fae72'),
  pause: <>{shape('M13 10h8v30h-8z', INK)}{shape('M29 10h8v30h-8z', INK)}</>,
  replay: line('M11 25a14 14 0 1 0 5-11M14 5v11h11'),
  loop: line('M12 22v-3c0-4 3-7 7-7h19M32 6l7 6-7 6M38 28v3c0 4-3 7-7 7H12M18 44l-7-6 7-6'),
  eye: <>{shape('M4 25c6-10 13-14 21-14s15 4 21 14c-6 10-13 14-21 14S10 35 4 25z', '#fff')}{circle(25, 25, 8, '#59c3f5')}{circle(25, 25, 3, INK, 0)}</>,
  free: <>{line('M7 36c6-20 13 4 19-10s9-18 17-14')}{shape('M39 27l2 6 6 2-6 2-2 6-2-6-6-2 6-2z', '#ffd23f')}</>,
  zoomIn: <>{circle(21, 21, 13, '#fff', 4)}{line('M31 31l12 12M15 21h12M21 15v12')}</>,
  zoomOut: <>{circle(21, 21, 13, '#fff', 4)}{line('M31 31l12 12M15 21h12')}</>,
  fit: line('M8 18V8h10M32 8h10v10M42 32v10H32M18 42H8V32'),
  wand: <>{shape('M8 37l22-22 6 6-22 22z', '#9b6ee8')}{shape('M37 4l2.500 7 7 2.500-7 2.500-2.500 7-2.500-7-7-2.500 7-2.500z', '#ffd23f')}{circle(14, 12, 2.5, '#ff85b3', 2)}{circle(43, 33, 2.5, '#59c3f5', 2)}</>,
  shield: <>{shape('M25 5l17 6v13c0 11-7 18-17 22C15 42 8 35 8 24V11z', '#8ed16f')}{line('M17 25l6 6 11-12')}</>,
  shieldOff: <>{shape('M25 5l17 6v13c0 11-7 18-17 22C15 42 8 35 8 24V11z', '#dedbe6')}{line('M17 33l16-16')}</>,
  trash: <>{shape('M12 15h26l-3 29H15z', '#ffb9b3')}{line('M8 15h34M19 15V8h12v7M21 23v13M29 23v13')}</>,
  check: <><circle cx="25" cy="25" r="21" fill="#2fae72" stroke={INK} strokeWidth="3" /><path d="M14 26l8 8 15-17" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" /></>,
  close: line('M13 13l24 24M37 13L13 37'),
  lock: <>{line('M16 22v-7a9 9 0 0 1 18 0v7')}{shape('M10 22h30v22H10z', '#ffd23f')}{circle(25, 33, 3, INK, 0)}</>,
  speaker: <>{shape('M7 19h9l13-11v34L16 31H7z', '#59c3f5')}{line('M35 18c4 4 4 10 0 14M40 12c8 7 8 19 0 26')}</>,
  food: <>{shape('M25 14c-4-5-17-4-17 10 0 10 7 21 12 21 2 0 3-1.500 5-1.500s3 1.500 5 1.500c5 0 12-11 12-21 0-14-13-15-17-10z', '#ff5a5f')}{line('M25 14c0-4 1-7 5-9')}{shape('M27 9c4-4 9-3 11-1-3 4-8 4-11 1z', '#8ed16f')}</>,
  water: <>{shape('M11 10h28l-4 34H15z', '#fff')}{shape('M13 23c5-4 8 3 13 1s7-4 11-1l-2.500 21h-19z', '#59c3f5')}</>,
  wash: <>{shape('M8 28c0-4 3-6 7-6h20c4 0 7 2 7 6v9c0 4-3 6-7 6H15c-4 0-7-2-7-6z', '#ffd23f')}{circle(15, 14, 7, '#e8f7ff')}{circle(29, 10, 5, '#e8f7ff')}{circle(37, 17, 4, '#e8f7ff')}{circle(18, 33, 2, '#c79400', 0)}{circle(30, 36, 2.5, '#c79400', 0)}</>,
  ball: <>{circle(25, 25, 19, '#ff5a5f')}{shape('M10 14c10 4 20 4 30 0 3 4 4 7 4 11-12 7-26 7-38 0 0-4 1-7 4-11z', '#fff')}{circle(25, 27, 4, '#59c3f5', 2)}</>,
  sleep: <>{shape('M31 7c-13 1-22 10-22 21 0 10 9 17 19 17 7 0 13-4 16-10-13 3-24-6-21-18 1-5 4-8 8-10z', '#ffd23f')}{line('M33 9h10L33 21h10')}</>,
  hand: <>{shape('M17 27V11a3.500 3.500 0 0 1 7 0v12-15a3.500 3.500 0 0 1 7 0v15-11a3.500 3.500 0 0 1 7 0v20c0 9-5 14-13 14-7 0-10-4-16-15-2-4 3-7 6-3z', '#ffcf99')}{shape('M41 8c2-3 7-1 5 3l-5 5-5-5c-2-4 3-6 5-3z', '#ff5a5f')}</>,
  heart: shape('M25 43S6 31 6 18c0-6 4-10 10-10 4 0 7 2 9 6 2-4 5-6 9-6 6 0 10 4 10 10 0 13-19 25-19 25z', '#ff5a5f'),
  sparkle: shape('M25 4l5 15 15 6-15 6-5 15-5-15-15-6 15-6z', '#ffd23f'),
  bowl: <>{shape('M7 24h36c0 11-8 18-18 18S7 35 7 24z', '#ff8a3d')}{shape('M11 24c2-8 8-11 14-11s12 3 14 11z', '#f6d9a8')}</>,
  bolt: shape('M29 4L10 28h12l-3 18 21-26H27z', '#ffd23f'),
  drop: shape('M25 5s15 18 15 27a15 15 0 0 1-30 0C10 23 25 5 25 5z', '#59c3f5'),
  sound: <>{shape('M14 36a7 6 0 1 0 0 1zM34 31a7 6 0 1 0 0 1z', '#9b6ee8')}{line('M20 36V12l20-5v24')}</>,
  rainbow: <><path d="M6 38a19 19 0 0 1 38 0" fill="none" stroke="#ff5a5f" strokeWidth="6" /><path d="M12 38a13 13 0 0 1 26 0" fill="none" stroke="#ffd23f" strokeWidth="6" /><path d="M18 38a7 7 0 0 1 14 0" fill="none" stroke="#59c3f5" strokeWidth="6" /></>,
  plus: line('M25 10v30M10 25h30'),
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 32, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg style={{ width: `${size / 16}rem`, height: `${size / 16}rem` }} viewBox="0 0 50 50" className={className} aria-hidden="true">
      {ICONS[name]}
    </svg>
  );
}
