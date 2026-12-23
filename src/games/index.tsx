// 놀이 모음. 새 놀이는 파일을 하나 만들고 GAMES에 한 줄 더하면 됩니다.
import { useEffect, useRef, type ComponentType } from 'react';
import { Btn } from '../components/ui';
import type { GameId, World } from '../content/worlds';
import type { Level } from '../domain/difficulty';
import { say } from '../services/speech';
import { Catch, Dig } from './action';
import { Melody } from './melody';
import { Count, Pairs, Shadow } from './thinking';

export interface GameProps {
  world: World;
  level: Level;
  onWin: () => void;
  onMistake: () => void;
}

export const GAMES: Record<GameId, { title: (w: World) => string; help: string; View: ComponentType<GameProps> }> = {
  pairs: { title: () => '같은 그림 찾기', help: '똑같은 그림 두 개를 찾아 보세요', View: Pairs },
  catch: { title: (w) => `${w.treasure.name} 모으기`, help: '둥실둥실 떠다니는 것을 눌러 주세요', View: Catch },
  dig: { title: () => '살살 파 보기', help: '손가락으로 문질러 보물을 찾아요', View: Dig },
  count: { title: () => '몇 개일까', help: '하나씩 누르면서 세어 보세요', View: Count },
  shadow: { title: () => '그림자 맞추기', help: '그림자의 주인을 찾아 보세요', View: Shadow },
  melody: { title: () => '따라 누르기', help: '반짝이는 순서대로 눌러 보세요', View: Melody },
};

export function GameDialog({ id, world, level, onDone, onClose }: { id: GameId; world: World; level: Level; onDone: (mistakes: number) => void; onClose: () => void }) {
  const { title, help, View } = GAMES[id];
  const mistakes = useRef(0);
  useEffect(() => say(help), []);
  return (
    <div className="scrim center" role="dialog" aria-label={title(world)}>
      <div className="gamebox" data-level={level}>
        <div className="row">
          <h2 className="title flex-1">{title(world)}</h2>
          <Btn onClick={() => say(help)} icon="speaker" label="놀이 설명 듣기" className="h-12 w-12" size={24} />
          <Btn onClick={onClose} icon="close" label="그만하기" className="h-12 w-12" size={24} />
        </div>
        <View world={world} level={level} onWin={() => onDone(mistakes.current)} onMistake={() => mistakes.current++} />
      </div>
    </div>
  );
}
