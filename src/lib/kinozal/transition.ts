/** Перелёт постера на страницу тайтла (View Transitions API). Без DOM. */

/** Общее имя `view-transition-name` у нажатого постера и постера в герое тайтла */
export const RELEASE_POSTER_VT = 'kz-release-poster';

/** Анимировать, только если API есть, есть откуда лететь, окно видно и движение не уменьшено */
export function shouldAnimateTransition(o: {
  supported: boolean;
  reducedMotion: boolean;
  hidden: boolean;
  hasSource: boolean;
}): boolean {
  return o.supported && o.hasSource && !o.hidden && !o.reducedMotion;
}
