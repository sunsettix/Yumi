/**
 * Данные новой главной: герой и ряды. Каждый источник независим — упавший ряд просто не показывается.
 */
import { get } from 'svelte/store';
import { loadOverviewData } from '../utils/overviewCache';
import { getHomeTabFilterArgs } from '../data/homeTabs';
import { toIpcArgs } from '../utils/ipc-args';
import { mapReleaseRawToCard, releaseCardTitle } from '../utils/release-card';
import { mapHistoryRawToReleaseCard } from '../utils/historyCard';
import { buildScreenshotUrl } from '../utils/posterUrl';
import { fetchWatchProgress, isResumable, type WatchProgress } from './watch-progress';
import { loadContinueTarget, type ContinueTarget } from './watch-continue';
import { isAuthenticated } from '../stores/auth';
import { openWatchModal } from '../stores/modals';
import { launchPlayer } from '../utils/watch-nav';
import { heroMeta, pickHeroSlides, type HeroMeta, type HeroSlide } from '../lib/kinozal/hero';
import type { ReleaseCardData } from '../types/release';
import type { CollectionCardData } from '../components/CollectionCard.svelte';

export interface ContinueItem {
  card: ReleaseCardData;
  /** Кадр 16:9: скриншот релиза, если есть, иначе постер */
  image: string;
  /** Последняя открытая серия по истории Anixart */
  episode: number | null;
  /** Где остановились внутри серии (локально) */
  progress: WatchProgress | null;
}

export interface HomeFeed {
  slides: HeroSlide[];
  continue: ContinueItem[];
  ongoing: ReleaseCardData[];
  watching: ReleaseCardData[];
  collections: CollectionCardData[];
  announced: ReleaseCardData[];
  discussing: ReleaseCardData[];
  recommendations: ReleaseCardData[];
}

type Raw = Record<string, unknown>;

async function filterList(tab: 'ongoing' | 'announced'): Promise<ReleaseCardData[]> {
  const data = (await window.anixApi?.release.filter(0, toIpcArgs(getHomeTabFilterArgs(tab)), true)) as
    | { content?: Raw[] }
    | undefined;
  return (data?.content ?? []).map((raw) => mapReleaseRawToCard(raw));
}

function firstScreenshot(raw: Raw): string {
  const release = (raw.release as Raw | undefined) ?? raw;
  const shots = (release.screenshot_images ?? release.screenshots) as unknown;
  const first = Array.isArray(shots) ? shots.find((s): s is string => typeof s === 'string' && s !== '') : undefined;
  return first ? buildScreenshotUrl(first) : '';
}

async function loadContinue(): Promise<ContinueItem[]> {
  const all = window.anixApi?.history?.all;
  if (!all) return [];
  const data = (await all(0)) as { content?: Raw[] };
  const rows = (data?.content ?? []).slice(0, 12);
  const items = await Promise.all(
    rows.map(async (raw): Promise<ContinueItem> => {
      const card = mapHistoryRawToReleaseCard(raw);
      const lastEp = raw.last_view_episode as { position?: unknown } | undefined;
      const latest = card.id ? (await fetchWatchProgress(card.id))?.[0] ?? null : null;
      return {
        card,
        image: firstScreenshot(raw) || card.poster || '',
        episode: typeof lastEp?.position === 'number' ? lastEp.position : null,
        progress: latest && isResumable(latest) ? latest : null,
      };
    }),
  );
  return items.filter((i) => !!i.card.id);
}

const settled = <T>(r: PromiseSettledResult<T>, fallback: T): T => (r.status === 'fulfilled' ? r.value : fallback);

export async function loadHomeFeed(): Promise<HomeFeed> {
  const signedIn = get(isAuthenticated);
  const [overview, ongoing, announced, cont] = await Promise.allSettled([
    loadOverviewData(),
    filterList('ongoing'),
    filterList('announced'),
    signedIn ? loadContinue() : Promise.resolve([] as ContinueItem[]),
  ]);
  const ov = settled(overview, null);
  const ongoingList = settled(ongoing, [] as ReleaseCardData[]);
  // Без баннеров герой собирается из того, что выходит сейчас
  const fallback = ongoingList.slice(0, 6).map((c) => ({
    id: c.id ?? 0,
    title: releaseCardTitle(c),
    description: c.description ?? '',
    image: c.poster ?? '',
  }));
  return {
    slides: pickHeroSlides(ov?.banners ?? [], fallback),
    continue: settled(cont, [] as ContinueItem[]),
    ongoing: ongoingList,
    watching: ov?.watching ?? [],
    collections: ov?.collectionsWeek ?? [],
    announced: settled(announced, [] as ReleaseCardData[]),
    discussing: ov?.discussing ?? [],
    recommendations: ov?.recommendations ?? [],
  };
}

export interface HeroDetails {
  meta: HeroMeta;
  /** Релиз уже в каком-то списке профиля */
  inList: boolean;
  /** Онгоинг: метка «10 из 12 эп» вместо «Рекомендуем» */
  ongoing: boolean;
  continueTarget: ContinueTarget | null;
}

const detailsCache = new Map<number, Promise<HeroDetails | null>>();

/** Подробности релиза для текущего слайда (рейтинг, жанры, статус закладки, с какой серии продолжить). */
export function loadHeroDetails(releaseId: number): Promise<HeroDetails | null> {
  const cached = detailsCache.get(releaseId);
  if (cached) return cached;
  const task = (async (): Promise<HeroDetails | null> => {
    try {
      const data = await window.anixApi?.release?.info?.(releaseId);
      const raw = (data?.release ?? null) as Raw | null;
      if (!raw) return null;
      const status = raw.status as { id?: number } | undefined;
      const statusId = typeof status?.id === 'number' ? status.id : typeof raw.status_id === 'number' ? raw.status_id : null;
      const signedIn = get(isAuthenticated);
      return {
        meta: heroMeta(raw),
        inList: typeof raw.profile_list_status === 'number' && raw.profile_list_status > 0,
        ongoing: statusId === 2,
        continueTarget: signedIn ? await loadContinueTarget(releaseId).catch(() => null) : null,
      };
    } catch {
      detailsCache.delete(releaseId);
      return null;
    }
  })();
  detailsCache.set(releaseId, task);
  return task;
}

/** Закладка из героя поменяла статус: следующее чтение возьмёт свежие данные. */
export function forgetHeroDetails(releaseId: number): void {
  detailsCache.delete(releaseId);
}

/** «Продолжить просмотр»: с сохранённого места, если оно есть, иначе окно выбора серии. */
export async function playContinue(item: ContinueItem): Promise<void> {
  const { card, progress } = item;
  if (!card.id) return;
  const title = releaseCardTitle(card);
  if (progress?.source_id) {
    await launchPlayer({
      releaseId: card.id,
      sourceId: progress.source_id,
      ep: progress.episode_position,
      title,
      sourceName: progress.source_name ?? '',
      dubberId: progress.dubber_id ?? undefined,
      dubberName: progress.dubber_name ?? undefined,
      resume: true,
    });
    return;
  }
  openWatchModal(card.id, title);
}
