/** Оболочка плеера «Кинозала»: время скрытия, вкладки панели, списки, подпись. Без DOM. */
import type { EpisodeItem } from '../../views/Watch/_types';

/** Управление прячется после стольких мс без движения мыши */
export const PLAYER_IDLE_MS = 2500;

/** Вкладка панели «Серии и озвучки» — то же, что `popoverType` страницы плеера */
export type PanelTab = 'series' | 'dubbing' | 'source';

/** У локального файла выбирать источник не из чего */
export function panelTabs(localMode: boolean): PanelTab[] {
  return localMode ? ['series', 'dubbing'] : ['series', 'dubbing', 'source'];
}

/** В локальном режиме — только скачанные серии, по возрастанию; онлайн-список как есть */
export function panelEpisodes(
  episodes: EpisodeItem[],
  downloadedPositions: number[],
  localMode: boolean,
): EpisodeItem[] {
  if (!localMode) return episodes;
  const downloaded = new Set(downloadedPositions);
  const fromApi = episodes.filter((e) => downloaded.has(e.position));
  if (fromApi.length > 0) return [...fromApi].sort((a, b) => a.position - b.position);
  return downloadedPositions
    .map((position) => ({ position, name: position > 0 ? `Серия ${position}` : 'Локальный файл' }))
    .sort((a, b) => a.position - b.position);
}

/** Озвучки и субтитры отдельно, закреплённые первыми (порядок внутри сохраняется) */
export function groupDubbers<T extends { name: string; type?: number; is_sub?: boolean; pinned?: boolean }>(
  list: T[],
): { voice: T[]; sub: T[] } {
  const isSub = (d: T) => d.type === 1 || d.is_sub === true || /субтитр/i.test(d.name);
  const pinnedFirst = (items: T[]) =>
    [...items].sort((a, b) => Number(b.pinned === true) - Number(a.pinned === true));
  return {
    voice: pinnedFirst(list.filter((d) => !isSub(d))),
    sub: pinnedFirst(list.filter(isSub)),
  };
}

/** «7 серия · AniLibria · Kodik»; пустое и повтор озвучки в источнике пропускаются */
export function playerSubtitle(o: {
  episodeLabel: string;
  dubberName: string;
  sourceLabel: string;
  filler: boolean;
}): string {
  const dub = o.dubberName.trim();
  const source = o.sourceLabel.trim();
  const parts = [o.episodeLabel.trim(), dub, source && source !== dub ? source : ''].filter(Boolean);
  if (o.filler) parts.push('Филлер');
  return parts.join(' · ');
}
