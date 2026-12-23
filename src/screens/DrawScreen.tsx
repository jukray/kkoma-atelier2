// 따라 그리기 + 자유 그리기
import { useCallback, useEffect, useRef, useState } from 'react';
import { createArtwork, loadEngine, snapshot } from '../app/artworks';
import { useApp } from '../app/context';
import { Icon } from '../components/icons';
import { Stage, type ToolSettings } from '../components/Stage';
import { TraceGuide, coverage } from '../components/TraceGuide';
import { Btn, Header, TemplateThumb } from '../components/ui';
import { templateById } from '../content/templates';
import type { Artwork, BrushTool, StrokeOp } from '../domain/types';
import type { DrawingEngine } from '../drawing/engine';
import { sfx } from '../services/audio';
import { say } from '../services/speech';

const TOOLS: { id: BrushTool; label: string }[] = [
  { id: 'pencil', label: '연필' },
  { id: 'marker', label: '사인펜' },
  { id: 'crayon', label: '크레파스' },
  { id: 'eraser', label: '지우개' },
];
const PEN_COLORS = ['#3d3356', '#ff5a5f', '#3f6fe0', '#2fae72', '#a8714a', '#9b6ee8'];
const SIZES = [10, 18, 32];

const SIZE_NAMES = ['가는 선', '보통 선', '굵은 선'];

export function DrawScreen({ artworkId, templateId }: { artworkId?: string; templateId?: string }) {
  const { repo, go } = useApp();
  const [state, setState] = useState<{ art: Artwork; engine: DrawingEngine } | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const art = (artworkId && (await repo.getArtwork(artworkId))) || createArtwork(templateId ? 'trace' : 'free', templateId);
      if (alive) setState({ art, engine: loadEngine(art, 'line') });
    })();
    return () => {
      alive = false;
    };
  }, []);

  if (!state) return <div className="screen" />;
  return <Studio key={state.art.id} {...state} onBack={() => go({ name: artworkId ? 'gallery' : 'drawMenu' })} />;
}

