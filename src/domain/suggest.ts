// 펫이 먼저 건네는 놀이 제안. 하지 않은 일을 탓하지 않고, 새로 해 볼 만한 것을 고릅니다.
import { WORLDS, type WorldId } from '../content/worlds';
import { partOfDay } from './ambience';
import type { Pet } from './types';

export interface Idea {
  text: string;
  emoji: string;
  to: 'draw' | 'care' | 'house' | 'dress' | 'story' | 'books' | 'world';
  world?: WorldId;
}

export interface Situation {
  pet: Pet;
  artworks: number;
  books: number;
  friends: string[];
  hour: number;
}

export function ideas({ pet, artworks, books, friends, hour }: Situation): Idea[] {
  const list: Idea[] = [];
  if (partOfDay(hour) === 'night') {
    list.push(books ? { text: '자기 전에 책 읽을까?', emoji: '🌙', to: 'books' } : { text: '잠자기 책을 만들까?', emoji: '🌙', to: 'story' });
    list.push({ text: '하암, 같이 코 잘까?', emoji: '💤', to: 'care' });
  }
  for (const w of WORLDS) {
    if (!w.spots.some((s) => friends.includes(s.friend.name))) list.push({ text: `${w.name}에 가 볼까?`, emoji: w.emoji, to: 'world', world: w.id });
  }
  if (!books) list.push({ text: '우리 책을 만들어 볼까?', emoji: '📖', to: 'story' });
  if (artworks < 4) list.push({ text: '새 친구를 그려 줄래?', emoji: '🖍️', to: 'draw' });
  if (!Object.keys(pet.outfit ?? {}).length) list.push({ text: '모자를 써 보고 싶어!', emoji: '👒', to: 'dress' });
  if (!pet.care.wash) list.push({ text: '거품 목욕 해 볼까?', emoji: '🫧', to: 'care' });
  list.push({ text: '우리 집에 놀러 가자!', emoji: '🏠', to: 'house' });
  list.push({ text: '같이 공놀이 할래?', emoji: '⚽', to: 'care' });
  return list;
}

/** n번째 제안. 같은 제안이 이어지지 않도록 차례로 돌아갑니다. */
export function suggest(s: Situation, n: number): Idea {
  const list = ideas(s);
  return list[n % list.length]!;
}
