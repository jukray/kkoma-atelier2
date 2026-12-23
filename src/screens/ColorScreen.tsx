import { useCallback, useEffect, useRef, useState } from 'react';
import { finishArtwork, loadEngine, snapshot } from '../app/artworks';
import { useApp } from '../app/context';
import { Icon } from '../components/icons';
import { Stage, type ToolSettings } from '../components/Stage';
import { Btn, Header, HoldButton, Sheet } from '../components/ui';
import { BASIC_COLORS, COLOR_BOX } from '../content/palettes';
import { CATEGORIES, TEMPLATES, templateById } from '../content/templates';
import type { Artwork, CategoryId, ToolId } from '../domain/types';
import type { DrawingEngine } from '../drawing/engine';
import { sfx } from '../services/audio';
import { localColorAdvisor, type ColorSuggestion } from '../services/colorAdvisor';
import { say } from '../services/speech';

const TOOLS: { id: ToolId; label: string; size: number }[] = [
  { id: 'pencil', label: '연필', size: 16 },
  { id: 'marker', label: '사인펜', size: 30 },
  { id: 'crayon', label: '크레파스', size: 44 },
  { id: 'brush', label: '물감붓', size: 70 },
  { id: 'bucket', label: '페인트통', size: 40 },
  { id: 'eraser', label: '지우개', size: 50 },
];

export function ColorScreen({ artworkId }: { artworkId: string }) {
  const { repo, go } = useApp();
  const [state, setState] = useState<{ art: Artwork; engine: DrawingEngine } | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const art = await repo.getArtwork(artworkId);
      if (!alive) return;
      if (!art) return go({ name: 'gallery' });
      setState({ art, engine: loadEngine(art, 'paint') });
    })();
    return () => {
      alive = false;
    };
  }, [artworkId]);

  if (!state) return <div className="screen" />;
  return <Coloring {...state} />;
}

