<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import { navigate } from '../../../stores/navigation';
  import { ACCENTS } from '../../../lib/kinozal/accent';
  import { accentId, setAccent } from '../../../stores/accent';
  import {
    getCardLayout,
    setCardLayout,
    getDefaultBookmarksTab,
    setDefaultBookmarksTab,
    type BookmarksTabId,
    type CardLayout,
  } from '../../../prefs';
  import UiV2Select, { type UiV2SelectOption } from '../../../components/uikit-v2/UiV2Select.svelte';

  import UiV2ZoomScaleSlider from '../../../components/uikit-v2/UiV2ZoomScaleSlider.svelte';
  import { DEFAULT_ZOOM, normalizeZoom, type ZoomLevel } from '../../../utils/zoom';
  import { isMac } from '../../../utils/platform';

  const modKey = isMac ? '⌘' : 'Ctrl';

  let cardLayout = $state<CardLayout>(getCardLayout());
  let bookmarksTab = $state<BookmarksTabId>(getDefaultBookmarksTab());

  /** Тот же список, что в настройках телефона. */
  const BOOKMARKS_OPTIONS: UiV2SelectOption[] = [
    { value: 'watching', label: 'Смотрю' },
    { value: 'planned', label: 'В планах' },
    { value: 'completed', label: 'Просмотрено' },
    { value: 'on_hold', label: 'Отложено' },
    { value: 'dropped', label: 'Брошено' },
    { value: 'collections', label: 'Коллекции' },
    { value: 'history', label: 'История' },
    { value: 'votes', label: 'Оценки' },
    { value: 'favorites', label: 'Избранное' },
  ];
  let uiZoom = $state<ZoomLevel>(DEFAULT_ZOOM);
  let zoomLoaded = $state(false);

  function selectLayout(layout: CardLayout) {
    setCardLayout(layout);
    cardLayout = layout;
    const p = typeof window !== 'undefined' ? window.location.pathname + window.location.search : '';
    if (p === '/' || p.startsWith('/catalog') || p.startsWith('/bookmarks')) {
      navigate(p);
    }
  }

  function saveZoom(next: ZoomLevel) {
    uiZoom = next;
    window.electron?.saveSettings?.({ uiZoom: next });
    window.dispatchEvent(new CustomEvent('anix:uiZoomChanged', { detail: { uiZoom: next } }));
  }

  function onUiZoomChanged(e: Event) {
    const next = (e as CustomEvent<{ uiZoom?: number }>).detail?.uiZoom;
    if (typeof next === 'number') uiZoom = normalizeZoom(next);
  }

  onMount(() => {
    void window.electron?.getSettings?.().then((settings) => {
      uiZoom = normalizeZoom(settings?.uiZoom ?? DEFAULT_ZOOM);
      zoomLoaded = true;
    });
    window.addEventListener('anix:uiZoomChanged', onUiZoomChanged);
  });

  onDestroy(() => {
    window.removeEventListener('anix:uiZoomChanged', onUiZoomChanged);
  });
</script>

<div class="uiv2-settings uiv2-settings--appearance">
  <!-- Акцент — единственный цвет, который меняется; фон всегда тёмный -->
  <section class="uiv2-settings__block">
    <h3 class="uiv2-settings__title">Акцент</h3>
    <div class="kz-accents" role="radiogroup" aria-label="Цвет акцента">
      {#each ACCENTS as accent (accent.id)}
        <button
          type="button"
          class="kz-accents__item"
          class:kz-accents__item--on={$accentId === accent.id}
          role="radio"
          aria-checked={$accentId === accent.id}
          onclick={() => setAccent(accent.id)}
        >
          <span class="kz-accents__swatch" style="--swatch: {accent.hex}"></span>
          <span class="kz-accents__name">{accent.name}</span>
        </button>
      {/each}
    </div>
  </section>

  <section class="uiv2-settings__block">
    <UiV2Select
      appearance="row"
      label="Списки релизов"
      options={[{ value: 'wide', label: 'Списком' }, { value: 'mini', label: 'Карточками' }]}
      value={cardLayout}
      onChange={(value) => selectLayout(value as CardLayout)}
    />
  </section>

  <section class="uiv2-settings__block">
    <h3 class="uiv2-settings__title">Закладки</h3>
    <UiV2Select
      appearance="row"
      label="Вкладка по умолчанию"
      description="Какой список открывать первым в разделе «Закладки»"
      options={BOOKMARKS_OPTIONS}
      value={bookmarksTab}
      onChange={(v) => { bookmarksTab = setDefaultBookmarksTab(v); }}
    />
  </section>

    <section class="uiv2-settings__block">
      {#if zoomLoaded}
        <UiV2ZoomScaleSlider value={uiZoom} onChange={saveZoom} />
        <p class="uiv2-settings__hint">Также можно нажать {modKey} + / {modKey} −.</p>
      {:else}
        <h3 class="uiv2-settings__title">Масштаб интерфейса</h3>
        <p class="uiv2-settings__status">Загрузка…</p>
      {/if}
    </section>
</div>

<style>
  .kz-accents {
    display: flex;
    flex-wrap: wrap;
    gap: 14px;
    padding: 4px 0;
  }

  .kz-accents__item {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    padding: 0;
    border: 0;
    background: none;
    color: var(--kz-text-2);
    font: 500 12.5px var(--kz-font);
    cursor: pointer;
    transition: color var(--kz-dur-fast) var(--kz-ease);
  }

  .kz-accents__swatch {
    width: 40px;
    height: 40px;
    border-radius: 50%;
    background: var(--swatch);
    box-shadow: 0 0 0 0 transparent;
    transition: box-shadow var(--kz-dur) var(--kz-ease), transform var(--kz-dur-fast) var(--kz-ease);
  }

  .kz-accents__item:hover .kz-accents__swatch {
    transform: scale(1.06);
  }

  .kz-accents__item--on {
    color: var(--kz-text);
  }

  .kz-accents__item--on .kz-accents__swatch {
    box-shadow: 0 0 0 3px var(--kz-bg), 0 0 0 5px var(--swatch);
  }

  .kz-accents__item:focus-visible {
    outline: none;
  }

  .kz-accents__item:focus-visible .kz-accents__swatch {
    box-shadow: 0 0 0 3px var(--kz-bg), 0 0 0 5px var(--kz-text);
  }

  @media (prefers-reduced-motion: reduce) {
    .kz-accents__swatch { transition: none; }
  }
</style>
