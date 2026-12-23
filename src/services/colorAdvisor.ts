// 자동 배색. 지금은 규칙 기반이고, 같은 인터페이스로 AI 서비스를 연결할 수 있습니다.
import { CATEGORY_NATURAL, COLORFUL, PASTEL, ROLES, SPARKLE, type Palette } from '../content/palettes';
import { templateById } from '../content/templates';
import { LOGICAL, type CategoryId, type FillSpec } from '../domain/types';
import { ANALYSIS, labelAt, type RegionMap } from '../drawing/regions';

export type ThemeId = 'natural' | 'colorful' | 'pastel' | 'sparkle';

export interface ColorSuggestion {
  theme: ThemeId;
  label: string;
  colors: string[];
  fills: FillSpec[];
  sparkle: boolean;
}

export interface ColorRequest {
  category: CategoryId;
  templateId?: string;
  regions: RegionMap;
  /** 아이가 이미 칠한 곳은 건드리지 않습니다. */
  isPainted: (x: number, y: number) => boolean;
}

export interface ColorAdvisor {
  suggest(req: ColorRequest): ColorSuggestion[];
}

const THEMES: { theme: ThemeId; label: string }[] = [
  { theme: 'natural', label: '자연 색' },
  { theme: 'colorful', label: '알록달록' },
  { theme: 'pastel', label: '파스텔' },
  { theme: 'sparkle', label: '반짝반짝' },
];

export const localColorAdvisor: ColorAdvisor = {
  suggest({ category, templateId, regions, isPainted }) {
    const template = templateById(templateId);
    const toLogical = LOGICAL / ANALYSIS;
    const interior = regions.regions.filter((r) => !r.exterior && r.area > 90).sort((a, b) => b.area - a.area);

    return THEMES.map(({ theme, label }) => {
      const palette: Palette =
        theme === 'natural' ? (template?.palette ?? CATEGORY_NATURAL[category])
          : theme === 'colorful' ? COLORFUL
            : theme === 'pastel' ? PASTEL
              : SPARKLE;

      const done = new Set<number>();
      const fills: FillSpec[] = [];
      const take = (id: number, x: number, y: number, color: string) => {
        if (done.has(id)) return;
        done.add(id);
        const info = regions.regions[id - 1];
        if (!info || info.exterior) return;
        if (isPainted(info.cx * toLogical, info.cy * toLogical) || isPainted(x, y)) return;
        fills.push({ x, y, color });
      };

      // 1) 도안의 부위 정보
      for (const [x, y, role] of template?.fills ?? []) {
        take(labelAt(regions, x / toLogical, y / toLogical), x, y, palette[role]);
      }
      // 2) 남은 영역은 넓은 순서대로
      let i = 0;
      for (const r of interior) {
        if (done.has(r.id)) continue;
        take(r.id, r.cx * toLogical, r.cy * toLogical, palette[ROLES[i++ % ROLES.length]!]);
      }

      return { theme, label, colors: ROLES.map((r) => palette[r]), fills, sparkle: theme === 'sparkle' };
    });
  },
};