function Coloring({ art, engine }: { art: Artwork; engine: DrawingEngine }) {
  const { repo, go, settings: app, update } = useApp();
  const [settings, setSettings] = useState<ToolSettings>({ tool: 'bucket', color: '#ff5a5f', size: 40, opacity: 1, protect: true });
  const [, setVersion] = useState(0);
  const [sheet, setSheet] = useState<'colors' | 'magic' | null>(null);
  const [suggestions, setSuggestions] = useState<ColorSuggestion[]>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const [category, setCategory] = useState<CategoryId>(templateById(art.source.templateId)?.category ?? 'animal');
  const [busy, setBusy] = useState(false);
  const current = useRef(art);
  const dirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const save = useCallback(async () => {
    clearTimeout(timer.current);
    if (!dirty.current) return;
    dirty.current = false;
    current.current = snapshot(current.current, engine);
    await repo.saveArtwork(current.current);
  }, [engine]);

  useEffect(() => {
    say('색칠하고 싶은 곳을 콕 눌러 보세요');
    engine.onChange = () => {
      dirty.current = true;
      setVersion((v) => v + 1);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => void save(), 700);
    };
    const flush = () => void save();
    document.addEventListener('visibilitychange', flush);
    window.addEventListener('pagehide', flush);
    return () => {
      engine.onChange = undefined;
      document.removeEventListener('visibilitychange', flush);
      window.removeEventListener('pagehide', flush);
      void save(); // 그림은 동기적으로 복사된 뒤 저장됩니다.
      engine.dispose();
    };
  }, [engine]);

  const pickColor = (color: string) => {
    sfx('tap');
    setSettings((s) => ({ ...s, color, tool: s.tool === 'eraser' ? 'bucket' : s.tool }));
  };
  const remember = () => {
    if (settings.tool === 'eraser') return;
    update((s) => ({ recentColors: [settings.color, ...s.recentColors.filter((c) => c !== settings.color)].slice(0, 5) }));
  };

  const suggest = (cat: CategoryId) =>
    setSuggestions(localColorAdvisor.suggest({
      category: cat,
      templateId: art.source.templateId,
      regions: engine.regions(),
      isPainted: (x, y) => engine.isPainted(x, y),
    }));

  const openMagic = () => {
    suggest(category);
    setSheet('magic');
    say('마음에 드는 색깔 묶음을 골라 보세요');
  };

  const done = async () => {
    setBusy(true);
    clearTimeout(timer.current);
    dirty.current = false;
    // 화면이 "저장 중"을 먼저 그리도록 한 프레임 쉽니다.
    await new Promise((r) => setTimeout(r, 60));
    current.current = await finishArtwork(repo, current.current, engine);
    go({ name: 'complete', artworkId: current.current.id });
  };

  const recent = app.recentColors.filter((c) => !picked.includes(c));

  return (
    <div className="screen studio">
      <div className="studio-top">
        <Header title="색칠하기" onBack={() => go({ name: art.status === 'done' ? 'gallery' : 'drawMenu' })} speak="색을 고르고, 색칠하고 싶은 곳을 콕 눌러 보세요">
          <Btn onClick={() => engine.undo()} icon="undo" label="되돌리기" className="h-12 w-12" size={26} disabled={!engine.canUndo} />
          <Btn onClick={() => engine.redo()} icon="redo" label="다시 하기" className="h-12 w-12" size={26} disabled={!engine.canRedo} />
        </Header>
      </div>

      <Stage engine={engine} settings={settings} onStroke={remember} />

      <div className="studio-tools">
        <div className="row tight">
          {TOOLS.map((t) => (
            <Btn key={t.id} onClick={() => setSettings((s) => ({ ...s, tool: t.id, size: t.size }))} icon={t.id} label={t.label} show active={settings.tool === t.id} className="tool" size={30} />
          ))}
        </div>

        <div className="row">
          <label className="slider">
            <span className="nib" style={{ width: `${0.5 + settings.size / 96}rem`, height: `${0.5 + settings.size / 96}rem`, background: settings.color }} />
            <input id="brush-size" type="range" min={8} max={110} value={settings.size} aria-label="붓 크기" onChange={(e) => setSettings((s) => ({ ...s, size: Number(e.target.value) }))} />
          </label>
          <label className="slider">
            <span className="nib checker"><i style={{ background: settings.color, opacity: settings.opacity }} /></span>
            <input id="brush-opacity" type="range" min={20} max={100} step={5} value={Math.round(settings.opacity * 100)} aria-label="진하기" onChange={(e) => setSettings((s) => ({ ...s, opacity: Number(e.target.value) / 100 }))} />
          </label>
          <Btn
            onClick={() => {
              say(settings.protect ? '이제 선 밖에도 칠할 수 있어요' : '이제 선 밖으로 나가지 않아요');
              setSettings((s) => ({ ...s, protect: !s.protect }));
            }}
            icon={settings.protect ? 'shield' : 'shieldOff'} label="선 지킴이" active={settings.protect} className="sq" size={28}
          />
        </div>

        <div className="palette">
          <Btn onClick={() => setSheet('colors')} icon="rainbow" label="색 상자" className="sq shrink-0" size={30} />
          {picked.map((c) => <Swatch key={`p${c}`} color={c} on={settings.color === c} onPick={pickColor} star />)}
          {recent.map((c) => <Swatch key={`r${c}`} color={c} on={settings.color === c} onPick={pickColor} recent />)}
          {BASIC_COLORS.map((c) => <Swatch key={c} color={c} on={settings.color === c} onPick={pickColor} />)}
        </div>

        <div className="row">
          <Btn onClick={openMagic} icon="wand" label="마법 색" show className="wide" size={28} />
          <HoldButton onDone={() => { engine.clearLayer(); sfx('pop'); say('모두 지웠어요. 되돌리기를 누르면 돌아와요'); }} icon="trash" label="색칠 모두 지우기" className="sq" />
          <button type="button" className="cta grow" disabled={busy} onClick={() => void done()}>
            <Icon name="check" size={32} /> 다 했어요
          </button>
        </div>
      </div>

      {sheet === 'colors' && (
        <Sheet title="색 상자" onClose={() => setSheet(null)}>
          <div className="grid grid-cols-6 gap-2">
            {COLOR_BOX.map((c) => <Swatch key={c} color={c} on={settings.color === c} onPick={(v) => { pickColor(v); setSheet(null); }} />)}
          </div>
          <label className="custom mt-4" htmlFor="custom-color">
            <Icon name="plus" size={24} /> 내 색 만들기
            <input id="custom-color" type="color" value={settings.color} onChange={(e) => pickColor(e.target.value)} />
          </label>
        </Sheet>
      )}

      {sheet === 'magic' && (
        <Sheet title="마법 색" onClose={() => setSheet(null)}>
          {!art.source.templateId && (
            <div className="chips mb-3">
              {CATEGORIES.map((c) => (
                <button key={c.id} type="button" className={`chip ${category === c.id ? 'chip-on' : ''}`} onClick={() => { setCategory(c.id); suggest(c.id); }}>
                  <svg viewBox="0 0 1000 1000" width="28" height="28"><ThumbPaths category={c.id} /></svg>
                  {c.name}
                </button>
              ))}
            </div>
          )}
          <ul className="flex flex-col gap-2">
            {suggestions.map((s) => (
              <li key={s.theme} className="theme">
                <div className="min-w-0 flex-1">
                  <p className="font-bold">{s.label}</p>
                  <div className="mt-1 flex gap-1">{s.colors.map((c, i) => <i key={i} className="chipcolor" style={{ background: c }} />)}</div>
                </div>
                <Btn onClick={() => { setPicked(s.colors); pickColor(s.colors[0]!); setSheet(null); say('색을 담았어요. 직접 칠해 보세요'); }} icon="plus" label="색 담기" show className="stack" size={24} />
                <Btn
                  onClick={() => {
                    if (!s.fills.length) {
                      setSheet(null);
                      return say('칠할 칸이 없어요. 선을 동그랗게 이어 주면 마법 색을 칠할 수 있어요');
                    }
                    engine.autoFill(s.fills, s.sparkle);
                    setPicked(s.colors);
                    setSheet(null);
                    sfx('sparkle');
                    say('짠! 마법처럼 칠해졌어요');
                  }}
                  icon="wand" label="자동 색칠" show className="stack" size={24}
                />
              </li>
            ))}
          </ul>
        </Sheet>
      )}

      {busy && (
        <div className="scrim center" role="status">
          <div className="saving"><Icon name="sparkle" size={64} className="spin" /><p>반짝반짝 저장하고 있어요</p></div>
        </div>
      )}
    </div>
  );
}

function ThumbPaths({ category }: { category: CategoryId }) {
  const t = TEMPLATES.find((x) => x.category === category)!;
  return <>{t.steps.flatMap((s) => s.strokes).map((p, i) => <polyline key={i} points={p.join(' ')} fill="none" stroke="#3d3356" strokeWidth={50} strokeLinecap="round" strokeLinejoin="round" />)}</>;
}

function Swatch({ color, on, onPick, star, recent }: { color: string; on: boolean; onPick: (c: string) => void; star?: boolean; recent?: boolean }) {
  return (
    <button type="button" aria-label={`색 ${color}`} className={`swatch ${on ? 'swatch-on' : ''}`} style={{ background: color }} onClick={() => onPick(color)}>
      {star && <b>★</b>}
      {recent && <b>•</b>}
    </button>
  );
}

