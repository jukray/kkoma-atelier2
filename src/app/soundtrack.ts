import { partOfDay } from '../domain/ambience';
import type { Track } from '../services/music';
import type { Route } from './context';

/** 화면마다 어울리는 배경음악 */
export function trackFor(route: Route, hour = new Date().getHours()): Track {
  switch (route.name) {
    case 'world': return route.world;
    case 'adventure': return 'park';
    case 'drawMenu': case 'templates': case 'draw': case 'color': case 'complete': case 'birth': case 'gallery': case 'artwork': return 'draw';
    case 'care': case 'dress': return 'care';
    case 'storyNew': case 'books': case 'read': return 'story';
    default: return partOfDay(hour) === 'night' ? 'night' : 'home';
  }
}
