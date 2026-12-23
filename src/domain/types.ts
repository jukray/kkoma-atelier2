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
}

export interface Settings {
  childName: string;
  sfx: boolean;
  voice: boolean;
  voiceRate: number;
  dailyLimitMin: number;
  usage: { date: string; seconds: number };
  recentColors: string[];
  activePetId?: string;
}

export const DEFAULT_SETTINGS: Settings = {
  childName: '',
  sfx: true,
  voice: true,
  voiceRate: 0.95,
  dailyLimitMin: 0,
  usage: { date: '', seconds: 0 },
  recentColors: [],
};

export function newId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}
