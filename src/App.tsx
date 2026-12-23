import { useCallback, useEffect, useRef, useState } from 'react';
import { AppContext, type Route } from './app/context';
import { Icon } from './components/icons';
import type { Repository } from './data/repository';
import type { SyncStore } from './data/sync';
import { NameScreen } from './screens/NameScreen';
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

const today = () => new Date().toLocaleDateString('sv-SE');
const TICK = 5;

export function App({ repo, sync, initialSettings, initialRoute, onRoute }: { repo: Repository; sync: SyncStore | null; initialSettings: Settings; initialRoute?: Route; onRoute?: (r: Route) => void }) {
  const [route, setRoute] = useState<Route>(initialRoute ?? { name: 'home' });
  const [settings, setSettings] = useState(initialSettings);
  const [gate, setGate] = useState(false);
  const [connected, setConnected] = useState(!sync || !!sync.family);
  const [version, setVersion] = useState(0);
  const [, setTick] = useState(0);
  const routeRef = useRef(route);
  routeRef.current = route;
  const ref = useRef(settings);
  ref.current = settings;

  const go = useCallback((r: Route) => {
    narrator.stop();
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

  useEffect(() => {
    if (!sync) return;
    sync.onStatus = () => setTick((n) => n + 1);
    sync.onRemote = () => {
      // 그리거나 놀고 있는 화면은 다시 그리지 않고, 목록 화면만 새로 불러옵니다.
      void reloadSettings().then(() => {
        if (['home', 'gallery', 'pets', 'books', 'house'].includes(routeRef.current.name)) setVersion((v) => v + 1);
      });
    };
    void reloadSettings();
    const again = () => void sync.sync();
    const id = setInterval(() => document.visibilityState === 'visible' && again(), 30000);
    window.addEventListener('online', again);
    document.addEventListener('visibilitychange', again);
    return () => {
      clearInterval(id);
      window.removeEventListener('online', again);
      document.removeEventListener('visibilitychange', again);
    };
  }, []);

  // 효과음·음성 설정은 화면이 그려지기 전에 반영합니다.
  setSfxEnabled(settings.sfx);
  narrator.enabled = settings.voice;
  narrator.rate = settings.voiceRate;

  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      update((s) => ({ usage: { date: today(), seconds: (s.usage.date === today() ? s.usage.seconds : 0) + TICK } }));
    }, TICK * 1000);
    return () => clearInterval(id);
  }, []);

  const resting = settings.dailyLimitMin > 0 && settings.usage.date === today() && settings.usage.seconds >= settings.dailyLimitMin * 60 && route.name !== 'parent';
  const key = JSON.stringify(route) + version;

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
    <AppContext.Provider value={{ repo, sync, settings, update, reloadSettings, go }}>
      <main className="app">
        {!connected ? (
          <NameScreen onDone={() => void reloadSettings().then(() => setConnected(true))} />
        ) : resting ? (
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
          <div className="contents" key={key}>{screen}</div>
        )}
      </main>
    </AppContext.Provider>
  );
}
