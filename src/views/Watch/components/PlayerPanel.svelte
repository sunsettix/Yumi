<script lang="ts">
  import { tick } from 'svelte';
  import { fade, fly } from 'svelte/transition';
  import KzChip from '../../../components/kz/KzChip.svelte';
  import KzSkeleton from '../../../components/kz/KzSkeleton.svelte';
  import { iconCheck, iconDownload, iconMic, iconPin, iconSearch, iconX } from '../../../components/icons';
  import { episodeDisplayLabel, episodeDisplayNumber } from '../../../utils/episode-display';
  import { isFillerEpisode } from '../../../utils/episode-filler';
  import { sourcePlayerLabel } from '../../../utils/dubber-sources';
  import { formatQualityHeight, isDubberNovelty, qualityHeight } from '../../../utils/dubber-meta';
  import { resolveCdnAssetUrl } from '../../../utils/posterUrl';
  import { sourceAvailabilityLabels } from '../source-availability';
  import { groupDubbers, panelEpisodes, panelTabs, type PanelTab } from '../../../lib/kinozal/player';
  import type { DownloadedEpisodeItem, DubberItem, EpisodeItem, SourceItem } from '../_types';

  interface Props {
    /** Открытая вкладка; null — панель закрыта */
    tab: PanelTab | null;
    loading: boolean;
    localMode: boolean;
    title: string;
    episodes: EpisodeItem[];
    currentEp: number;
    downloadedPositions: number[];
    dubbers: DubberItem[];
    currentDubberId: string;
    dubberName: string;
    lastEpisodeTypeUpdateId: number | null;
    downloadedEpisodes: DownloadedEpisodeItem[];
    currentDownloadedPath: string;
    sources: SourceItem[];
    currentSourceId: string;
    sourceName: string;
    /** Кнопка, которая открывает панель: клик по ней не считается кликом мимо */
    toggle?: HTMLElement | null;
    ontab: (tab: PanelTab) => void;
    onselectEp: (ep: number) => void;
    onselectDub: (dub: DubberItem) => void;
    onselectSource: (src: SourceItem) => void;
    onselectDownloadedDub: (dubberName: string) => void;
    ontogglePinDub: (dub: DubberItem) => void | Promise<void>;
    onclose: () => void;
  }

  let {
    tab,
    loading,
    localMode,
    title,
    episodes,
    currentEp,
    downloadedPositions,
    dubbers,
    currentDubberId,
    dubberName,
    lastEpisodeTypeUpdateId,
    downloadedEpisodes,
    currentDownloadedPath,
    sources,
    currentSourceId,
    sourceName,
    toggle = null,
    ontab,
    onselectEp,
    onselectDub,
    onselectSource,
    onselectDownloadedDub,
    ontogglePinDub,
    onclose,
  }: Props = $props();

  const TAB_LABELS: Record<PanelTab, string> = { series: 'Серии', dubbing: 'Озвучки', source: 'Источник' };
  /** Поиск по номеру нужен только длинному списку */
  const SEARCH_FROM = 24;

  const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tabs = $derived(panelTabs(localMode));
  const list = $derived(panelEpisodes(episodes, downloadedPositions, localMode));
  const downloadedSet = $derived(new Set(downloadedPositions));
  const groups = $derived(groupDubbers(dubbers));

  let query = $state('');
  let panelEl = $state<HTMLElement | null>(null);

  $effect(() => {
    void tab;
    query = '';
  });

  const shownEpisodes = $derived.by(() => {
    const q = query.trim();
    if (!q) return list;
    return list.filter((ep) => {
      const n = episodeDisplayNumber(ep, list);
      return (n != null && String(n).startsWith(q)) || (ep.name ?? '').toLowerCase().includes(q.toLowerCase());
    });
  });

  const localDubbers = $derived.by(() => {
    const map = new Map<string, number>();
    for (const d of downloadedEpisodes) {
      const name = (d.dubberName || 'Скачанное').trim() || 'Скачанное';
      map.set(name, (map.get(name) || 0) + 1);
    }
    return [...map.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  });

  const dubQuery = $derived(query.trim().toLowerCase());
  const matchDub = (name: string) => !dubQuery || name.toLowerCase().includes(dubQuery);

  function seriesWord(n: number): string {
    const m10 = n % 10;
    const m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return 'серия';
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return 'серии';
    return 'серий';
  }

  function dubQuality(d: DubberItem): string | null {
    return formatQualityHeight(Math.max(qualityHeight(d.quality), qualityHeight(d.max_quality)));
  }

  function sourceQuality(s: SourceItem): string | null {
    return formatQualityHeight(Math.max(s.episodeQuality ?? 0, qualityHeight(s.max_quality), qualityHeight(s.quality)));
  }

  function isCurrentSource(s: SourceItem): boolean {
    return String(s.id) === String(currentSourceId) || s.name === sourceName;
  }

  // Открылась вкладка «Серии» — прокрутить к текущей серии
  $effect(() => {
    if (tab !== 'series' || loading) return;
    void list.length;
    void tick().then(() => {
      panelEl?.querySelector<HTMLElement>('[data-current="true"]')?.scrollIntoView({ block: 'center' });
    });
  });

  function onWindowKey(e: KeyboardEvent) {
    if (!tab || e.key !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation();
    onclose();
  }

  function onBackdropDown(e: PointerEvent) {
    if (toggle && e.target instanceof Node && toggle.contains(e.target)) return;
    onclose();
  }
</script>

<svelte:window onkeydown={onWindowKey} />

{#if tab}
  <div
    class="kz-panel-backdrop"
    role="presentation"
    onpointerdown={onBackdropDown}
    transition:fade={{ duration: 160 }}
  ></div>
  <aside
    class="kz-panel"
    aria-label="Серии и озвучки"
    bind:this={panelEl}
    transition:fly={{ x: reduced ? 0 : 380, opacity: reduced ? 0 : 1, duration: reduced ? 160 : 240 }}
  >
    <header class="kz-panel__head">
      <div class="kz-panel__tabs" role="tablist" aria-label="Разделы">
        {#each tabs as t (t)}
          <KzChip label={TAB_LABELS[t]} selected={tab === t} onclick={() => ontab(t)} />
        {/each}
      </div>
      <button type="button" class="kz-panel__close" aria-label="Закрыть" onclick={onclose}>{@html iconX(18)}</button>
    </header>

    {#if (tab === 'series' && list.length > SEARCH_FROM) || (tab === 'dubbing' && (dubbers.length > 8 || localDubbers.length > 6))}
      <label class="kz-panel__search">
        <span aria-hidden="true">{@html iconSearch(16)}</span>
        <input
          type="text"
          inputmode={tab === 'series' ? 'numeric' : 'text'}
          placeholder={tab === 'series' ? 'Номер серии…' : 'Поиск озвучек и субтитров…'}
          bind:value={query}
        />
      </label>
    {/if}

    <div class="kz-panel__body">
      {#if loading}
        {#if tab === 'series'}
          <div class="kz-panel__grid" aria-hidden="true">
            {#each Array.from({ length: 20 }, (_, i) => i) as i (i)}<KzSkeleton height={52} radius={12} />{/each}
          </div>
        {:else}
          <div class="kz-panel__rows" aria-hidden="true">
            {#each [0, 1, 2, 3, 4, 5] as i (i)}<KzSkeleton height={48} radius={12} />{/each}
          </div>
        {/if}
      {:else if tab === 'series'}
        {#if localMode && downloadedPositions.length === 0}
          <p class="kz-panel__empty">Нет скачанных серий</p>
        {:else if shownEpisodes.length === 0}
          <p class="kz-panel__empty">{query ? 'Нет такой серии' : 'Серий нет'}</p>
        {:else}
          <p class="kz-panel__caption">
            {localMode ? `Скачано: ${list.length}` : `${list.length} ${seriesWord(list.length)}`}
          </p>
          <div class="kz-panel__grid">
            {#each shownEpisodes as ep (ep.position)}
              {@const n = episodeDisplayNumber(ep, list)}
              {@const current = ep.position === currentEp}
              {@const filler = isFillerEpisode(title, ep)}
              <button
                type="button"
                class="kz-ep"
                class:kz-ep--current={current}
                class:kz-ep--watched={ep.is_watched}
                class:kz-ep--wide={n == null}
                data-current={current}
                title={episodeDisplayLabel(ep, list) + (filler ? ' · филлер' : '')}
                aria-current={current ? 'true' : undefined}
                onclick={() => onselectEp(ep.position)}
              >
                <span class="kz-ep__num">{n ?? ep.name}</span>
                {#if filler}<span class="kz-ep__tag">филлер</span>{/if}
                {#if localMode && downloadedSet.has(ep.position)}
                  <span class="kz-ep__mark" aria-label="скачана">{@html iconDownload(11)}</span>
                {:else if ep.is_watched}
                  <span class="kz-ep__mark" aria-label="просмотрена">{@html iconCheck(11)}</span>
                {/if}
              </button>
            {/each}
          </div>
        {/if}
      {:else if tab === 'dubbing'}
        {#snippet dubRow(d: DubberItem)}
          {@const current = String(d.id) === currentDubberId && !currentDownloadedPath}
          {@const quality = dubQuality(d)}
          <div class="kz-row" class:kz-row--current={current}>
            <button type="button" class="kz-row__main" aria-current={current ? 'true' : undefined} onclick={() => onselectDub(d)}>
              <span class="kz-row__icon" aria-hidden="true">
                {#if d.icon}<img src={resolveCdnAssetUrl(d.icon)} alt="" loading="lazy" />{:else}{@html iconMic(16)}{/if}
              </span>
              <span class="kz-row__text">
                <span class="kz-row__name">{d.name}</span>
                <span class="kz-row__meta">
                  {#if isDubberNovelty(d.id, lastEpisodeTypeUpdateId)}<span class="kz-row__new">Новинка</span>{/if}
                  {#if d.episode_count}<span>{d.episode_count} эп</span>{/if}
                  {#if quality}<span>{quality}</span>{/if}
                </span>
              </span>
              {#if current}<span class="kz-row__check" aria-hidden="true">{@html iconCheck(16)}</span>{/if}
            </button>
            <button
              type="button"
              class="kz-row__pin"
              class:kz-row__pin--on={d.pinned === true}
              aria-pressed={d.pinned === true}
              aria-label="{d.pinned ? 'Открепить' : 'Закрепить'} {groups.sub.includes(d) ? 'субтитры' : 'озвучку'}"
              title={d.pinned ? 'Открепить' : 'Закрепить'}
              onclick={() => void ontogglePinDub(d)}
            >{@html iconPin(14)}</button>
          </div>
        {/snippet}

        {@const voice = groups.voice.filter((d) => matchDub(d.name))}
        {@const sub = groups.sub.filter((d) => matchDub(d.name))}
        {@const local = localDubbers.filter((d) => matchDub(d.name))}
        {#if local.length}
          <h3 class="kz-panel__group">{localMode ? 'Локальные' : 'Скачанные'}</h3>
          <div class="kz-panel__rows">
            {#each local as d (d.name)}
              {@const current = !!currentDownloadedPath && dubberName === d.name}
              <div class="kz-row" class:kz-row--current={current}>
                <button type="button" class="kz-row__main" onclick={() => onselectDownloadedDub(d.name)}>
                  <span class="kz-row__icon" aria-hidden="true">{@html iconDownload(16)}</span>
                  <span class="kz-row__text">
                    <span class="kz-row__name">{d.name}</span>
                    <span class="kz-row__meta"><span>{d.count} {seriesWord(d.count)}</span></span>
                  </span>
                  {#if current}<span class="kz-row__check" aria-hidden="true">{@html iconCheck(16)}</span>{/if}
                </button>
              </div>
            {/each}
          </div>
        {/if}
        {#if !localMode}
          {#if voice.length}
            <h3 class="kz-panel__group">Озвучка</h3>
            <div class="kz-panel__rows">{#each voice as d (d.id)}{@render dubRow(d)}{/each}</div>
          {/if}
          {#if sub.length}
            <h3 class="kz-panel__group">Субтитры</h3>
            <div class="kz-panel__rows">{#each sub as d (d.id)}{@render dubRow(d)}{/each}</div>
          {/if}
        {/if}
        {#if !local.length && (localMode || (!voice.length && !sub.length))}
          <p class="kz-panel__empty">
            {query ? 'Нет результатов' : localMode ? 'Нет локальных файлов' : 'Озвучки и субтитры не найдены'}
          </p>
        {/if}
      {:else if tab === 'source'}
        {#if sources.length === 0}
          <p class="kz-panel__empty">Нет источников</p>
        {:else}
          <div class="kz-panel__rows">
            {#each sources as s (s.id)}
              {@const current = isCurrentSource(s)}
              {@const quality = sourceQuality(s)}
              <div class="kz-row" class:kz-row--current={current}>
                <button type="button" class="kz-row__main" aria-current={current ? 'true' : undefined} onclick={() => onselectSource(s)}>
                  <span class="kz-row__text">
                    <span class="kz-row__name">{sourcePlayerLabel(s.name, dubberName)}</span>
                    {#if quality || s.availability}
                      <span class="kz-row__meta">
                        {#if quality}<span>{quality}</span>{/if}
                        {#if s.availability}<span>{sourceAvailabilityLabels[s.availability]}</span>{/if}
                      </span>
                    {/if}
                  </span>
                  {#if current}<span class="kz-row__check" aria-hidden="true">{@html iconCheck(16)}</span>{/if}
                </button>
              </div>
            {/each}
          </div>
        {/if}
      {/if}
    </div>
  </aside>
{/if}

<style>
  .kz-panel-backdrop {
    position: absolute;
    inset: 0;
    z-index: 5;
    background: rgb(0 0 0 / 25%);
    pointer-events: auto;
  }

  /* В окне плеера сверху его заголовок — панель начинается под ним */
  .kz-panel {
    position: absolute;
    top: var(--player-chrome-top, 0px);
    right: 0;
    bottom: 0;
    z-index: 6;
    display: flex;
    flex-direction: column;
    width: min(380px, 100%);
    border-left: 1px solid var(--kz-border);
    border-radius: 16px 0 0 16px;
    background: rgb(14 14 18 / 86%);
    box-shadow: -30px 0 80px rgb(0 0 0 / 45%);
    color: var(--kz-text);
    font-family: var(--kz-font);
    backdrop-filter: blur(var(--kz-blur)) saturate(1.3);
    pointer-events: auto;
  }

  .kz-panel__head {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 18px 16px 14px 20px;
  }

  .kz-panel__tabs {
    display: flex;
    flex: 1;
    flex-wrap: wrap;
    gap: 6px;
  }

  .kz-panel__close {
    display: grid;
    flex: none;
    place-items: center;
    width: 34px;
    height: 34px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: var(--kz-surface-2);
    color: var(--kz-text-2);
    cursor: pointer;
  }

  .kz-panel__close:hover {
    background: var(--kz-surface-3);
    color: var(--kz-text);
  }

  .kz-panel__search {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 0 20px 12px;
    padding: 0 12px;
    height: 38px;
    border: 1px solid var(--kz-border);
    border-radius: 12px;
    background: var(--kz-surface-1);
    color: var(--kz-text-3);
  }

  .kz-panel__search:focus-within {
    border-color: rgb(var(--kz-accent-rgb) / 60%);
  }

  .kz-panel__search input {
    flex: 1;
    min-width: 0;
    border: 0;
    background: none;
    color: var(--kz-text);
    font: 500 14px var(--kz-font);
    outline: none;
  }

  .kz-panel__body {
    flex: 1;
    min-height: 0;
    padding: 0 20px 20px;
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-color: rgb(255 255 255 / 18%) transparent;
    scrollbar-width: thin;
  }

  .kz-panel__caption {
    margin: 0 0 10px;
    color: var(--kz-text-3);
    font-size: 12.5px;
  }

  .kz-panel__group {
    margin: 16px 0 8px;
    color: var(--kz-text-3);
    font-size: 11.5px;
    font-weight: 600;
    letter-spacing: 0.12em;
    text-transform: uppercase;
  }

  .kz-panel__group:first-child {
    margin-top: 0;
  }

  .kz-panel__grid {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 6px;
  }

  .kz-panel__rows {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .kz-panel__empty {
    margin: 12px 0;
    color: var(--kz-text-2);
    font-size: 14px;
  }

  .kz-ep {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 1px;
    height: 52px;
    padding: 0 4px;
    border: 1px solid transparent;
    border-radius: 12px;
    background: var(--kz-surface-2);
    color: var(--kz-text);
    font-family: var(--kz-font);
    cursor: pointer;
    transition: background-color var(--kz-dur-fast) var(--kz-ease);
  }

  .kz-ep:hover {
    background: var(--kz-surface-3);
  }

  .kz-ep:focus-visible {
    outline: 2px solid var(--kz-accent);
    outline-offset: 2px;
  }

  .kz-ep--wide {
    grid-column: span 5;
  }

  .kz-ep--current,
  .kz-ep--current:hover {
    border-color: rgb(var(--kz-accent-rgb) / 70%);
    background: rgb(var(--kz-accent-rgb) / 18%);
    color: var(--kz-accent);
  }

  .kz-ep--watched:not(.kz-ep--current) .kz-ep__num {
    opacity: 0.55;
  }

  .kz-ep__num {
    max-width: 100%;
    overflow: hidden;
    font-size: 16px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .kz-ep__tag {
    color: var(--kz-text-3);
    font-size: 9.5px;
    font-weight: 600;
    text-transform: uppercase;
  }

  .kz-ep__mark {
    position: absolute;
    top: 5px;
    right: 6px;
    display: inline-flex;
    color: var(--kz-text-3);
  }

  .kz-row {
    display: flex;
    align-items: center;
    border-radius: 12px;
    transition: background-color var(--kz-dur-fast) var(--kz-ease);
  }

  .kz-row:hover {
    background: var(--kz-surface-2);
  }

  .kz-row--current {
    background: rgb(var(--kz-accent-rgb) / 12%);
  }

  .kz-row__main {
    display: flex;
    flex: 1;
    align-items: center;
    gap: 12px;
    min-width: 0;
    min-height: 48px;
    padding: 6px 10px;
    border: 0;
    border-radius: 12px;
    background: none;
    color: var(--kz-text);
    font-family: var(--kz-font);
    text-align: left;
    cursor: pointer;
  }

  .kz-row__main:focus-visible {
    outline: 2px solid var(--kz-accent);
    outline-offset: -2px;
  }

  .kz-row__icon {
    display: grid;
    flex: none;
    place-items: center;
    width: 32px;
    height: 32px;
    overflow: hidden;
    border-radius: 50%;
    background: var(--kz-surface-3);
    color: var(--kz-text-2);
  }

  .kz-row__icon img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .kz-row__text {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .kz-row__name {
    overflow: hidden;
    font-size: 14px;
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .kz-row--current .kz-row__name {
    color: var(--kz-accent);
  }

  .kz-row__meta {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 10px;
    color: var(--kz-text-3);
    font-size: 12px;
  }

  .kz-row__new {
    color: var(--kz-accent);
    font-weight: 600;
  }

  .kz-row__check {
    display: inline-flex;
    flex: none;
    color: var(--kz-accent);
  }

  .kz-row__pin {
    display: grid;
    flex: none;
    place-items: center;
    width: 32px;
    height: 32px;
    margin-right: 6px;
    padding: 0;
    border: 0;
    border-radius: 8px;
    background: none;
    color: var(--kz-text-3);
    opacity: 0;
    cursor: pointer;
    transition:
      opacity var(--kz-dur-fast) var(--kz-ease),
      color var(--kz-dur-fast) var(--kz-ease);
  }

  .kz-row:hover .kz-row__pin,
  .kz-row__pin:focus-visible,
  .kz-row__pin--on {
    opacity: 1;
  }

  .kz-row__pin--on {
    color: var(--kz-accent);
  }

  .kz-row__pin:hover {
    color: var(--kz-text);
  }
</style>
