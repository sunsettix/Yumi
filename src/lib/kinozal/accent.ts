/**
 * Акцент «Кинозала» — единственный цвет, который меняет пользователь. Фон остаётся тёмным.
 * Модуль без DOM: применение к документу — в stores/accent.ts.
 */

export type AccentId = 'amber' | 'sakura' | 'azure' | 'mint' | 'lilac' | 'scarlet';

export interface Accent {
  id: AccentId;
  name: string;
  hex: string;
}

export const ACCENTS: readonly Accent[] = [
  { id: 'amber', name: 'Янтарь', hex: '#f2b84b' },
  { id: 'sakura', name: 'Сакура', hex: '#f29bb8' },
  { id: 'azure', name: 'Лазурь', hex: '#6cb6ff' },
  { id: 'mint', name: 'Мята', hex: '#5fd4a8' },
  { id: 'lilac', name: 'Сирень', hex: '#b39cff' },
  { id: 'scarlet', name: 'Алый', hex: '#ff6b5b' },
];

export const DEFAULT_ACCENT: AccentId = 'amber';

export function isAccentId(id: unknown): id is AccentId {
  return typeof id === 'string' && ACCENTS.some((a) => a.id === id);
}

/** `#rrggbb` → `'r g b'` для `rgb(var(--kz-accent-rgb) / 0.2)`. */
export function hexToRgbTriplet(hex: string): string {
  const n = parseInt(hex.replace('#', ''), 16);
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
}

export function accentVars(id: string): Record<string, string> {
  const accent = ACCENTS.find((a) => a.id === id) ?? ACCENTS.find((a) => a.id === DEFAULT_ACCENT)!;
  return {
    '--kz-accent': accent.hex,
    '--kz-accent-rgb': hexToRgbTriplet(accent.hex),
  };
}
