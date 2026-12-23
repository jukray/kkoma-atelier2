// 아이의 그림(스프라이트)을 가로 띠로 나눠 살랑거리게 하고, 표정을 덧그립니다.
import { useEffect, useRef } from 'react';
import { itemById } from '../content/items';
import { INK } from '../content/palettes';
import type { FaceSpec } from '../domain/types';

export type Mood = 'idle' | 'walk' | 'happy' | 'eat' | 'drink' | 'wash' | 'play' | 'sleep' | 'pat';

interface Props {
  sprite: string;
  face: FaceSpec;
  mood?: Mood;
  /** 펫이 차지하는 정사각형 크기 (CSS px) */
  size: number;
  className?: string;
  outfit?: Record<string, string>;
}

function motion(mood: Mood, t: number) {
  const breathe = Math.sin(t * 2.2);
  const m = { dx: 0, lift: 0, rot: 0, sx: 1 - breathe * 0.012, sy: 1 + breathe * 0.022, wob: 0.008, speed: 2.4 };
  switch (mood) {
    case 'walk': {
      const h = Math.abs(Math.sin(t * 5));
      Object.assign(m, { lift: h * 0.07, rot: Math.sin(t * 5) * 0.06, sy: 0.96 + h * 0.07, sx: 1.03 - h * 0.05, wob: 0.015, speed: 7 });
      break;
    }
    case 'happy': {
      const h = Math.abs(Math.sin(t * 6));
      Object.assign(m, { lift: h * 0.14, rot: Math.sin(t * 9) * 0.08, sy: 0.93 + h * 0.13, sx: 1.06 - h * 0.1, wob: 0.025, speed: 10 });
      break;
    }
    case 'play': {
      const h = Math.abs(Math.sin(t * 3.6));
      Object.assign(m, { lift: h * 0.22, dx: Math.sin(t * 1.8) * 0.07, rot: Math.sin(t * 3.6) * 0.1, sy: 0.9 + h * 0.17, sx: 1.09 - h * 0.14, wob: 0.02, speed: 8 });
      break;
    }
    case 'eat':
      Object.assign(m, { sy: 1 - Math.abs(Math.sin(t * 9)) * 0.05, sx: 1 + Math.abs(Math.sin(t * 9)) * 0.045 });
      break;
    case 'drink':
      Object.assign(m, { rot: -0.09 + Math.sin(t * 6) * 0.02, sy: 1 + Math.sin(t * 6) * 0.025 });
      break;
    case 'wash':
      Object.assign(m, { dx: Math.sin(t * 14) * 0.015, rot: Math.sin(t * 7) * 0.04, wob: 0.022, speed: 12 });
      break;
    case 'sleep': {
      const b = Math.sin(t * 1.3);
      Object.assign(m, { rot: -0.07, sy: 0.95 + b * 0.03, sx: 1.02 - b * 0.015, wob: 0.002, speed: 1 });
      break;
    }
    case 'pat':
      Object.assign(m, { sy: 0.95 + Math.sin(t * 8) * 0.02, sx: 1.04, rot: Math.sin(t * 4) * 0.05, wob: 0.015, speed: 5 });
      break;
  }
  return m;
}

export function PetView({ sprite, face, mood = 'idle', size, className, outfit }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const moodRef = useRef(mood);
  moodRef.current = mood;
  const outfitRef = useRef(outfit);
  outfitRef.current = outfit;

  useEffect(() => {
    const canvas = ref.current!;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = size * 1.3;
    const H = size * 1.35;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    const g = canvas.getContext('2d')!;
    const img = new Image();
    let raf = 0;
    let alive = true;
    const offset = Math.random() * 5;

    const frame = (now: number) => {
      if (!alive) return;
      const t = now / 1000 + offset;
      const md = moodRef.current;
      const m = motion(md, t);
      const k = size / Math.max(img.width, img.height);
      const w = img.width * k;
      const h = img.height * k;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);

      const base = H - size * 0.08;
      g.fillStyle = 'rgba(61,51,86,0.16)';
      g.beginPath();
      g.ellipse(W / 2 + m.dx * size, base, w * 0.4 * (1 - m.lift), size * 0.035, 0, 0, Math.PI * 2);
      g.fill();

      g.translate(W / 2 + m.dx * size, base - m.lift * size);
      g.rotate(m.rot);
      g.scale(m.sx, m.sy);

      drawOutfit(g, outfitRef.current, face, w, h, true);
      const N = 24;
      const wobble = (v: number) => Math.sin(t * m.speed + v * 7) * m.wob * size * (1 - v);
      for (let i = 0; i < N; i++) {
        const v = i / N;
        g.drawImage(img, 0, (i * img.height) / N, img.width, img.height / N + 1, -w / 2 + wobble(v), -h + v * h, w, h / N + 0.8);
      }
      drawFace(g, face, md, t, w, h, wobble);
      drawOutfit(g, outfitRef.current, face, w, h, false);
      raf = requestAnimationFrame(frame);
    };
    img.onload = () => {
      if (alive) raf = requestAnimationFrame(frame);
    };
    img.src = sprite;
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
    };
  }, [sprite, face, size]);

  return <canvas ref={ref} className={className} style={{ width: size * 1.3, height: size * 1.35 }} data-mood={mood} />;
}

