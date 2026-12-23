import type { CategoryId } from '../domain/types';

export type Role = 'main' | 'sub' | 'accent' | 'light' | 'dark';
export type Palette = Record<Role, string>;
export const ROLES: Role[] = ['main', 'sub', 'accent', 'light', 'dark'];

export const INK = '#3d3356';

/** 아이가 직접 고르는 기본 크레파스 색 */
export const BASIC_COLORS = [
  '#3d3356', '#ff5a5f', '#ff8a3d', '#ffd23f', '#8ed16f', '#2fae72',
  '#59c3f5', '#3f6fe0', '#9b6ee8', '#ff85b3', '#a8714a', '#ffffff',
];

/** 색 상자 (더 많은 색) */
export const COLOR_BOX = [
  '#000000', '#6b6478', '#a9a4b5', '#dedbe6', '#ffffff', '#fff6dc',
  '#8c1f28', '#d93645', '#ff5a5f', '#ff8f8f', '#ffb9b3', '#ffe0da',
  '#b35300', '#ff8a3d', '#ffac5c', '#ffcf99', '#8a5a2b', '#d8a878',
  '#c79400', '#ffd23f', '#ffe680', '#f6d9a8', '#5a7d1e', '#bde66b',
  '#11694a', '#2fae72', '#8ed16f', '#bdeacb', '#007d86', '#4fd1c5',
  '#1f3c94', '#3f6fe0', '#59c3f5', '#bde3ff', '#5b3aa8', '#9b6ee8',
  '#d0b8ff', '#b0306b', '#ff6fa8', '#ff85b3', '#ffc6dc', '#f4a6b8',
];

export const CATEGORY_NATURAL: Record<CategoryId, Palette> = {
  animal: { main: '#f6d9a8', sub: '#b9825a', accent: '#f4a6b8', light: '#fff1d6', dark: '#6b4a3a' },
  vehicle: { main: '#ff7a70', sub: '#6bb8f0', accent: '#ffd65c', light: '#cfebff', dark: '#4a4a5a' },
  food: { main: '#ff6b6b', sub: '#e3a857', accent: '#ff9ec4', light: '#fff0cf', dark: '#8a4b32' },
  plant: { main: '#ff8fb1', sub: '#6cc070', accent: '#ffd65c', light: '#cdeb9b', dark: '#9a6a43' },
  dino: { main: '#7ccb6a', sub: '#bde66b', accent: '#ffa24c', light: '#e9f7c4', dark: '#3f7a45' },
  sea: { main: '#5aa9e6', sub: '#4fd1c5', accent: '#ff8a75', light: '#d9f4ff', dark: '#2f5d9e' },
  space: { main: '#9b7be0', sub: '#3b4a9a', accent: '#ffd65c', light: '#dcd2ff', dark: '#2a2f66' },
  thing: { main: '#ffc978', sub: '#e8735f', accent: '#7fc8a9', light: '#cfebff', dark: '#8a5a44' },
};

export const COLORFUL: Palette = { main: '#ff8a3d', sub: '#3db2ff', accent: '#ff4d8d', light: '#ffe04d', dark: '#7b4dff' };
export const PASTEL: Palette = { main: '#ffd6e0', sub: '#cde7ff', accent: '#e7d6ff', light: '#fff3c4', dark: '#c4ecd8' };
export const SPARKLE: Palette = { main: '#ffcf33', sub: '#b66dff', accent: '#ff6fb5', light: '#8ef0ff', dark: '#4a6cff' };
