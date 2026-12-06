<script lang="ts">
  import KzSection from '../../../components/kz/KzSection.svelte';
  import KzChip from '../../../components/kz/KzChip.svelte';
  import KzButton from '../../../components/kz/KzButton.svelte';
  import KzMenu, { type KzMenuItem } from '../../../components/kz/KzMenu.svelte';
  import KzSkeleton from '../../../components/kz/KzSkeleton.svelte';
  import DesktopPlayerChooser from '../../../components/DesktopPlayerChooser.svelte';
  import { supportsSourceWebPlayer } from '../../../../electron/lib/custom-sources.mjs';
  import { iconCheck, iconPlay } from '../../../components/icons';
  import { sourcePlayerLabel } from '../../../utils/dubber-sources';
  import { episodeRanges, seriesCountLabel, type EpisodeTile } from '../../../lib/kinozal/release';
  import type { ReleaseEpisodesController } from '../_useReleaseEpisodes.svelte';

  interface Props {
    ctl: ReleaseEpisodesController;
    onOpenAll: () => void;
  }

  let { ctl, onOpenAll }: Props = $props();

  /** Сколько чипов озвучек видно сразу; остальные — в меню «Ещё N» */
  const VISIBLE_DUBBERS = 6;

  const visibleDubbers = $derived.by(() => {
    const head = ctl.dubbers.slice(0, VISIBLE_DUBBERS);
    const sel = ctl.dubber;
    if (!sel || head.some((d) => d.id === sel.id)) return head;
    return [...head.slice(0, VISIBLE_DUBBERS - 1), sel];
  });
  const restDubbers = $derived(ctl.dubbers.filter((d) => !visibleDubbers.includes(d)));

  let moreOpen = $state(false);
  let moreEl = $state<HTMLButtonElement | null>(null);
  const moreItems = $derived<KzMenuItem[]>(
    restDubbers.map((d) => ({
      id: String(d.id),
      label: d.isSub ? `${d.name} · субтитры` : d.name,
      checked: d.id === ctl.dubberId,
      onSelect: () => ctl.selectDubber(d.id),
    })),
  );

  const subtitle = $derived.by(() => {
    if (ctl.status !== 'ready') return undefined;
    // У фильма одна серия без номера — считать нечего
    const single = ctl.tiles.length === 1 && ctl.tiles[0].number == null;
    const parts = single ? [] : [seriesCountLabel(ctl.tiles.length)];
    if (ctl.dubber) parts.push(ctl.dubber.name);
    if (ctl.source) parts.push(sourcePlayerLabel(ctl.source.name, ctl.dubber?.name ?? ''));
    return parts.join(' · ');
  });

  // Длинный список — диапазоны по 100; сразу открыт тот, где серия «Смотреть»
  const ranges = $derived(episodeRanges(ctl.tiles.length));
  const rangeKey = $derived(`${ctl.dubberId}:${ctl.source?.id ?? ''}`);
  let pickedRange = $state<{ key: string; index: number } | null>(null);
  const activeRange = $derived.by(() => {
    if (!ranges.length) return -1;
    if (pickedRange?.key === rangeKey && pickedRange.index < ranges.length) return pickedRange.index;
    const nextIndex = ctl.next ? ctl.tiles.indexOf(ctl.next) : 0;
    return Math.max(0, ranges.findIndex((r) => nextIndex >= r.start && nextIndex < r.end));
  });
  const shownTiles = $derived(
    activeRange >= 0 ? ctl.tiles.slice(ranges[activeRange].start, ranges[activeRange].end) : ctl.tiles,
  );

  function tileLabel(t: EpisodeTile): string {
    const parts = [t.label];
    if (t.title) parts.push(t.title);
    if (t.watched) parts.push('просмотрено');
    else if (t.progress != null) parts.push(`просмотрено ${Math.round(t.progress * 100)}%`);
    return parts.join(', ');
  }
</script>