/** 옷과 액세서리를 눈 위치와 그림 크기에 맞춰 올립니다. 날개만 그림 뒤에 그립니다. */
function drawOutfit(g: CanvasRenderingContext2D, outfit: Record<string, string> | undefined, face: FaceSpec, w: number, h: number, behind: boolean) {
  if (!outfit) return;
  const px = (u: number) => -w / 2 + u * w;
  const py = (v: number) => -h + v * h;
  const ex = px((face.left[0] + face.right[0]) / 2);
  const ey = py((face.left[1] + face.right[1]) / 2);
  const gap = Math.max(w * 0.14, Math.abs(px(face.right[0]) - px(face.left[0])));
  const put = (id: string | undefined, cx: number, cy: number, bw: number, bh = bw) => {
    const item = itemById(id);
    if (!item) return;
    g.save();
    g.translate(cx - bw / 2, cy - bh / 2);
    g.scale(bw / 100, bh / 100);
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.lineWidth = 3.5;
    g.strokeStyle = INK;
    for (const [d, fill] of item.layers) {
      const path = new Path2D(d);
      if (fill !== 'none') {
        g.fillStyle = fill;
        g.fill(path);
      }
      g.stroke(path);
    }
    g.restore();
  };
  if (behind) return put(outfit.wings, 0, -h * 0.55, w * 1.28, h * 0.8);
  put(outfit.clothes, 0, -h * 0.22, w * 0.62, h * 0.34);
  put(outfit.shoes, 0, -h * 0.05, w * 0.7, h * 0.18);
  put(outfit.neck, ex, Math.min(-h * 0.3, ey + gap * 1.25), w * 0.34);
  put(outfit.glasses, ex, ey, gap * 1.95);
  put(outfit.hat, ex, -h + w * 0.04, w * 0.42);
  put(outfit.deco, w * 0.32, -h * 0.82, w * 0.24);
}

function drawFace(
  g: CanvasRenderingContext2D, face: FaceSpec, mood: Mood, t: number,
  w: number, h: number, wobble: (v: number) => number,
) {
  const r = face.r * w;
  const eyes = [face.left, face.right].map(([u, v]) => [-w / 2 + u * w + wobble(v), -h + v * h] as const);
  const blink = t % 3.7 < 0.14;
  const happy = mood === 'happy' || mood === 'pat' || mood === 'play';
  const closed = mood === 'sleep' || mood === 'drink' || (blink && !happy);
  g.lineCap = 'round';
  g.strokeStyle = INK;

  eyes.forEach(([x, y], i) => {
    if (face.style === 'own') {
      if (!closed && !happy) return; // 아이가 그린 눈 그대로
      g.fillStyle = face.skin[i]!;
      g.beginPath();
      g.arc(x, y, r * 1.4, 0, Math.PI * 2);
      g.fill();
    } else if (!closed && !happy) {
      g.fillStyle = '#fff';
      g.lineWidth = Math.max(1.5, r * 0.22);
      g.beginPath();
      g.arc(x, y, r * 1.25, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      const look = Math.sin(t * 0.7) * r * 0.22;
      g.fillStyle = INK;
      g.beginPath();
      g.arc(x + look, y + r * 0.12, r * 0.72, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#fff';
      g.beginPath();
      g.arc(x + look + r * 0.24, y - r * 0.18, r * 0.26, 0, Math.PI * 2);
      g.fill();
      return;
    }
    g.lineWidth = Math.max(2, r * 0.42);
    g.beginPath();
    if (happy) g.arc(x, y + r * 0.45, r * 0.95, Math.PI * 1.15, Math.PI * 1.85);
    else g.arc(x, y - r * 0.45, r * 0.95, Math.PI * 0.15, Math.PI * 0.85);
    g.stroke();
  });

  const [[ax, ay], [bx, by]] = eyes as [readonly [number, number], readonly [number, number]];
  const gap = Math.hypot(bx - ax, by - ay);
  const mx = (ax + bx) / 2;
  const my = (ay + by) / 2 + Math.max(r * 2, gap * 0.55);
  const mr = Math.max(3, Math.min(r * 1.1, gap * 0.2));

  if (mood === 'eat') {
    g.fillStyle = '#b03a4a';
    g.lineWidth = Math.max(1.5, r * 0.22);
    g.beginPath();
    g.ellipse(mx, my, mr, mr * (0.25 + Math.abs(Math.sin(t * 9)) * 0.75), 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  } else if (face.style === 'sticker') {
    g.lineWidth = Math.max(2, r * 0.3);
    g.beginPath();
    if (happy) {
      g.fillStyle = '#b03a4a';
      g.arc(mx, my - mr * 0.3, mr, 0, Math.PI);
      g.closePath();
      g.fill();
    } else if (mood === 'sleep') g.arc(mx, my, mr * 0.35, 0, Math.PI * 2);
    else g.arc(mx, my - mr * 0.6, mr * 0.8, Math.PI * 0.2, Math.PI * 0.8);
    g.stroke();
  }

  if (happy || mood === 'eat') {
    g.fillStyle = 'rgba(255,111,140,0.42)';
    for (const [x, y, dir] of [[ax, ay, -1], [bx, by, 1]] as const) {
      g.beginPath();
      g.ellipse(x + dir * r * 1.3, y + r * 1.9, r * 0.9, r * 0.55, 0, 0, Math.PI * 2);
      g.fill();
    }
  }
}
