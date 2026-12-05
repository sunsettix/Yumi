/** Подписи «Кинозала»: рейтинг, возраст, прогресс серии. Без DOM. */

export function ratingLabel(grade: number | null | undefined): string | null {
  if (typeof grade !== 'number' || !Number.isFinite(grade) || grade <= 0) return null;
  return grade.toFixed(2);
}

/** Как `getAgeRateText` на странице тайтла: 1 → 0+, 2 → 6+, 3 → 12+, 4 → 16+, 5 → 18+. */
export function ageLabel(raw: number | string | null | undefined): string | null {
  if (raw === null || raw === undefined || raw === '') return null;
  const n = typeof raw === 'string' ? parseInt(raw, 10) : raw;
  switch (n) {
    case 2: return '6+';
    case 3: return '12+';
    case 4: return '16+';
    case 5: return '18+';
    default: return '0+';
  }
}

export function progressFraction(positionSec: number, durationSec: number): number {
  if (!(durationSec > 0)) return 0;
  return Math.min(1, Math.max(0, positionSec / durationSec));
}

export function episodeLeftLabel(episode: number, positionSec: number, durationSec: number): string {
  const leftMin = Math.floor(Math.max(0, durationSec - positionSec) / 60);
  return leftMin < 1
    ? `Серия ${episode} · меньше минуты`
    : `Серия ${episode} · осталось ${leftMin} мин`;
}
