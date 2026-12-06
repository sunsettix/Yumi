<script lang="ts">
  import PosterImage from '../PosterImage.svelte';
  import { iconPlay } from '../icons';

  interface Props {
    /** Кадр 16:9 (скриншот серии, обложка коллекции) */
    image: string;
    title: string;
    /** Подпись поверх кадра («Серия 7 · осталось 15 мин») */
    label?: string;
    /** 0..1 */
    progress?: number | null;
    /** Первый в ряду: обводка и кнопка «▶» */
    emphasis?: boolean;
    /** Ширина в px, высота по 16:9 */
    width?: number;
    /** Значок по центру при наведении (SVG); по умолчанию «▶», null — без значка */
    icon?: string | null;
    /** Подпись для экранного диктора, если без заголовка */
    ariaLabel?: string;
    /** Картинка не с CDN Anixart (YouTube, VK): обычный <img> без зеркал и ретраев */
    plain?: boolean;
    onclick?: (e: MouseEvent) => void;
  }

  let {
    image,
    title,
    label,
    progress = null,
    emphasis = false,
    width = 286,
    icon,
    ariaLabel,
    plain = false,
    onclick,
  }: Props = $props();

  let broken = $state(false);
  $effect(() => {
    void image;
    broken = false;
  });

  const glyph = $derived(icon === undefined ? iconPlay(20) : icon);
</script>

<button
  type="button"
  class="kz-frame"
  class:kz-frame--emphasis={emphasis}
  style="--kz-frame-w: {width}px"
  aria-label={ariaLabel ?? (label ? `${title}. ${label}` : title)}
  {onclick}
>
  <span class="kz-frame__media">
    {#if plain}
      {#if image && !broken}
        <img
          class="kz-frame__img"
          src={image}
          alt=""
          loading="lazy"
          decoding="async"
          referrerpolicy="no-referrer"
          onerror={() => (broken = true)}
        />
      {/if}
    {:else}
      <PosterImage src={image} alt="" class="kz-frame__img" />
    {/if}
    <span class="kz-frame__shade" aria-hidden="true"></span>
    {#if glyph}<span class="kz-frame__play" class:kz-frame__play--icon={icon !== undefined} aria-hidden="true">{@html glyph}</span>{/if}
    {#if label}<span class="kz-frame__label" aria-hidden="true">{label}</span>{/if}
    {#if progress != null}
      <span class="kz-frame__progress" aria-hidden="true"><i style="width: {Math.round(progress * 100)}%"></i></span>
    {/if}
  </span>
  {#if title}<span class="kz-frame__title">{title}</span>{/if}
</button>

<style>
  .kz-frame {
    display: flex;
    flex: none;
    flex-direction: column;
    gap: 10px;
    width: var(--kz-frame-w);
    padding: 0;
    border: 0;
    background: none;
    color: var(--kz-text);
    text-align: left;
    cursor: pointer;
  }

  .kz-frame__media {
    position: relative;
    display: block;
    overflow: hidden;
    aspect-ratio: 16 / 9;
    border-radius: var(--kz-radius);
    background: var(--kz-surface-1);
  }

  .kz-frame--emphasis .kz-frame__media {
    outline: 2px solid rgb(244 241 234 / 0.9);
    outline-offset: 3px;
  }

  .kz-frame :global(.kz-frame__img) {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
    transition: transform 420ms var(--kz-ease);
  }

  .kz-frame__shade {
    position: absolute;
    inset: 0;
    background: linear-gradient(0deg, rgb(0 0 0 / 0.75) 0%, transparent 55%);
  }

  .kz-frame__play {
    position: absolute;
    top: 50%;
    left: 50%;
    display: grid;
    place-items: center;
    width: 52px;
    height: 52px;
    margin: -26px 0 0 -26px;
    border-radius: 50%;
    background: rgb(244 241 234 / 0.95);
    color: #0a0a0c;
    opacity: 0;
    transform: scale(0.9);
    transition:
      opacity var(--kz-dur) var(--kz-ease),
      transform var(--kz-dur) var(--kz-ease);
  }

  .kz-frame__play :global(svg) {
    margin-left: 3px;
  }

  .kz-frame__play--icon :global(svg) {
    margin-left: 0;
  }

  .kz-frame--emphasis .kz-frame__play,
  .kz-frame:hover .kz-frame__play,
  .kz-frame:focus-visible .kz-frame__play {
    opacity: 1;
    transform: none;
  }

  .kz-frame:hover :global(.kz-frame__img),
  .kz-frame:focus-visible :global(.kz-frame__img) {
    transform: scale(1.03);
  }

  .kz-frame:focus-visible {
    outline: none;
  }

  .kz-frame:focus-visible .kz-frame__media {
    outline: 2px solid var(--kz-accent);
    outline-offset: 3px;
  }

  .kz-frame__label {
    position: absolute;
    bottom: 16px;
    left: 14px;
    right: 14px;
    overflow: hidden;
    font-size: 12px;
    font-weight: 600;
    color: rgb(255 255 255 / 0.85);
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  .kz-frame__progress {
    position: absolute;
    right: 14px;
    bottom: 8px;
    left: 14px;
    height: 3px;
    overflow: hidden;
    border-radius: 3px;
    background: rgb(255 255 255 / 0.2);
  }

  .kz-frame__progress i {
    display: block;
    height: 100%;
    border-radius: 3px;
    background: var(--kz-accent);
  }

  .kz-frame__title {
    overflow: hidden;
    font-size: 14px;
    font-weight: 600;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  @media (prefers-reduced-motion: reduce) {
    .kz-frame :global(.kz-frame__img),
    .kz-frame__play {
      transition: none;
    }

    .kz-frame:hover :global(.kz-frame__img),
    .kz-frame:focus-visible :global(.kz-frame__img) {
      transform: none;
    }
  }
</style>