<KzSection title="Серии" {subtitle} id="episodes">
  {#snippet actions()}
    <KzButton variant="glass" size="md" label="Все источники" onclick={onOpenAll} />
  {/snippet}

  {#if ctl.status === 'loading' && !ctl.dubbers.length}
    <div class="eps__chips" aria-hidden="true">
      {#each [120, 96, 140, 88] as w, i (i)}<KzSkeleton width={w} height={34} radius={999} />{/each}
    </div>
  {:else if ctl.dubbers.length}
    <div class="eps__chips" role="group" aria-label="Озвучка">
      {#each visibleDubbers as d (d.id)}
        <KzChip
          label={d.name}
          title={d.isSub ? 'Субтитры' : undefined}
          count={d.isSub ? 'суб' : d.episodeCount ?? undefined}
          selected={d.id === ctl.dubberId}
          onclick={() => ctl.selectDubber(d.id)}
        />
      {/each}
      {#if restDubbers.length}
        <KzChip
          bind:el={moreEl}
          label={`Ещё ${restDubbers.length}`}
          selected={restDubbers.some((d) => d.id === ctl.dubberId)}
          onclick={() => (moreOpen = !moreOpen)}
        />
        <KzMenu bind:open={moreOpen} anchor={moreEl} items={moreItems} align="start" label="Другие озвучки" />
      {/if}
    </div>
  {/if}

  {#if ranges.length && ctl.status === 'ready'}
    <div class="eps__chips eps__ranges" role="group" aria-label="Диапазон серий">
      {#each ranges as r, i (r.start)}
        <KzChip
          label={r.label}
          selected={i === activeRange}
          onclick={() => (pickedRange = { key: rangeKey, index: i })}
        />
      {/each}
    </div>
  {/if}

  {#if ctl.status === 'loading'}
    <div class="eps__grid" aria-hidden="true">
      {#each Array.from({ length: 12 }, (_, i) => i) as i (i)}<KzSkeleton height={84} radius={14} />{/each}
    </div>
  {:else if ctl.status === 'empty'}
    <p class="eps__note">Серий пока нет.</p>
  {:else if ctl.status === 'error'}
    <div class="eps__note eps__note--error">
      <span>Не получилось загрузить серии.</span>
      <KzButton variant="glass" size="md" label="Повторить" onclick={() => ctl.retry()} />
    </div>
  {:else}
    <div class="eps__grid">
      {#each shownTiles as t (t.position)}
        {@const isNext = t === ctl.next}
        <button
          type="button"
          class="eps__tile"
          class:eps__tile--next={isNext}
          class:eps__tile--watched={t.watched}
          aria-label={tileLabel(t)}
          onclick={() => void ctl.play(t)}
        >
          <span class="eps__num" class:eps__num--text={t.number == null}>{t.number ?? t.label}</span>
          <span class="eps__name">{t.title ?? (t.number != null ? 'серия' : '')}</span>
          {#if t.watched}
            <span class="eps__check" aria-hidden="true">{@html iconCheck(12)}</span>
          {:else if isNext}
            <span class="eps__play" aria-hidden="true">{@html iconPlay(12)}</span>
          {/if}
          {#if t.progress != null}
            <span class="eps__bar" aria-hidden="true"><i style:width="{t.progress * 100}%"></i></span>
          {/if}
        </button>
      {/each}
    </div>
  {/if}
</KzSection>

{#if ctl.chooser}
  <DesktopPlayerChooser
    allowWeb={ctl.source ? supportsSourceWebPlayer(ctl.source.id) : true}
    onChoose={ctl.choosePlayer}
    onClose={ctl.closeChooser}
  />
{/if}

<style>
  .eps__chips {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 14px;
  }

  .eps__ranges {
    margin-bottom: 18px;
  }

  .eps__grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
    gap: 10px;
  }

  .eps__tile {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
    gap: 2px;
    min-height: 84px;
    padding: 12px 16px;
    overflow: hidden;
    border: 1px solid var(--kz-border);
    border-radius: 14px;
    background: var(--kz-surface-1);
    color: var(--kz-text);
    font-family: var(--kz-font);
    text-align: left;
    cursor: pointer;
    transition:
      background-color var(--kz-dur-fast) var(--kz-ease),
      border-color var(--kz-dur-fast) var(--kz-ease),
      transform var(--kz-dur-fast) var(--kz-ease);
  }

  .eps__tile:hover {
    border-color: rgb(255 255 255 / 18%);
    background: var(--kz-surface-3);
  }

  .eps__tile:active {
    transform: scale(0.98);
  }

  .eps__tile:focus-visible {
    outline: 2px solid var(--kz-accent);
    outline-offset: 2px;
  }

  .eps__tile--next {
    border-color: rgb(var(--kz-accent-rgb) / 70%);
    background: rgb(var(--kz-accent-rgb) / 8%);
    box-shadow: 0 0 0 1px rgb(var(--kz-accent-rgb) / 40%);
  }

  .eps__tile--watched .eps__num,
  .eps__tile--watched .eps__name {
    opacity: 0.5;
  }

  .eps__num {
    font-size: 28px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    line-height: 1.1;
    letter-spacing: -0.02em;
  }

  .eps__num--text {
    font-size: 18px;
    letter-spacing: -0.01em;
  }

  .eps__tile--next .eps__num {
    color: var(--kz-accent);
  }

  .eps__name {
    max-width: 100%;
    overflow: hidden;
    color: var(--kz-text-3);
    font-size: 12px;
    font-weight: 500;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .eps__check,
  .eps__play {
    position: absolute;
    top: 10px;
    right: 10px;
    display: grid;
    place-items: center;
    width: 22px;
    height: 22px;
    border-radius: 50%;
  }

  .eps__check {
    background: rgb(255 255 255 / 10%);
    color: var(--kz-text-2);
  }

  .eps__play {
    background: var(--kz-accent);
    color: #111;
  }

  .eps__bar {
    position: absolute;
    right: 0;
    bottom: 0;
    left: 0;
    height: 3px;
    background: rgb(255 255 255 / 10%);
  }

  .eps__bar i {
    display: block;
    height: 100%;
    background: var(--kz-accent);
  }

  .eps__note {
    display: flex;
    align-items: center;
    gap: 14px;
    margin: 4px 0 0;
    color: var(--kz-text-2);
    font-size: 14px;
  }

  @media (prefers-reduced-motion: reduce) {
    .eps__tile:active {
      transform: none;
    }
  }
</style>
