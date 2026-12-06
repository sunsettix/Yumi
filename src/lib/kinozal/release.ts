/** Страница тайтла «Кинозала»: метка, фон, плитки серий, кнопка «Смотреть», диапазоны. Без DOM. */
import { progressFraction } from './format.ts';
import {
  isUnnumberedEpisodeName,
  isZeroBasedEpisodeList,
  parseEpisodeNumberFromName,
} from '../../utils/episode-display.ts';

type Raw = Record<string, unknown>;

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

function named(v: unknown): { id: number | null; name: string } {
  if (!v || typeof v !== 'object') return { id: null, name: '' };
  const o = v as { id?: unknown; name?: unknown };
  return { id: num(o.id), name: str(o.name) };
}

/** Метка над названием: «Выходит · 7 из 12 эп», «Анонс» или категория. */
export function releaseKicker(raw: Raw): string | null {
  const status = named(raw.status);
  const category = named(raw.category);
  if (status.id === 2 || /^выходит$/i.test(status.name)) {
    const released = num(raw.episodes_released);
    const total = num(raw.episodes_total);
    if (released && released > 0) {
      return total ? `Выходит · ${released} из ${total} эп` : `Выходит · ${released} эп`;
    }
    return 'Выходит';
  }
  if (status.id === 3 || /^анонс$/i.test(status.name)) return 'Анонс';
  return category.name || status.name || null;
}

function firstNonEmpty(list: unknown): string {
  if (!Array.isArray(list)) return '';
  for (const v of list) {
    const s = str(v);
    if (s) return s;
  }
  return '';
}

function posterPath(raw: Raw): string {
  const p = raw.poster;
  if (typeof p === 'string' && p.trim()) return p.trim();
  if (p && typeof p === 'object') {
    const o = p as { original?: { url?: unknown }; medium?: { url?: unknown } };
    const url = str(o.original?.url) || str(o.medium?.url);
    if (url) return url;
  }
  return str(raw.image);
}

/** Фон героя: первый кадр из тайтла, иначе постер. URL строит страница. */
export function releaseBackdropSource(raw: Raw): { kind: 'shot' | 'poster'; path: string } | null {
  const shot = firstNonEmpty(raw.screenshot_images) || firstNonEmpty(raw.screenshots);
  if (shot) return { kind: 'shot', path: shot };
  const poster = posterPath(raw);
  return poster ? { kind: 'poster', path: poster } : null;
}

export interface EpisodeTile {
  /** `position` из API — для запуска и отметок */
  position: number;
  /** Номер для показа; у фильма и «Смотреть онлайн» — null */
  number: number | null;
  label: string;
  /** Имя серии, если это не просто номер */
  title: string | null;
  watched: boolean;
  /** Доля просмотра, только если серия начата и не досмотрена */
  progress: number | null;
}

interface EpisodeInput {
  position: number;
  name?: string | null;
  is_watched?: boolean;
}

interface ProgressInput {
  episode_position: number;
  position_sec: number;
  duration_sec: number;
}

export function episodeTiles(episodes: EpisodeInput[], progress: ProgressInput[]): EpisodeTile[] {
  // Логика episodeDisplayNumber, но признак нумерации с нуля считаем один раз на весь список
  const zeroBased = isZeroBasedEpisodeList(episodes);
  const byPosition = new Map<number, ProgressInput>();
  for (const p of progress) byPosition.set(p.episode_position, p);

  return episodes.map((ep) => {
    const name = str(ep.name);
    const unnumbered = isUnnumberedEpisodeName(name);
    const fromName = unnumbered ? null : parseEpisodeNumberFromName(name);
    const number = unnumbered
      ? null
      : fromName ?? (zeroBased && ep.position >= 0 ? ep.position + 1 : ep.position);
    const title = name && !unnumbered && fromName == null && !/^\d+(?:[.,]\d+)?$/.test(name) ? name : null;
    const p = byPosition.get(ep.position);
    const fraction = p ? progressFraction(p.position_sec, p.duration_sec) : 0;
    return {
      position: ep.position,
      number,
      label: number == null ? name || 'Смотреть онлайн' : `${number} серия`,
      title,
      watched: !!ep.is_watched,
      progress: fraction > 0 && fraction < 1 ? fraction : null,
    };
  });
}

/** Серия для кнопки «Смотреть»: продолжение, иначе первая непросмотренная, иначе первая. */
export function nextEpisodeTile(tiles: EpisodeTile[], continuePosition: number | null): EpisodeTile | null {
  if (!tiles.length) return null;
  if (continuePosition != null) {
    const cont = tiles.find((t) => t.position === continuePosition);
    if (cont) return cont;
  }
  return tiles.find((t) => !t.watched) ?? tiles[0];
}

export function watchCta(o: { canPlay: boolean; episodeNumber: number | null; airedText: string }): {
  label: string;
  disabled: boolean;
} {
  if (o.canPlay) {
    return { label: o.episodeNumber == null ? 'Смотреть' : `Смотреть серию ${o.episodeNumber}`, disabled: false };
  }
  const aired = o.airedText.trim();
  return { label: aired ? `Выйдет ${aired}` : 'Скоро', disabled: true };
}

/** Озвучка по умолчанию: продолжения, иначе последняя выбранная, иначе первая (закреплённые уже первыми). */
export function pickDubberId(
  dubbers: { id: number }[],
  prefs: { continueDubberId?: number | null; lastDubberId?: number | null },
): number | null {
  if (!dubbers.length) return null;
  const has = (id: number | null | undefined) => id != null && dubbers.some((d) => d.id === id);
  if (has(prefs.continueDubberId)) return prefs.continueDubberId as number;
  if (has(prefs.lastDubberId)) return prefs.lastDubberId as number;
  return dubbers[0].id;
}

/** «1 серия», «2 серии», «5 серий» */
export function seriesCountLabel(n: number): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  const word = mod10 === 1 && mod100 !== 11
    ? 'серия'
    : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14) ? 'серии' : 'серий';
  return `${n} ${word}`;
}

/** Диапазоны длинного списка: индексы [start, end). Короткому списку диапазоны не нужны. */
export function episodeRanges(count: number, size = 100): { start: number; end: number; label: string }[] {
  if (!(size > 0) || count <= size) return [];
  const out: { start: number; end: number; label: string }[] = [];
  for (let start = 0; start < count; start += size) {
    const end = Math.min(count, start + size);
    out.push({ start, end, label: `${start + 1}–${end}` });
  }
  return out;
}
