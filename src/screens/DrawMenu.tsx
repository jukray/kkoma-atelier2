import { useEffect, useState } from 'react';
import { createArtwork } from '../app/artworks';
import { useApp } from '../app/context';
import { Header, TemplateThumb } from '../components/ui';
import { CATEGORIES, TEMPLATES, templateById } from '../content/templates';
import type { CategoryId } from '../domain/types';
import { sfx } from '../services/audio';
import { say } from '../services/speech';

export function DrawMenu() {
  const { go } = useApp();
  useEffect(() => say('어떻게 그려 볼까요?'), []);
  return (
    <div className="screen">
      <Header title="그림 그리기" onBack={() => go({ name: 'home' })} speak="따라 그리기, 마음대로 그리기, 색칠하기 중에서 골라 보세요" />
      <div className="choices">
        <button type="button" className="choice" style={{ background: '#ffd9d2' }} onClick={() => { sfx('pop'); go({ name: 'templates', mode: 'trace' }); }}>
          <span className="art dashed"><TemplateThumb template={templateById('cat')!} className="h-full w-full" /></span>
          <strong>따라 그리기</strong>
        </button>
        <button type="button" className="choice" style={{ background: '#d5ecff' }} onClick={() => { sfx('pop'); go({ name: 'draw' }); }}>
          <span className="art">
            <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden="true">
              <path d="M10 70C20 20 40 20 42 50s20 40 25 5 18-30 24-12" fill="none" stroke="#ff5a5f" strokeWidth="7" strokeLinecap="round" />
              <path d="M14 86c25-12 45 6 72-8" fill="none" stroke="#3f6fe0" strokeWidth="7" strokeLinecap="round" />
              <path d="M70 12l4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1z" fill="#ffd23f" stroke="#3d3356" strokeWidth="2.500" />
            </svg>
          </span>
          <strong>마음대로 그리기</strong>
        </button>
        <button type="button" className="choice" style={{ background: '#ffe8b8' }} onClick={() => { sfx('pop'); go({ name: 'templates', mode: 'color' }); }}>
          <span className="art"><TemplateThumb template={templateById('apple')!} colored className="h-full w-full" /></span>
          <strong>색칠하기</strong>
        </button>
      </div>
    </div>
  );
}

export function TemplatePicker({ mode }: { mode: 'trace' | 'color' }) {
  const { go, repo } = useApp();
  const [category, setCategory] = useState<CategoryId>('animal');
  useEffect(() => say('어떤 그림을 그릴까요?'), []);

  const choose = async (id: string) => {
    sfx('pop');
    say(templateById(id)!.name);
    if (mode === 'trace') return go({ name: 'draw', templateId: id });
    const art = createArtwork('color', id);
    art.name = templateById(id)!.name;
    await repo.saveArtwork(art);
    go({ name: 'color', artworkId: art.id });
  };

  return (
    <div className="screen">
      <Header title={mode === 'trace' ? '따라 그릴 그림' : '색칠할 그림'} onBack={() => go({ name: 'drawMenu' })} speak="그림을 하나 골라 보세요" />
      <div className="cats" role="tablist">
        {CATEGORIES.map((c) => (
          <button key={c.id} type="button" role="tab" aria-selected={category === c.id} className={`cat ${category === c.id ? 'cat-on' : ''}`} onClick={() => { sfx('tap'); say(c.name); setCategory(c.id); }}>
            <TemplateThumb template={TEMPLATES.find((t) => t.category === c.id)!} className="h-10 w-10" />
            <span>{c.name}</span>
          </button>
        ))}
      </div>
      <div className="scroll">
        <div className="grid-cards">
          {TEMPLATES.filter((t) => t.category === category).map((t) => (
            <button key={t.id} type="button" className="card" onClick={() => void choose(t.id)}>
              <TemplateThumb template={t} className="w-full" />
              <span>{t.name}</span>
              <small aria-label={`${t.steps.length}단계`}>{'●'.repeat(t.steps.length)}</small>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
