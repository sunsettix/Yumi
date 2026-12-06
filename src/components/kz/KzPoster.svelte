<script lang="ts">
  import PosterImage from '../PosterImage.svelte';
  import { openRelease } from '../../services/release-transition';
  import { releaseCardTitle } from '../../utils/release-card';
  import { ratingLabel } from '../../lib/kinozal/format';
  import { iconStar } from '../icons';
  import type { ReleaseCardData } from '../../types/release';

  interface Props {
    item: ReleaseCardData;
    /** Ширина в px, высота по 2:3 */
    width?: number;
    /** 0..1 — полоса прогресса снизу */
    progress?: number | null;
    onclick?: () => void;
  }

  let { item, width = 150, progress = null, onclick }: Props = $props();

  const title = $derived(releaseCardTitle(item));
  const rating = $derived(ratingLabel(item.rating));
  const episodes = $derived.by(() => {
    const released = item.episodesReleased;
    if (typeof released !== 'number' || released <= 0) return null;
    return item.episodesTotal ? `${released} из ${item.episodesTotal} эп` : `${released} эп`;
  });
  const meta = $derived([item.year, episodes].filter(Boolean).join(' · '));

  let mediaEl = $state<HTMLElement | null>(null);

  /** Свой обработчик — как есть; иначе тайтл открывается с перелётом постера */
  function open() {
    if (onclick) onclick();
    else if (item.id) openRelease({ id: item.id, title, poster: item.poster ?? '' }, mediaEl);
  }
</script>

<button type="button" class="kz-poster" style="--kz-poster-w: {width}px" onclick={open} aria-label={title}>
  <span class="kz-poster__media" bind:this={mediaEl}>
    <PosterImage src={item.poster} alt="" class="kz-poster__img" thumb="cardVertical" />
    <span class="kz-poster__shade" aria-hidden="true"></span>
    <span class="kz-poster__reveal" aria-hidden="true">
      {#if rating}<span class="kz-poster__rating">{@html iconStar(12)}{rating}</span>{/if}
      {#if meta}<span class="kz-poster__meta">{meta}</span>{/if}
    </span>
    {#if progress != null && progress > 0}
      <span class="kz-poster__progress" aria-hidden="true"><i style="width: {Math.round(progress * 100)}%"></i></span>
    {/if}
  </span>
  <span class="kz-poster__title">{title}</span>
</button>

<style>
  .kz-poster {
    display: flex;
    flex: none;
    flex-direction: column;
    gap: 10px;
    width: var(--kz-poster-w);
    padding: 0;
    border: 0;
    background: none;
    color: var(--kz-text);
    text-align: left;
    cursor: pointer;
  }

  .kz-poster__media {
    position: relative;
    display: block;
    overflow: hidden;
    aspect-ratio: 2 / 3;
    border-radius: var(--kz-radius-sm);
    background: var(--kz-surface-1);
  }

  .kz-poster :global(.kz-poster__img) {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
    transition: transform 420ms var(--kz-ease);
  }

  .kz-poster__shade {
    position: absolute;
    inset: 0;
    background: linear-gradient(0deg, rgb(0 0 0 / 0.82) 0%, rgb(0 0 0 / 0.2) 42%, transparent 62%);
    opacity: 0;
    transition: opacity var(--kz-dur) var(--kz-ease);
  }

  .kz-poster__reveal {
    position: absolute;
    right: 10px;
    bottom: 10px;
    left: 10px;
    display: flex;
    flex-direction: column;
    gap: 3px;
    opacity: 0;
    transform: translateY(6px);
    transition:
      opacity var(--kz-dur) var(--kz-ease),
      transform var(--kz-dur) var(--kz-ease);
  }

  .kz-poster__rating {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 13px;
    font-weight: 700;
    color: #fff;
  }

  .kz-poster__rating :global(svg) {
    color: var(--kz-accent);
  }

  .kz-poster__meta {
    font-size: 11.5px;
    font-weight: 500;
    color: rgb(255 255 255 / 0.72);
  }

  .kz-poster:hover :global(.kz-poster__img),
  .kz-poster:focus-visible :global(.kz-poster__img) {
    transform: scale(1.04);
  }

  .kz-poster:hover .kz-poster__shade,
  .kz-poster:focus-visible .kz-poster__shade,
  .kz-poster:hover .kz-poster__reveal,
  .kz-poster:focus-visible .kz-poster__reveal {
    opacity: 1;
    transform: none;
  }

  .kz-poster:focus-visible {
    outline: none;
  }

  .kz-poster:focus-visible .kz-poster__media {
    outline: 2px solid var(--kz-accent);
    outline-offset: 3px;
  }

  .kz-poster__progress {
    position: absolute;
    right: 8px;
    bottom: 6px;
    left: 8px;
    height: 3px;
    overflow: hidden;
    border-radius: 3px;
    background: rgb(255 255 255 / 0.22);
  }

  .kz-poster__progress i {
    display: block;
    height: 100%;
    border-radius: 3px;
    background: var(--kz-accent);
  }

  .kz-poster__title {
    display: -webkit-box;
    overflow: hidden;
    font-size: 13.5px;
    font-weight: 600;
    line-height: 1.3;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
  }

  @media (prefers-reduced-motion: reduce) {
    .kz-poster :global(.kz-poster__img),
    .kz-poster__shade,
    .kz-poster__reveal {
      transition: none;
    }

    .kz-poster:hover :global(.kz-poster__img),
    .kz-poster:focus-visible :global(.kz-poster__img) {
      transform: none;
    }
  }
</style>
