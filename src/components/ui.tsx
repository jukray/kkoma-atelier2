import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon, type IconName } from './icons';
import { pathD } from '../content/paths';
import type { Template } from '../content/templates';
import { INK } from '../content/palettes';
import { sfx } from '../services/audio';
import { say } from '../services/speech';

interface BtnProps {
  onClick: () => void;
  icon?: IconName;
  label: string;
  /** 글자를 화면에도 보여줄지 */
  show?: boolean;
  size?: number;
  active?: boolean;
  disabled?: boolean;
  className?: string;
  children?: ReactNode;
}

export function Btn({ onClick, icon, label, show, size = 30, active, disabled, className = '', children }: BtnProps) {
  return (
    <button
      type="button"
      className={`btn ${active ? 'btn-on' : ''} ${className}`}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onClick={() => {
        sfx('tap');
        onClick();
      }}
    >
      {icon && <Icon name={icon} size={size} />}
      {show && <span>{label}</span>}
      {children}
    </button>
  );
}

export function Header({ title, onBack, speak, children }: { title: string; onBack: () => void; speak?: string; children?: ReactNode }) {
  return (
    <header className="flex items-center gap-2 px-3 py-2">
      <Btn onClick={onBack} icon="back" label="뒤로 가기" className="h-12 w-12 shrink-0" size={26} />
      <h1 className="title min-w-0 flex-1 truncate">{title}</h1>
      {children}
      {speak && <Btn onClick={() => say(speak)} icon="speaker" label="다시 듣기" className="h-12 w-12 shrink-0" />}
    </header>
  );
}

/** 실수로 누르지 않도록, 꾹 누르고 있어야 동작합니다. */
export function HoldButton({ onDone, icon, label, ms = 1200, className = '' }: { onDone: () => void; icon: IconName; label: string; ms?: number; className?: string }) {
  const [holding, setHolding] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const stop = () => {
    clearTimeout(timer.current);
    setHolding(false);
  };
  useEffect(() => stop, []);
  return (
    <button
      type="button"
      className={`btn hold ${holding ? 'holding' : ''} ${className}`}
      style={{ ['--hold' as string]: `${ms}ms` }}
      aria-label={`${label} (길게 누르기)`}
      onPointerDown={() => {
        sfx('tap');
        setHolding(true);
        timer.current = setTimeout(() => {
          setHolding(false);
          onDone();
        }, ms);
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
    >
      <Icon name={icon} size={30} />
    </button>
  );
}

export function TemplateThumb({ template, colored, className }: { template: Template; colored?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 1000 1000" className={className} aria-hidden="true">
      {template.steps.flatMap((s) => s.strokes).map((p, i) => (
        <path key={i} d={pathD(p)} fill={colored && i === 0 ? template.palette.main : 'none'} stroke={INK} strokeWidth={22} strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </svg>
  );
}

export function Confetti({ count = 60 }: { count?: number }) {
  const colors = ['#ff5a5f', '#ffd23f', '#2fae72', '#59c3f5', '#9b6ee8', '#ff85b3'];
  return (
    <div className="confetti" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <i
          key={i}
          style={{
            left: `${(i * 37) % 100}%`,
            background: colors[i % colors.length],
            animationDelay: `${(i % 12) * 0.12}s`,
            animationDuration: `${2.2 + (i % 5) * 0.35}s`,
            borderRadius: i % 3 ? '3px' : '50%',
          }}
        />
      ))}
    </div>
  );
}

export function Sheet({ onClose, title, children }: { onClose: () => void; title: string; children: ReactNode }) {
  return (
    <div className="scrim" onClick={onClose}>
      <div className="sheet" role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="title">{title}</h2>
          <Btn onClick={onClose} icon="close" label="닫기" className="h-11 w-11" size={22} />
        </div>
        {children}
      </div>
    </div>
  );
}

/** 받침에 따라 조사를 고릅니다. josa('용용', '이가') */
export function josa(word: string, type: '이가' | '을를' | '은는' | '아야'): string {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  const batchim = code >= 0 && code <= 11171 && code % 28 !== 0;
  const [a, b] = { 이가: ['이', '가'], 을를: ['을', '를'], 은는: ['은', '는'], 아야: ['아', '야'] }[type]!;
  return word + (batchim ? a : b);
}