function Studio({ art, engine, onBack }: { art: Artwork; engine: DrawingEngine; onBack: () => void }) {
  const { repo, go } = useApp();
  const template = templateById(art.source.templateId);
  const [settings, setSettings] = useState<ToolSettings>({ tool: 'marker', color: PEN_COLORS[0]!, size: SIZES[1]!, opacity: 1, protect: false });
  const [, setVersion] = useState(0);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [loop, setLoop] = useState(true);
  const [strength, setStrength] = useState(2);
  const [free, setFree] = useState(!template);
  const [replayKey, setReplayKey] = useState(0);
  const [playAll, setPlayAll] = useState(false);
  const [cover, setCover] = useState<number[]>(() => template?.steps.map(() => 0) ?? []);
  const [nudge, setNudge] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const dirty = useRef(false);
  const saved = useRef(art.thumb !== '');
  const current = useRef(art);

  const save = useCallback(async () => {
    clearTimeout(saveTimer.current);
    if (!dirty.current) return;
    dirty.current = false;
    if (engine.empty && !saved.current) return;
    saved.current = true;
    current.current = snapshot({ ...current.current, name: current.current.name || template?.name || '내 그림' }, engine);
    await repo.saveArtwork(current.current);
  }, [engine]);

  const measure = useCallback(() => {
    if (!template) return;
    const strokes = engine.lineOps.reduce<number[][]>((acc, o) => {
      if (o.kind === 'clear') return [];
      if (o.kind === 'stroke' && o.tool !== 'eraser') acc.push((o as StrokeOp).points);
      return acc;
    }, []);
    setCover(coverage(template, strokes));
  }, [engine]);

  useEffect(() => {
    measure();
    engine.onChange = () => {
      dirty.current = true;
      setVersion((v) => v + 1);
      measure();
      clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => void save(), 600);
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

  const instruction = template && !free ? template.steps[step]!.text : '마음대로 그려 보세요';
  useEffect(() => say(instruction), [instruction]);

  // 이 단계를 잘 따라 그리면 칭찬
  const praised = useRef(new Set<number>());
  const stepDone = !!template && (cover[step] ?? 0) >= 0.6;
  useEffect(() => {
    if (stepDone && !free && !praised.current.has(step)) {
      praised.current.add(step);
      sfx('sparkle');
    }
  }, [stepDone, step, free]);

  const goStep = (i: number) => {
    setPlayAll(false);
    setStep(Math.max(0, Math.min(template!.steps.length - 1, i)));
    setPlaying(true);
    setReplayKey((k) => k + 1);
  };

  const onStepEnd = () => {
    if (!playAll || !template) return;
    if (step < template.steps.length - 1) setStep(step + 1);
    else {
      setPlayAll(false);
      setPlaying(false);
    }
  };

  const toColor = async () => {
    if (engine.empty) {
      say('먼저 그림을 그려 볼까요?');
      setNudge(true);
      setTimeout(() => setNudge(false), 600);
      return;
    }
    dirty.current = true;
    await save();
    go({ name: 'color', artworkId: current.current.id });
  };

  const overall = template ? Math.round(Math.min(1, cover.reduce((a, b) => a + Math.min(1, b / 0.75), 0) / cover.length) * 100) : 0;

  const sizeIndex = Math.max(0, SIZES.findIndex((n) => n === settings.size));
  const nextSize = () => {
    const i = (sizeIndex + 1) % SIZES.length;
    setSettings((s) => ({ ...s, size: SIZES[i]! }));
    say(SIZE_NAMES[i]!);
  };

  return (
    <div className="screen studio">
      <div className="studio-top">
        <Header title={template ? `${template.name} 그리기` : '마음대로 그리기'} onBack={onBack} speak={instruction}>
          <Btn onClick={() => engine.undo()} icon="undo" label="되돌리기" className="h-12 w-12" size={26} disabled={!engine.canUndo} />
          <Btn onClick={() => engine.redo()} icon="redo" label="다시 하기" className="h-12 w-12" size={26} disabled={!engine.canRedo} />
        </Header>

        {template && !free && (
          <div className="stepcard mx-3">
            <TemplateThumb template={template} className="h-12 w-12 shrink-0 rounded-xl bg-white" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-bold">{step + 1}. {instruction}</p>
              <div className="mt-1 flex items-center gap-1.5">
                {template.steps.map((_, i) => (
                  <button key={i} type="button" aria-label={`${i + 1}단계`} className={`dot ${i === step ? 'dot-now' : ''} ${(cover[i] ?? 0) >= 0.6 ? 'dot-done' : ''}`} onClick={() => goStep(i)}>
                    {(cover[i] ?? 0) >= 0.6 ? '★' : i + 1}
                  </button>
                ))}
              </div>
              <div className="bar mt-1" role="progressbar" aria-label="그림 진행도" aria-valuenow={overall} aria-valuemin={0} aria-valuemax={100}>
                <i style={{ width: `${overall}%` }} />
              </div>
            </div>
          </div>
        )}
      </div>

      <Stage
        engine={engine}
        settings={settings}
        overlay={template && !free ? (
          <TraceGuide template={template} step={step} playing={playing} loop={loop && !playAll} strength={strength} replayKey={replayKey} onStepEnd={onStepEnd} />
        ) : null}
      />

      <div className="studio-tools">
        {template && (
          <div className="row">
            {!free && (
              <>
                <Btn onClick={() => goStep(step - 1)} icon="back" label="앞 단계" className="sq" size={22} disabled={step === 0} />
                <Btn onClick={() => setPlaying((p) => !p)} icon={playing ? 'pause' : 'play'} label={playing ? '잠깐 멈춤' : '재생'} className="sq" size={24} />
                <Btn onClick={() => { setPlaying(true); setReplayKey((k) => k + 1); }} icon="replay" label="다시 보기" className="sq" size={26} />
                <Btn onClick={() => setLoop((v) => !v)} icon="loop" label="계속 반복" active={loop} className="sq" size={26} />
                <Btn onClick={() => { setStep(0); setPlayAll(true); setPlaying(true); setReplayKey((k) => k + 1); }} label="처음부터 모두 보기" active={playAll} className="sq text-sm font-bold">전체</Btn>
                <Btn onClick={() => setStrength((s) => (s + 1) % 4)} icon="eye" label={`밑그림 진하기 ${strength}`} className="sq" size={26}>
                  <span className="pips">{[1, 2, 3].map((i) => <i key={i} className={i <= strength ? 'on' : ''} />)}</span>
                </Btn>
                <Btn onClick={() => goStep(step + 1)} icon="next" label="다음 단계" className={`sq ${stepDone ? 'pulse' : ''}`} size={22} disabled={step === template.steps.length - 1} />
              </>
            )}
            <Btn onClick={() => setFree((f) => !f)} icon={free ? 'eye' : 'free'} label={free ? '밑그림 보기' : '자유 그리기'} show={free} active={free} className={free ? 'wide' : 'sq'} size={26} />
          </div>
        )}
        <div className="penrows">
        <div className="row">
          {TOOLS.map((t) => (
            <Btn key={t.id} onClick={() => setSettings((s) => ({ ...s, tool: t.id }))} icon={t.id} label={t.label} show active={settings.tool === t.id} className="tool" size={30} />
          ))}
          <Btn onClick={nextSize} label={SIZE_NAMES[sizeIndex]!} show className="tool"><i className="sizedot" style={{ width: `${0.5 + sizeIndex * 0.5}rem`, height: `${0.5 + sizeIndex * 0.5}rem` }} /></Btn>
        </div>
        <div className="row">
          {PEN_COLORS.map((c) => (
            <button key={c} type="button" aria-label={`색 ${c}`} className={`swatch ${settings.color === c ? 'swatch-on' : ''}`} style={{ background: c }} onClick={() => { sfx('tap'); setSettings((s) => ({ ...s, color: c, tool: s.tool === 'eraser' ? 'marker' : s.tool })); }} />
          ))}
        </div>
        </div>
        <button type="button" className={`cta ${nudge ? 'shake' : ''}`} onClick={() => void toColor()}>
          <Icon name="bucket" size={30} /> 색칠하러 가기
        </button>
      </div>
    </div>
  );
}
