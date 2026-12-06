/** Состояние раздела «Серии» на странице тайтла: озвучки, источник, плитки, запуск. */
import { untrack } from 'svelte';
import {
  loadDubberEpisodes,
  loadReleaseDubbers,
  playReleaseEpisode,
  type EpisodeRow,
  type ReleaseDubber,
  type ReleaseSource,
} from '../../services/release-episodes';
import { fetchWatchProgress, type WatchProgress } from '../../services/watch-progress';
import type { ContinueTarget } from '../../services/watch-continue';
import { getWatchModalState, saveWatchModalState } from '../../stores/modals';
import { getMobilePlayerPrefs, setMobilePlayerPrefs, type MobilePlayerKind } from '../../utils/mobile-player';
import { setPreferredExternalPlayerId, type ExternalPlayerId } from '../../utils/player-integration';
import { episodeTiles, nextEpisodeTile, pickDubberId, type EpisodeTile } from '../../lib/kinozal/release';

export type ReleaseEpisodesStatus = 'loading' | 'ready' | 'empty' | 'error';

/** Через сколько после закрытия плеера перечитывать прогресс (сервер успевает сохранить таймкод) */
const AFTER_PLAYER_MS = 800;

export function useReleaseEpisodes(
  getId: () => number,
  getContinue: () => ContinueTarget | null,
  getTitle: () => string,
) {
  let dubbers = $state<ReleaseDubber[]>([]);
  let dubberId = $state<number | null>(null);
  let source = $state<ReleaseSource | null>(null);
  let episodes = $state<EpisodeRow[]>([]);
  let progress = $state<WatchProgress[]>([]);
  let status = $state<ReleaseEpisodesStatus>('loading');
  /** Серия ждёт выбора плеера («спрашивать каждый раз») */
  let chooser = $state<{ position: number; resume: boolean } | null>(null);
  /** Пользователь сам выбрал озвучку — продолжение больше не переключает её */
  let userPicked = false;
  /** Какая цель продолжения уже применена (`дуббер:источник`) — чтобы не зациклиться */
  let appliedContinue = '';
  let gen = 0;

  const dubber = $derived(dubbers.find((d) => d.id === dubberId) ?? null);

  /** Цель продолжения считается, только если выбрана её озвучка и её источник */
  const continueTarget = $derived.by(() => {
    const c = getContinue();
    if (!c || c.dubberId == null || c.dubberId !== dubberId) return null;
    return source && source.id === c.sourceId ? c : null;
  });

  const tiles = $derived(
    episodeTiles(
      episodes,
      progress.filter((p) => p.dubber_id === dubberId || (p.dubber_id == null && p.source_id === source?.id)),
    ),
  );

  const next = $derived<EpisodeTile | null>(nextEpisodeTile(tiles, continueTarget?.episode ?? null));

  async function loadProgress(releaseId: number, my: number) {
    const items = await fetchWatchProgress(releaseId);
    if (my === gen) progress = items ?? [];
  }

  async function loadEpisodes(releaseId: number, forDubber: number, preferredSourceId?: number) {
    const my = ++gen;
    status = 'loading';
    void loadProgress(releaseId, my);
    try {
      const res = await loadDubberEpisodes(releaseId, forDubber, preferredSourceId);
      if (my !== gen) return;
      source = res.source;
      episodes = res.episodes;
      status = res.episodes.length ? 'ready' : 'empty';
    } catch {
      if (my !== gen) return;
      source = null;
      episodes = [];
      status = 'error';
    }
  }

  async function loadAll(releaseId: number) {
    const my = ++gen;
    status = 'loading';
    dubbers = [];
    dubberId = null;
    source = null;
    episodes = [];
    progress = [];
    try {
      const list = await loadReleaseDubbers(releaseId);
      if (my !== gen) return;
      dubbers = list;
      if (!list.length) {
        status = 'empty';
        return;
      }
      const c = untrack(getContinue);
      const picked = pickDubberId(list, {
        continueDubberId: c?.dubberId,
        lastDubberId: getWatchModalState(releaseId)?.selectedDubberId,
      });
      if (picked == null) {
        status = 'empty';
        return;
      }
      dubberId = picked;
      const preferSource = c && c.dubberId === picked ? c.sourceId : undefined;
      if (preferSource != null) appliedContinue = `${picked}:${preferSource}`;
      await loadEpisodes(releaseId, picked, preferSource);
    } catch {
      if (my === gen) status = 'error';
    }
  }

  function rememberDubber(releaseId: number, id: number) {
    const cached = getWatchModalState(releaseId);
    saveWatchModalState({
      releaseId,
      modalView: cached?.modalView ?? 'variants',
      variantFilter: cached?.variantFilter ?? 'voice',
      selectedDubberId: id,
      selectedSourceId: cached?.selectedSourceId ?? null,
      searchInput: cached?.searchInput ?? '',
      selectedEpisodePos: cached?.selectedEpisodePos ?? null,
    });
  }

  function selectDubber(id: number) {
    const releaseId = getId();
    if (!dubbers.some((d) => d.id === id)) return;
    userPicked = true;
    rememberDubber(releaseId, id);
    if (id === dubberId && status !== 'error') return;
    dubberId = id;
    const c = getContinue();
    void loadEpisodes(releaseId, id, c && c.dubberId === id ? c.sourceId : undefined);
  }

  function retry() {
    const releaseId = getId();
    if (!dubbers.length || dubberId == null) void loadAll(releaseId);
    else void loadEpisodes(releaseId, dubberId, source?.id);
  }

  async function launch(kind: MobilePlayerKind, position: number, resume: boolean) {
    if (!dubber || !source) return;
    await playReleaseEpisode({
      releaseId: getId(),
      title: getTitle(),
      dubber,
      source,
      position,
      kind,
      resume,
    });
  }

  async function play(tile?: EpisodeTile) {
    const t = tile ?? next;
    if (!t || !dubber || !source) return;
    const resume = !!continueTarget && continueTarget.episode === t.position;
    const prefs = getMobilePlayerPrefs();
    if (prefs.ask) {
      chooser = { position: t.position, resume };
      return;
    }
    await launch(prefs.kind, t.position, resume);
  }

  /** Ответ окна выбора плеера — как в окне серий */
  function choosePlayer(kind: MobilePlayerKind, remember: boolean, playerId?: ExternalPlayerId) {
    const pending = chooser;
    chooser = null;
    if (remember) {
      setMobilePlayerPrefs({ kind, ask: false });
      if (kind === 'external' && playerId) setPreferredExternalPlayerId(playerId);
    }
    if (pending) void launch(kind, pending.position, pending.resume);
  }

  function closeChooser() {
    chooser = null;
  }

  /** Тихо перечитать прогресс и отметки «просмотрено» (после плеера) */
  async function refreshProgress() {
    const releaseId = getId();
    const forDubber = dubberId;
    const forSource = source?.id;
    if (forDubber == null) return;
    const my = gen;
    const [items, res] = await Promise.all([
      fetchWatchProgress(releaseId),
      loadDubberEpisodes(releaseId, forDubber, forSource).catch(() => null),
    ]);
    if (my !== gen) return;
    if (items) progress = items;
    if (res && res.source?.id === forSource) episodes = res.episodes;
  }

  // Новый тайтл — всё заново; закрылся плеер — перечитать прогресс
  $effect(() => {
    const releaseId = getId();
    if (!(releaseId > 0)) return;
    userPicked = false;
    appliedContinue = '';
    void untrack(() => loadAll(releaseId));
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onPlayerClosed = () => {
      clearTimeout(timer);
      timer = setTimeout(() => void refreshProgress(), AFTER_PLAYER_MS);
    };
    window.addEventListener('player:windowClosed', onPlayerClosed);
    return () => {
      gen++;
      clearTimeout(timer);
      window.removeEventListener('player:windowClosed', onPlayerClosed);
    };
  });

  // Цель продолжения пришла позже озвучек: переключиться на неё, пока пользователь не выбрал сам
  $effect(() => {
    const c = getContinue();
    if (!c || c.dubberId == null || !dubbers.length) return;
    const key = `${c.dubberId}:${c.sourceId}`;
    untrack(() => {
      if (userPicked || appliedContinue === key) return;
      if (!dubbers.some((d) => d.id === c.dubberId)) return;
      appliedContinue = key;
      if (c.dubberId === dubberId && source?.id === c.sourceId) return;
      dubberId = c.dubberId as number;
      void loadEpisodes(getId(), c.dubberId as number, c.sourceId);
    });
  });

  return {
    get dubbers() { return dubbers; },
    get dubberId() { return dubberId; },
    get dubber() { return dubber; },
    get source() { return source; },
    get episodes() { return episodes; },
    get tiles() { return tiles; },
    get next() { return next; },
    get continueTarget() { return continueTarget; },
    get status() { return status; },
    get chooser() { return chooser; },
    selectDubber,
    retry,
    play,
    choosePlayer,
    closeChooser,
    refreshProgress,
  };
}

export type ReleaseEpisodesController = ReturnType<typeof useReleaseEpisodes>;
