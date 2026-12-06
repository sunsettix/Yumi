<script lang="ts">
  import type { Snippet } from 'svelte';
  import KzButton from '../../../components/kz/KzButton.svelte';
  import KzMenu, { type KzMenuItem } from '../../../components/kz/KzMenu.svelte';
  import KzSkeleton from '../../../components/kz/KzSkeleton.svelte';
  import TitleInfoTrigger from '../../../components/TitleInfoTrigger.svelte';
  import AnimatedMediaOverlay from '../../../components/AnimatedMediaOverlay.svelte';
  import {
    iconBellPlus,
    iconBellRing,
    iconHeart,
    iconInfo,
    iconMessageCircle,
    iconMic,
    iconPlay,
    iconPlus,
    iconStar,
    iconTriangleAlert,
  } from '../../../components/icons';
  import { openImageLightbox } from '../../../utils/image-lightbox';
  import { requestOpenExternal } from '../../../utils/external-link';
  import { toPosterDisplayUrl } from '../../../utils/posterUrl';
  import type { HeroMeta } from '../../../lib/kinozal/hero';
  import type { ReleaseDubber } from '../../../services/release-episodes';
  import { LIST_STATUSES, type ListStatusId } from '../_types';
  import { formatVoteCount } from '../_utils';

  interface Props {
    title: string;
    titleOriginal: string;
    titleAlt: string;
    releaseId: number;
    posterUrl: string;
    posterAnimation?: string;
    backdrop: { src: string; kind: 'shot' | 'poster' } | null;
    kicker: string | null;
    meta: HeroMeta | null;
    descHtml: string;
    descClean: string;
    noteHtml: string;
    isViewBlocked: boolean;
    cta: { label: string; disabled: boolean };
    onWatch: () => void;
    dubbers: ReleaseDubber[];
    dubberId: number | null;
    onPickDubber: (id: number) => void;
    status: ListStatusId | null;
    onSetStatus: (s: ListStatusId | null) => void;
    isFavorite: boolean;
    favoritesCount: number;
    onToggleFavorite: () => void;
    showNotify: boolean;
    notifyEnabled: boolean;
    onOpenNotify: () => void;
    /** Гость: закладки просят войти до открытия меню */
    requireAuth?: () => boolean;
    airDate?: Snippet;
    /** Данных ещё нет: постер и название, вместо остального скелетоны */
    pending?: boolean;
    /** Уже загруженная миниатюра с карточки — видна, пока грузится крупный постер */
    posterPlaceholder?: string;
  }

  let {
    title,
    titleOriginal,
    titleAlt,
    releaseId,
    posterUrl,
    posterAnimation,
    backdrop,
    kicker,
    meta,
    descHtml,
    descClean,
    noteHtml,
    isViewBlocked,
    cta,
    onWatch,
    dubbers,
    dubberId,
    onPickDubber,
    status,
    onSetStatus,
    isFavorite,
    favoritesCount,
    onToggleFavorite,
    showNotify,
    notifyEnabled,
    onOpenNotify,
    requireAuth,
    airDate,
    pending = false,
    posterPlaceholder,
  }: Props = $props();

  /** Цвета статусов — как у пилюли статуса в старой шапке */
  const STATUS_COLORS: Record<ListStatusId, string> = {
    watching: '#6fa873',
    planned: '#a76fac',
    completed: '#6974ac',
    on_hold: '#d29742',
    dropped: '#c24e4d',
  };

  const displayPoster = $derived(toPosterDisplayUrl(posterUrl, 'releaseHero') || posterUrl);
  const statusLabel = $derived(LIST_STATUSES.find((s) => s.id === status)?.label ?? null);
  const dubber = $derived(dubbers.find((d) => d.id === dubberId) ?? null);
  const favLabel = $derived(favoritesCount > 0 ? formatVoteCount(favoritesCount).replace(/\s/g, ' ') : undefined);
  const showOriginal = $derived(!!titleOriginal && titleOriginal !== title);
  /** Описание длиннее трёх строк — нужна кнопка «Подробнее» */
  const descLong = $derived(descClean.length > 220);

  let descOpen = $state(false);
  let dubMenuOpen = $state(false);
  let dubBtn = $state<HTMLButtonElement | null>(null);
  let statusMenuOpen = $state(false);
  let statusBtn = $state<HTMLButtonElement | null>(null);

  $effect(() => {
    void releaseId;
    descOpen = false;
  });

  function dot(color: string): string {
    return `<span style="display:block;width:10px;height:10px;border-radius:50%;background:${color};box-shadow:0 0 0 3px ${color}33"></span>`;
  }

  const dubItems = $derived<KzMenuItem[]>(
    dubbers.map((d) => ({
      id: String(d.id),
      label: d.isSub ? `${d.name} · субтитры` : d.name,
      checked: d.id === dubberId,
      onSelect: () => onPickDubber(d.id),
    })),
  );

  const statusItems = $derived<KzMenuItem[]>([
    ...LIST_STATUSES.map((s) => ({
      id: s.id,
      label: s.label,
      icon: dot(STATUS_COLORS[s.id]),
      checked: s.id === status,
      onSelect: () => onSetStatus(s.id),
    })),
    ...(status ? [{ id: 'none', label: 'Убрать из списка', danger: true, onSelect: () => onSetStatus(null) }] : []),
  ]);

  function toggleStatusMenu() {
    if (requireAuth && !requireAuth()) return;
    statusMenuOpen = !statusMenuOpen;
  }

  function openPoster(origin: HTMLElement) {
    if (displayPoster) openImageLightbox(displayPoster, origin);
  }

  function scrollToComments() {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.getElementById('comments')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  }

  /**
   * Ссылки в описании и примечании (сырой HTML из API) уходят в `requestOpenExternal`:
   * доверенные — окно подтверждения, остальные — тост. Иначе клик переходил бы фреймом.
   */
  function onRichTextClick(e: MouseEvent) {
    const a = e.target instanceof Element ? e.target.closest('a') : null;
    if (!a) return;
    e.preventDefault();
    e.stopPropagation();
    const href = a.getAttribute('href');
    if (href) requestOpenExternal(href);
  }

  function onRichTextKey(e: KeyboardEvent) {
    if (e.key !== 'Enter') return;
    const a = e.target instanceof Element ? e.target.closest('a') : null;
    if (!a) return;
    e.preventDefault();
    const href = a.getAttribute('href');
    if (href) requestOpenExternal(href);
  }
