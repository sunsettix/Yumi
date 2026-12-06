/** Серии на странице тайтла: озвучки, источник, список серий, запуск. Тот же путь, что у окна серий. */
import { isDubberBlacklisted } from '../views/Watch/_utils';
import { sortDubbersPinnedFirst } from '../utils/dubber-meta';
import { listPlayableDubberSources } from '../utils/dubber-sources';
import { isCustomSourceId } from '../../electron/lib/custom-sources.mjs';
import { launchWithKind, type MobilePlayerKind } from '../utils/mobile-player';
import { openWatchModal } from '../stores/modals';
import { showToast } from '../stores/toast';

export interface ReleaseDubber {
  id: number;
  name: string;
  pinned: boolean;
  isSub: boolean;
  episodeCount: number | null;
}

export interface ReleaseSource {
  id: number;
  name: string;
}

export interface EpisodeRow {
  position: number;
  name: string;
  url: string;
  iframe: boolean;
  is_watched?: boolean;
}

type RawDubber = {
  id: number;
  name: string;
  pinned?: boolean;
  is_sub?: boolean;
  type?: number;
  episode_count?: number | string;
  episodes_count?: number | string;
};

function count(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw === 'string') {
    const n = parseInt(raw, 10);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

export async function loadReleaseDubbers(releaseId: number): Promise<ReleaseDubber[]> {
  const api = window.anixApi?.release;
  if (!api?.getDubbers || !(releaseId > 0)) return [];
  const res = await api.getDubbers(releaseId);
  const types = ((res?.types ?? []) as RawDubber[])
    .filter((d) => Number.isFinite(d?.id) && !isDubberBlacklisted(String(d.name ?? '')));
  return sortDubbersPinnedFirst(types).map((d) => ({
    id: d.id,
    name: String(d.name ?? '').trim() || `Озвучка ${d.id}`,
    pinned: d.pinned === true,
    isSub: d.type === 1 || d.is_sub === true || /субтитр/i.test(String(d.name ?? '')),
    episodeCount: count(d.episode_count ?? d.episodes_count),
  }));
}

export async function loadDubberEpisodes(
  releaseId: number,
  dubberId: number,
  preferredSourceId?: number,
): Promise<{ source: ReleaseSource | null; episodes: EpisodeRow[] }> {
  const sources = await listPlayableDubberSources(releaseId, dubberId);
  const picked = sources.find((s) => s.id === preferredSourceId) ?? sources[0];
  if (!picked) return { source: null, episodes: [] };
  const source = { id: picked.id, name: picked.name };
  const res = await window.anixApi?.release?.getEpisodes(releaseId, dubberId, source.id);
  const custom = isCustomSourceId(source.id);
  const episodes = ((res?.episodes ?? []) as EpisodeRow[])
    .filter((ep) => Number.isFinite(ep?.position) && (!!ep.url || custom))
    .sort((a, b) => a.position - b.position);
  return { source, episodes };
}

export async function playReleaseEpisode(p: {
  releaseId: number;
  title: string;
  dubber: ReleaseDubber;
  source: ReleaseSource;
  position: number;
  /** Плеер уже выбран: из настроек или в окне выбора */
  kind: MobilePlayerKind;
  resume?: boolean;
}): Promise<void> {
  // Сторонний плеер получает плейлист, а его сборку с прогрессом и диапазонами умеет окно серий
  if (p.kind === 'external') {
    openWatchModal(p.releaseId, p.title, { dubberId: p.dubber.id, sourceId: p.source.id, episode: p.position });
    return;
  }
  try {
    const r = await launchWithKind(p.kind, {
      releaseId: p.releaseId,
      sourceId: p.source.id,
      ep: p.position,
      title: p.title,
      sourceName: p.source.name,
      dubberId: p.dubber.id,
      dubberName: p.dubber.name,
      ...(p.resume ? { resume: true } : {}),
    });
    if (r.started) {
      void Promise.resolve(window.anixApi?.history?.markWatched?.(p.releaseId, p.source.id, p.position))
        .catch(() => {});
    } else if (r.message) {
      showToast(r.message, 'err');
    }
  } catch (e) {
    showToast(e instanceof Error ? e.message : 'Не удалось запустить плеер', 'err');
  }
}
