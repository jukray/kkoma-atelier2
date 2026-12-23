import type { WorldId } from '../content/worlds';
import type { Skill } from './difficulty';
// 도메인 타입. 좌표는 모두 1000 x 1000 논리 좌표계를 씁니다.
export const LOGICAL = 1000;

export type BrushTool = 'pencil' | 'marker' | 'crayon' | 'brush' | 'eraser';
export type ToolId = BrushTool | 'bucket';
export type Pt = [number, number];
export type LayerId = 'line' | 'paint';

export interface StrokeOp {
  kind: 'stroke';
  tool: BrushTool;
  color: string;
  size: number;
  opacity: number;
  seed: number;
  /** x0, y0, x1, y1, ... */
  points: number[];
  /** 시작한 영역 밖으로 칠해지지 않게 할지 */
  protect: boolean;
}

export interface FillSpec {
  x: number;
  y: number;
  color: string;
}

export interface FillOp extends FillSpec {
  kind: 'fill';
  opacity: number;
  sparkle: boolean;
  seed: number;
}

export interface AutoFillOp {
  kind: 'autofill';
  fills: FillSpec[];
  sparkle: boolean;
  seed: number;
}

export interface ClearOp {
  kind: 'clear';
}

export type Op = StrokeOp | FillOp | AutoFillOp | ClearOp;

export type CategoryId = 'animal' | 'vehicle' | 'food' | 'plant' | 'dino' | 'sea' | 'space' | 'thing';

export type DrawMode = 'trace' | 'free' | 'color';

export interface RegionSummary {
  x: number;
  y: number;
  /** 전체 캔버스에 대한 비율 (0~1) */
  area: number;
  color: string | null;
}

export interface Artwork {
  id: string;
  schemaVersion: 1;
  name: string;
  createdAt: number;
  updatedAt: number;
  source: { mode: DrawMode; templateId?: string };
  size: number;
  lineOps: Op[];
  paintOps: Op[];
  regions: RegionSummary[];
  usedColors: string[];
  thumb: string;
  status: 'draft' | 'done';
  petId?: string;
}

export interface FaceSpec {
  /** 스프라이트 기준 0~1 좌표 */
  left: Pt;
  right: Pt;
  /** 눈 반지름 (스프라이트 너비 비율) */
  r: number;
  /** own: 아이가 그린 눈을 그대로 사용, sticker: 눈 스티커를 붙임 */
  style: 'own' | 'sticker';
  /** 깜빡일 때 원래 눈을 덮는 색 */
  skin: [string, string];
}

export interface PetStats {
  full: number;
  clean: number;
  happy: number;
  energy: number;
}

export type CareAction = 'feed' | 'drink' | 'wash' | 'play' | 'sleep' | 'pat';

export interface Pet {
  id: string;
  artworkId: string;
  name: string;
  bornAt: number;
  sprite: string;
  face: FaceSpec;
  stats: PetStats;
  care: Record<CareAction, number>;
  lastSeenAt: number;
  convertedAt: number;
  /** 착용 중인 아이템 (슬롯 → 아이템 id) */
  outfit?: Record<string, string>;
  adventures?: number;
}

export interface HouseState {
  theme: number;
  light: number;
  furniture: { id: string; x: number; y: number }[];
}

export interface BookPage {
  text: string;
  world: WorldId;
  spot: number;
  mood: 'walk' | 'happy' | 'play' | 'pat' | 'sleep';
  props: string[];
  night: boolean;
}

export interface Book {
  id: string;
  title: string;
  createdAt: number;
  /** 펫이 지워져도 책은 남도록 모습을 함께 보관합니다. */
  hero: { petId: string; name: string; sprite: string; face: FaceSpec; outfit: Record<string, string> };
  pages: BookPage[];
}

export interface Usage {
  date: string;
  seconds: number;
}

export interface Settings {
  childName: string;
  sfx: boolean;
  voice: boolean;
  voiceRate: number;
  dailyLimitMin: number;
  music: boolean;
  recentColors: string[];
  activePetId?: string;
  inventory: string[];
  house: HouseState;
  /** 만난 친구 이름 */
  friends: string[];
  /** 놀이별 난이도 */
  skill: Skill;
  /** 작업실 파일을 마지막으로 저장한 때 */
  backedUpAt: number;
}

export const DEFAULT_SETTINGS: Settings = {
  childName: '',
  sfx: true,
  voice: true,
  voiceRate: 0.95,
  dailyLimitMin: 0,
  music: true,
  recentColors: [],
  inventory: [],
  house: { theme: 0, light: 0, furniture: [{ id: 'bed', x: 22, y: 66 }, { id: 'sofa', x: 75, y: 62 }, { id: 'toybox', x: 76, y: 88 }, { id: 'lamp', x: 48, y: 48 }] },
  friends: [],
  skill: {},
  backedUpAt: 0,
};

export function newId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}
