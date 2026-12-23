import { createContext, useContext } from 'react';
import type { Repository } from '../data/repository';
import type { Settings } from '../domain/types';
import type { UsageClock } from '../services/usage';

export type Route =
  | { name: 'home' }
  | { name: 'drawMenu' }
  | { name: 'templates'; mode: 'trace' | 'color' }
  | { name: 'draw'; artworkId?: string; templateId?: string }
  | { name: 'color'; artworkId: string }
  | { name: 'complete'; artworkId: string }
  | { name: 'birth'; artworkId: string }
  | { name: 'care'; petId: string }
  | { name: 'pets' }
  | { name: 'gallery' }
  | { name: 'artwork'; artworkId: string }
  | { name: 'parent' }
  | { name: 'house' }
  | { name: 'dress'; petId: string }
  | { name: 'adventure' }
  | { name: 'world'; world: import('../content/worlds').WorldId; petId: string }
  | { name: 'storyNew' }
  | { name: 'books' }
  | { name: 'read'; bookId: string };

export interface AppApi {
  repo: Repository;
  usage: UsageClock;
  settings: Settings;
  update(patch: Partial<Settings> | ((s: Settings) => Partial<Settings>)): void;
  reloadSettings(): Promise<void>;
  go(route: Route): void;
}

export const AppContext = createContext<AppApi | null>(null);
export const useApp = () => useContext(AppContext)!;