</script>

<section class="rh" class:rh--pending={pending} aria-label={title}>
  <div class="rh__bg" aria-hidden="true">
    {#if backdrop}
      <img
        class="rh__media"
        class:rh__media--poster={backdrop.kind === 'poster'}
        src={backdrop.src}
        alt=""
        decoding="async"
      />
    {/if}
  </div>

  <div class="rh__inner">
    {#if displayPoster}
      <button
        type="button"
        class="rh__poster"
        data-kz-release-poster
        style:background-image={posterPlaceholder ? `url("${posterPlaceholder}")` : undefined}
        aria-label="Открыть постер"
        onclick={(e) => openPoster(e.currentTarget)}
      >
        <img src={displayPoster} alt="" />
        {#if !pending}<AnimatedMediaOverlay src={posterAnimation} />{/if}
      </button>
    {/if}

    <div class="rh__copy">
      {#if kicker}
        <div class="rh__kicker"><span class="rh__dot" aria-hidden="true"></span>{kicker}</div>
      {:else if pending}
        <div class="rh__kicker"><KzSkeleton width={120} height={12} radius={6} /></div>
      {/if}

      {#if title}
        <h1 class="rh__title" class:rh__title--long={title.length > 40} title={title}>{title}</h1>
      {:else}
        <KzSkeleton width="min(560px, 80%)" height={68} radius={14} />
      {/if}
      {#if showOriginal}<p class="rh__original">{titleOriginal}</p>{/if}

      {#if pending}
        <div class="rh__skel">
          <KzSkeleton width={320} height={16} radius={8} />
          <KzSkeleton width="min(560px, 100%)" height={60} radius={10} />
          <div class="rh__actions">
            <KzSkeleton width={220} height={54} radius={16} />
            <KzSkeleton width={160} height={54} radius={16} />
            <KzSkeleton width={54} height={54} radius={16} />
          </div>
        </div>
      {:else}
        {#if meta}
          <div class="rh__meta">
            {#if meta.rating}<span class="rh__rate">{@html iconStar(16)}{meta.rating}</span>{/if}
            {#each [meta.year, meta.episodes, meta.genres].filter(Boolean) as part, i (i)}
              {#if i > 0 || meta.rating}<span class="rh__sep" aria-hidden="true"></span>{/if}
              <span>{part}</span>
            {/each}
            {#if meta.age}<span class="rh__age">{meta.age}</span>{/if}
          </div>
        {/if}

        {#if descClean}
          <!-- svelte-ignore a11y_no_static_element_interactions -->
          <div
            class="rh__desc"
            class:rh__desc--open={descOpen || !descLong}
            onclick={onRichTextClick}
            onkeydown={onRichTextKey}
          >
            {@html descHtml}
          </div>
          {#if descLong}
            <button type="button" class="rh__more" onclick={() => (descOpen = !descOpen)}>
              {descOpen ? 'Свернуть' : 'Подробнее'}
            </button>
          {/if}
        {/if}

        {#if isViewBlocked}
          <div class="rh__note rh__note--warn" role="note">
            <span class="rh__note-icon" aria-hidden="true">{@html iconTriangleAlert(16)}</span>
            <span><strong>Недоступно в РФ.</strong> Тайтл заблокирован для просмотра в России — видео может не открыться.</span>
          </div>
        {:else if noteHtml}
          <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
          <div class="rh__note" role="note" onclick={onRichTextClick} onkeydown={onRichTextKey}>
            <span class="rh__note-icon" aria-hidden="true">{@html iconInfo(16)}</span>
            <span class="rh__note-body">{@html noteHtml}</span>
          </div>
        {/if}

        <div class="rh__actions">
          <KzButton
            variant="primary"
            icon={cta.disabled ? undefined : iconPlay(18)}
            label={cta.label}
            disabled={cta.disabled}
            onclick={onWatch}
          />
          {#if dubber}
            <span class="rh__dub" title={dubber.name}>
              <KzButton
                variant="glass"
                icon={iconMic(18)}
                label={dubber.name}
                ariaLabel={dubbers.length > 1 ? `Озвучка: ${dubber.name}. Выбрать другую` : `Озвучка: ${dubber.name}`}
                bind:el={dubBtn}
                onclick={() => {
                  if (dubbers.length > 1) dubMenuOpen = !dubMenuOpen;
                }}
              />
            </span>
            {#if dubbers.length > 1}
              <KzMenu bind:open={dubMenuOpen} anchor={dubBtn} items={dubItems} align="start" label="Озвучка" />
            {/if}
          {/if}
          <KzButton
            variant="glass"
            icon={status ? dot(STATUS_COLORS[status]) : iconPlus(18)}
            label={statusLabel ?? 'В закладки'}
            ariaLabel={statusLabel ? `В списке: ${statusLabel}. Изменить` : 'Добавить в закладки'}
            bind:el={statusBtn}
            onclick={toggleStatusMenu}
          />
          <KzMenu bind:open={statusMenuOpen} anchor={statusBtn} items={statusItems} align="start" label="Список" />
          <span class="rh__fav" class:rh__fav--on={isFavorite}>
            <KzButton
              variant={favLabel ? 'glass' : 'round'}
              icon={iconHeart(18, isFavorite)}
              label={favLabel}
              ariaLabel={isFavorite ? 'Убрать из избранного' : 'Добавить в избранное'}
              onclick={onToggleFavorite}
            />
          </span>
          {#if showNotify}
            <span class="rh__bell" class:rh__bell--on={notifyEnabled}>
              <KzButton
                variant="round"
                icon={notifyEnabled ? iconBellRing(18, true) : iconBellPlus(18)}
                ariaLabel={notifyEnabled ? 'Уведомления о сериях включены' : 'Настроить уведомления о сериях'}
                onclick={onOpenNotify}
              />
            </span>
          {/if}
          <KzButton variant="round" icon={iconMessageCircle(18)} ariaLabel="Комментарии" onclick={scrollToComments} />
          <TitleInfoTrigger titleRu={title} titleEn={titleOriginal} {titleAlt} {releaseId} />
        </div>

        {#if airDate}<div class="rh__air">{@render airDate()}</div>{/if}
      {/if}
    </div>
  </div>
</section>

<style>
  .rh {
    position: relative;
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    min-height: clamp(600px, 84vh, 880px);
    padding: calc(var(--kz-topbar-h) + 40px) var(--kz-gutter) 48px;
    overflow: hidden;
    isolation: isolate;
    background: var(--kz-bg);
    color: var(--kz-text);
    font-family: var(--kz-font);
  }

  /* На 2 px ниже края героя: иначе по шву с разделом ниже видна светлая линия */
  .rh__bg {
    position: absolute;
    inset: 0 0 -2px;
    z-index: -1;
    overflow: hidden;
  }

  .rh__bg::after {
    position: absolute;
    inset: 0;
    background:
      linear-gradient(90deg, var(--kz-bg) 0%, rgb(6 6 8 / 92%) 24%, rgb(6 6 8 / 50%) 52%, rgb(6 6 8 / 10%) 78%),
      linear-gradient(0deg, var(--kz-bg) 2%, rgb(6 6 8 / 65%) 26%, rgb(6 6 8 / 0%) 55%),
      linear-gradient(180deg, rgb(6 6 8 / 75%) 0%, rgb(6 6 8 / 0%) 20%);
    content: '';
  }

  /* Слой с фильтром рисуется на GPU и может выйти на пиксель за рамку — нижний край
     поднят в сплошную часть нижнего градиента */
  .rh__media {
    position: absolute;
    inset: 0;
    width: 100%;
    height: calc(100% - 6px);
    object-fit: cover;
    object-position: 70% 25%;
    animation: rh-fade 600ms var(--kz-ease) both;
  }

  .rh__media--poster {
    object-position: center 30%;
    filter: blur(28px) saturate(1.2);
    transform: scale(1.15);
  }

  @keyframes rh-fade {
    from {
      opacity: 0;
    }
  }

  .rh__inner {
    display: flex;
    align-items: flex-end;
    gap: clamp(28px, 3vw, 48px);
  }

  .rh__poster {
    position: relative;
    flex: none;
    width: clamp(180px, 14vw, 240px);
    aspect-ratio: 2 / 3;
    padding: 0;
    overflow: hidden;
    border: 1px solid rgb(255 255 255 / 10%);
    border-radius: 16px;
    background: var(--kz-surface-2) center / cover no-repeat;
    box-shadow: 0 30px 80px rgb(0 0 0 / 55%);
    cursor: zoom-in;
  }

  .rh__poster img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .rh__poster:focus-visible {
    outline: 2px solid var(--kz-accent);
    outline-offset: 3px;
  }

  .rh__copy {
    flex: 1;
    min-width: 0;
    max-width: 820px;
    animation: rh-copy 500ms var(--kz-ease) both;
  }

  @keyframes rh-copy {
    from {
      opacity: 0;
      transform: translateY(10px);
    }
  }

  .rh__kicker {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 18px;
    color: var(--kz-accent);
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.22em;
    text-transform: uppercase;
  }

  .rh__dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--kz-accent);
    box-shadow: 0 0 0 4px rgb(var(--kz-accent-rgb) / 20%);
  }

  .rh__title {
    display: -webkit-box;
    max-width: 20ch;
    margin: 0;
    overflow: hidden;
    font-size: clamp(40px, 4.6vw, 72px);
    font-weight: 800;
    line-height: 0.98;
    letter-spacing: -0.045em;
    text-wrap: balance;
    overflow-wrap: anywhere;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
  }

  .rh__title--long {
    max-width: 24ch;
    font-size: clamp(34px, 3.6vw, 58px);
    line-height: 1.02;
  }

  .rh__original {
    max-width: 640px;
    margin: 12px 0 0;
    overflow: hidden;
    color: var(--kz-text-2);
    font-size: 16px;
    font-weight: 500;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .rh__meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 14px;
    margin-top: 18px;
    color: rgb(244 241 234 / 78%);
    font-size: 14.5px;
  }

  .rh__rate {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: #fff;
    font-weight: 700;
  }

  .rh__rate :global(svg) {
    color: var(--kz-accent);
  }

  .rh__sep {
    width: 3px;
    height: 3px;
    border-radius: 50%;
    background: rgb(244 241 234 / 35%);
  }

  .rh__age {
    padding: 1px 6px;
    border: 1px solid rgb(244 241 234 / 35%);
    border-radius: 6px;
    font-size: 12px;
    font-weight: 600;
  }

  .rh__desc {
    display: -webkit-box;
    max-width: 640px;
    margin-top: 16px;
    overflow: hidden;
    color: var(--kz-text-2);
    font-size: 15.5px;
    line-height: 1.6;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
    line-clamp: 3;
  }

  .rh__desc--open {
    display: block;
  }

  .rh__desc :global(p) {
    margin: 0 0 0.6em;
  }

  .rh__desc :global(a),
  .rh__note :global(a) {
    color: var(--kz-accent);
    text-decoration: underline;
    text-underline-offset: 2px;
  }

  .rh__more {
    margin-top: 6px;
    padding: 0;
    border: 0;
    background: none;
    color: var(--kz-text);
    font: 600 13.5px var(--kz-font);
    cursor: pointer;
  }

  .rh__more:hover {
    color: var(--kz-accent);
  }

  .rh__note {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    max-width: 640px;
    margin-top: 16px;
    padding: 10px 14px;
    border: 1px solid var(--kz-border);
    border-radius: 12px;
    background: rgb(255 255 255 / 5%);
    color: var(--kz-text-2);
    font-size: 13.5px;
    line-height: 1.5;
    backdrop-filter: blur(var(--kz-blur));
  }

  .rh__note--warn {
    border-color: rgb(255 107 91 / 30%);
    background: rgb(255 107 91 / 8%);
  }

  .rh__note strong {
    color: var(--kz-text);
  }

  .rh__note-icon {
    display: inline-flex;
    flex: none;
    margin-top: 2px;
    color: var(--kz-text-3);
  }

  .rh__note--warn .rh__note-icon {
    color: #ff6b5b;
  }

  .rh__note-body :global(p) {
    margin: 0;
  }

  .rh__actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px;
    margin-top: 26px;
  }

  .rh__dub :global(.kz-btn__label) {
    max-width: 200px;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .rh__fav--on :global(.kz-btn__icon) {
    color: var(--kz-accent);
  }

  .rh__bell--on :global(.kz-btn__icon) {
    color: var(--kz-accent);
  }

  .rh__air {
    margin-top: 16px;
    color: var(--kz-text-2);
    font-size: 13.5px;
  }

  .rh__skel {
    display: flex;
    flex-direction: column;
    gap: 16px;
    margin-top: 18px;
  }

  .rh__skel .rh__actions {
    margin-top: 10px;
  }

  @media (max-width: 1100px) {
    .rh__poster {
      display: none;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .rh__media,
    .rh__copy {
      animation-name: rh-fade;
    }
  }
</style>
