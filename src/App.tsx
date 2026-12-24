import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { AppContext, type Route } from './app/context';
import { trackFor } from './app/soundtrack';
import { ErrorBoundary } from './components/ErrorBoundary';
import { setWhere } from './core/errors';
import { music } from './services/music';
import type { UsageClock } from './services/usage';
import { Icon } from './components/icons';
import type { Repository } from './data/repository';
import type { Settings } from './domain/types';
import { BirthScreen } from './screens/BirthScreen';
import { CareScreen } from './screens/CareScreen';
import { ColorScreen } from './screens/ColorScreen';
import { CompleteScreen } from './screens/CompleteScreen';
import { DrawMenu, TemplatePicker } from './screens/DrawMenu';
import { DrawScreen } from './screens/DrawScreen';
import { HomeScreen } from './screens/HomeScreen';
import { ArtworkDetail, Gallery, PetList } from './screens/LibraryScreens';
import { Gate, ParentScreen } from './screens/ParentScreen';
import { AdventureScreen, WorldScreen } from './screens/AdventureScreen';
import { HouseScreen, WardrobeScreen } from './screens/HouseScreen';
import { Bookshelf, BookReader, StoryMaker } from './screens/StoryScreens';
import { setSfxEnabled } from './services/audio';
import { narrator } from './services/speech';

export function App({ repo, usage, initialSettings, initialRoute, onRoute }: { repo: Repository; usage: UsageClock; initialSettings: Settings; initialRoute?: Route; onRoute?: (r: Route) => void }) {
  const [route, setRoute] = useState<Route>(initialRoute ?? { name: 'home' });
  const [settings, setSettings] = useState(initialSettings);
  const [gate, setGate] = useState(false);
  const [saveError, setSaveError] = useState(false);
  useEffect(() => {
    const failed = () => setSaveError(true);
    window.addEventListener('kk-save-error', failed);
    return () => window.removeEventListener('kk-save-error', failed);
  }, []);
  const ref = useRef(settings);
  ref.current = settings;

  const go = useCallback((r: Route) => {
    narrator.stop();
    setWhere(r.name);
    onRoute?.(r);
    setRoute(r);
  }, []);

  const update = useCallback((patch: Partial<Settings> | ((s: Settings) => Partial<Settings>)) => {
    const next = { ...ref.current, ...(typeof patch === 'function' ? patch(ref.current) : patch) };
    ref.current = next;
    setSettings(next);
    void repo.saveSettings(next);
  }, []);

  const reloadSettings = useCallback(async () => {
    const s = await repo.getSettings();
    ref.current = s;
    setSettings(s);
  }, []);

  // 효과음·음성 설정은 화면이 그려지기 전에 반영합니다.
  setSfxEnabled(settings.sfx);
  narrator.enabled = settings.voice;
  narrator.rate = settings.voiceRate;
  music.setEnabled(settings.music);

  useEffect(() => usage.start(), []);
  useEffect(() => {
    void narrator.connect(async () => {
      const [pets, arts, books] = await Promise.all([repo.listPets(), repo.listArtworks(), repo.listBooks()]);
      return [...pets.map((p) => p.name), ...arts.map((a) => a.name), ...books.map((b) => b.hero?.name ?? '')];
    });
  }, []);
  // 한도를 넘는 순간에만 다시 그립니다.
  const over = useSyncExternalStore(usage.subscribe, () => settings.dailyLimitMin > 0 && usage.seconds >= settings.dailyLimitMin * 60);
  const resting = over && route.name !== 'parent';
  const track = resting ? 'night' : trackFor(route);
  useEffect(() => music.play(track), [track]);
  const api = useMemo(() => ({ repo, usage, settings, update, reloadSettings, go }), [settings]);
  const key = JSON.stringify(route);

  let screen;
  switch (route.name) {
    case 'home': screen = <HomeScreen />; break;
    case 'drawMenu': screen = <DrawMenu />; break;
    case 'templates': screen = <TemplatePicker mode={route.mode} />; break;
    case 'draw': screen = <DrawScreen artworkId={route.artworkId} templateId={route.templateId} />; break;
    case 'color': screen = <ColorScreen artworkId={route.artworkId} />; break;
    case 'complete': screen = <CompleteScreen artworkId={route.artworkId} />; break;
    case 'birth': screen = <BirthScreen artworkId={route.artworkId} />; break;
    case 'care': screen = <CareScreen petId={route.petId} />; break;
    case 'pets': screen = <PetList />; break;
    case 'gallery': screen = <Gallery />; break;
    case 'artwork': screen = <ArtworkDetail artworkId={route.artworkId} />; break;
    case 'parent': screen = <ParentScreen />; break;
    case 'house': screen = <HouseScreen />; break;
    case 'dress': screen = <WardrobeScreen petId={route.petId} />; break;
    case 'adventure': screen = <AdventureScreen />; break;
    case 'world': screen = <WorldScreen worldId={route.world} petId={route.petId} />; break;
    case 'storyNew': screen = <StoryMaker />; break;
    case 'books': screen = <Bookshelf />; break;
    case 'read': screen = <BookReader bookId={route.bookId} />; break;
  }

  return (
    <AppContext.Provider value={api}>
      <main className="app">
        {(saveError || !repo.persistent) && (
          <button type="button" className="savewarn" onClick={() => setSaveError(false)}>
            ⚠️ {repo.persistent ? '저장하지 못했어요. 앱을 다시 열어 주세요' : '이 브라우저에서는 저장이 안 돼요 (개인정보 보호 모드를 꺼 주세요)'}
          </button>
        )}
        {resting ? (
          <div className="screen rest">
            {gate ? (
              <>
                <Gate onPass={() => { setGate(false); go({ name: 'parent' }); }} />
                <button type="button" className="btn wide" onClick={() => setGate(false)}>닫기</button>
              </>
            ) : (
              <div className="scroll center-col">
                <Icon name="sleep" size={160} />
                <h1 className="title">이제 쉬는 시간이에요</h1>
                <p className="hint">친구들도 코 자러 갔어요. 내일 또 만나요!</p>
                <button type="button" className="btn lockbtn static" aria-label="부모 메뉴" onClick={() => setGate(true)}><Icon name="lock" size={28} /></button>
              </div>
            )}
          </div>
        ) : (
          <ErrorBoundary key={key} onHome={() => go({ name: 'home' })}>{screen}</ErrorBoundary>
        )}
      </main>
    </AppContext.Provider>
  );
}
