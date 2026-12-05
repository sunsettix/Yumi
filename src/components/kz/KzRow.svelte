<script lang="ts">
  import type { Snippet } from 'svelte';
  import { navigate } from '../../stores/navigation';
  import { iconChevronLeft, iconChevronRight } from '../icons';

  interface Props {
    title: string;
    subtitle?: string;
    /** Ссылка «Все» на полный список */
    href?: string;
    children: Snippet;
  }

  let { title, subtitle, href, children }: Props = $props();

  let track = $state<HTMLDivElement | null>(null);
  let canPrev = $state(false);
  let canNext = $state(false);

  function updateEdges() {
    if (!track) return;
    canPrev = track.scrollLeft > 4;
    canNext = track.scrollLeft + track.clientWidth < track.scrollWidth - 4;
  }

  function page(dir: 1 | -1) {
    if (!track) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    track.scrollBy({ left: dir * track.clientWidth * 0.8, behavior: reduced ? 'auto' : 'smooth' });
  }

  $effect(() => {
    if (!track) return;
    updateEdges();
    const ro = new ResizeObserver(updateEdges);
    ro.observe(track);
    for (const child of track.children) ro.observe(child);
    return () => ro.disconnect();
  });
</script>

<section class="kz-row" aria-label={title}>
  <header class="kz-row__head">
    <h2 class="kz-row__title">{title}</h2>
    {#if subtitle}<span class="kz-row__sub">{subtitle}</span>{/if}
    {#if href}
      <a
        class="kz-row__all"
        {href}
        onclick={(e) => {
          e.preventDefault();
          navigate(href);
        }}
      >
        Все<span aria-hidden="true">{@html iconChevronRight(14)}</span>
      </a>
    {/if}
  </header>

  <div class="kz-row__viewport">
    <button
      type="button"
      class="kz-row__nav kz-row__nav--prev"
      class:kz-row__nav--hidden={!canPrev}
      tabindex="-1"
      aria-hidden="true"
      onclick={() => page(-1)}
    >{@html iconChevronLeft(22)}</button>
    <div class="kz-row__track" bind:this={track} onscroll={updateEdges}>
      {@render children()}
    </div>
    <button
      type="button"
      class="kz-row__nav kz-row__nav--next"
      class:kz-row__nav--hidden={!canNext}
      tabindex="-1"
      aria-hidden="true"
      onclick={() => page(1)}
    >{@html iconChevronRight(22)}</button>
  </div>
</section>

<style>
  .kz-row {
    position: relative;
  }

  .kz-row__head {
    display: flex;
    align-items: baseline;
    gap: 14px;
    margin-bottom: 16px;
    padding: 0 var(--kz-gutter);
  }

  .kz-row__title {
    margin: 0;
    font-size: 20px;
    font-weight: 700;
    letter-spacing: -0.02em;
    color: var(--kz-text);
  }

  .kz-row__sub {
    font-size: 13px;
    color: var(--kz-text-3);
  }

  .kz-row__all {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    margin-left: auto;
    font-size: 13px;
    font-weight: 600;
    color: var(--kz-text-2);
    text-decoration: none;
    transition: color var(--kz-dur-fast) var(--kz-ease);
  }

  .kz-row__all:hover,
  .kz-row__all:focus-visible {
    color: var(--kz-text);
  }

  .kz-row__all:focus-visible {
    outline: 2px solid var(--kz-accent);
    outline-offset: 3px;
    border-radius: 6px;
  }

  .kz-row__viewport {
    position: relative;
  }

  .kz-row__track {
    display: flex;
    gap: 16px;
    overflow-x: auto;
    padding: 6px var(--kz-gutter) 10px;
    scroll-padding: 0 var(--kz-gutter);
    scrollbar-width: none;
  }

  .kz-row__track::-webkit-scrollbar {
    display: none;
  }

  .kz-row__nav {
    position: absolute;
    top: 6px;
    bottom: 40px;
    z-index: 2;
    display: grid;
    place-items: center;
    width: 48px;
    padding: 0;
    border: 0;
    color: #fff;
    cursor: pointer;
    opacity: 0;
    transition: opacity var(--kz-dur) var(--kz-ease);
  }

  .kz-row__nav--prev {
    left: 0;
    background: linear-gradient(90deg, rgb(6 6 8 / 0.85), transparent);
  }

  .kz-row__nav--next {
    right: 0;
    background: linear-gradient(270deg, rgb(6 6 8 / 0.85), transparent);
  }

  .kz-row__viewport:hover .kz-row__nav {
    opacity: 1;
  }

  .kz-row__viewport:hover .kz-row__nav--hidden,
  .kz-row__nav--hidden {
    opacity: 0;
    pointer-events: none;
  }

  @media (prefers-reduced-motion: reduce) {
    .kz-row__nav,
    .kz-row__all {
      transition: none;
    }
  }
</style>
