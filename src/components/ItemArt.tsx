import type { Item } from '../content/items';
import { INK } from '../content/palettes';

export function ItemArt({ item, size = '100%', locked }: { item: Item; size?: number | string; locked?: boolean }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
      {item.layers.map(([d, fill], i) => (
        <path key={i} d={d} fill={fill === 'none' ? 'none' : locked ? '#d5d1de' : fill} stroke={locked ? '#8d879e' : INK} strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round" />
      ))}
    </svg>
  );
}
