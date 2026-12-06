<script lang="ts">
  import { onMount } from 'svelte';
  import Watch from './views/Watch.svelte';
  import { initTooltipSystem } from './utils/body-tooltip';
  import { iconMinus, iconPin, iconX } from './components/icons';

  let pinned = $state(false);

  async function togglePin() {
    const next = await window.electron?.togglePlayerAlwaysOnTop?.();
    pinned = !!next;
    window.dispatchEvent(new CustomEvent('player-always-on-top', { detail: pinned }));
  }

  onMount(() => {
    initTooltipSystem();
    document.getElementById('app')?.classList.add('app--player-window');

    const onFullscreen = ((e: CustomEvent<boolean>) => {
      document.body.classList.toggle('player-fullscreen', e.detail === true);
    }) as EventListener;

    const onAlwaysOnTop = ((e: CustomEvent<boolean>) => {
      pinned = e.detail === true;
    }) as EventListener;

    window.addEventListener('player-fullscreen', onFullscreen);
    window.addEventListener('player-always-on-top', onAlwaysOnTop);
    return () => {
      window.removeEventListener('player-fullscreen', onFullscreen);
      window.removeEventListener('player-always-on-top', onAlwaysOnTop);
    };
  });
</script>

<!-- Поверх видео: прозрачный градиент, прячется вместе с управлением плеера -->
<div class="player-titlebar" role="banner">
  <div class="player-titlebar__drag">
    <img src="logo/yumi-mark.svg" alt="" class="player-titlebar__mark" width="22" height="22" />
    <span class="player-titlebar__title">Yumi<i aria-hidden="true"></i></span>
  </div>
  <div class="player-titlebar__controls">
    <button
      type="button"
      class="player-titlebar__btn player-titlebar__btn--pin"
      class:player-titlebar__btn--pin-active={pinned}
      aria-pressed={pinned}
      aria-label={pinned ? 'Открепить окно (P)' : 'Поверх всех окон (P)'}
      title={pinned ? 'Открепить окно (P)' : 'Поверх всех окон (P)'}
      onclick={togglePin}
    >{@html iconPin(15)}</button>
    <button
      type="button"
      class="player-titlebar__btn player-titlebar__btn--min"
      aria-label="Свернуть"
      title="Свернуть"
      onclick={() => window.electron?.window?.minimize?.()}
    >{@html iconMinus(15)}</button>
    <button
      type="button"
      class="player-titlebar__btn player-titlebar__btn--close"
      aria-label="Закрыть"
      title="Закрыть"
      onclick={() => window.electron?.closePlayerWindow?.()}
    >{@html iconX(15)}</button>
  </div>
</div>

<div class="player-window__content">
  <Watch />
</div>
