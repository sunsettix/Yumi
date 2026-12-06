<script lang="ts">
  import KzIconButton from '../../../components/kz/KzIconButton.svelte';
  import SettingsPopover from './SettingsPopover.svelte';
  import type { Anime4kIntensity, Anime4kTargetRes, Anime4kType } from '../core/anime4k-presets';
  import type { SurroundMode, EqGains, EqBandId } from '../core/surround-audio';
  import {
    iconPlay,
    iconPause,
    iconVolume2,
    iconVolume1,
    iconVolume,
    iconVolumeX,
    iconRotateCcw,
    iconRotateCw,
    iconFastRewindTime,
    iconSettings,
    iconMaximize2,
    iconMinimize2,
    iconPictureInPicture,
    iconSkipBack,
    iconSkipForward,
  } from '../../../components/icons';
  import type { NextEpAltDub } from '../_types';
  import { requestPlayerMuteToggle } from '../core/player-mute';
  import { formatSeekSeconds } from '../../../utils/player-hotkeys';

  interface Props {
    paused: boolean;
    muted: boolean;
    volume: number;
    isFullscreen: boolean;
    pipActive?: boolean;
    popoverType: 'series' | 'dubbing' | 'source' | 'settings' | null;
    useVideo: boolean;
    gpuAvailable: boolean;
    upscaleEnabled: boolean;
    upscaleType: Anime4kType;
    upscaleIntensity: Anime4kIntensity;
    upscaleTargetRes: Anime4kTargetRes;
    playbackRate: number;
    aspectRatio: string;
    surroundMode: SurroundMode;
    eqGains: EqGains;
    eqLevel: number;
    availableQualities: Record<string, string>;
    currentQuality: string;
    speedLocked?: boolean;
    currentTime: string;
    totalTime: string;
    seekSeconds: number;
    rewindSeconds: number;
    hasPrevEp?: boolean;
    hasNextEp?: boolean;
    /** Следующей серии в этой озвучке нет, но есть в другой */
    nextEpAltDub?: NextEpAltDub | null;
    ontogglePlay: () => void;
    onprevEp?: () => void;
    onnextEp?: () => void;
    onnextAltDub?: (alt: NextEpAltDub) => void;
    ontoggleMute: () => void;
    onvolumechange: (e: Event) => void;
    onchangeAnime4k: (type: Anime4kType, intensity: Anime4kIntensity) => void;
    onchangeAnime4kTargetRes: (res: Anime4kTargetRes) => void;
    onopenSettings: () => void;
    onclosePopover: () => void;
    onfullscreen: (opts?: { osd?: boolean }) => void;
    onpip?: () => void;
    onchangeRate: (r: number) => void;
    onchangeAspect: (a: string) => void;
    onchangeSurround: (mode: SurroundMode) => void;
    onchangeEq: (band: EqBandId, gainDb: number) => void;
    onchangeEqLevel: (gainDb: number) => void;
    onresetEq: () => void;
    onchangeQuality: (q: string) => void;
    onseekBack: () => void;
    onseekForward: () => void;
    onseekRewind: () => void;
  }

  let {
    paused, muted, volume, isFullscreen, pipActive = false, popoverType, useVideo,
    gpuAvailable, upscaleEnabled, upscaleType, upscaleIntensity, upscaleTargetRes,
    playbackRate, aspectRatio, surroundMode, eqGains, eqLevel, availableQualities, currentQuality,
    speedLocked = false, currentTime, totalTime, seekSeconds, rewindSeconds,
    hasPrevEp = false, hasNextEp = false, nextEpAltDub = null,
    onprevEp, onnextEp, onnextAltDub,
    ontogglePlay, ontoggleMute, onvolumechange, onchangeAnime4k, onchangeAnime4kTargetRes,
    onopenSettings, onclosePopover, onfullscreen, onpip,
    onchangeRate, onchangeAspect, onchangeSurround, onchangeEq, onchangeEqLevel, onresetEq, onchangeQuality,
    onseekBack, onseekForward, onseekRewind,
  }: Props = $props();

  // Не ставим 0 при mute: скачок value у range в Electron иногда шлёт input и сразу unmute.
  const sliderValue = $derived(volume);
  const volumeIcon = $derived.by(() => {
    if (muted || volume === 0) return iconVolumeX(20);
    if (volume < 33) return iconVolume(20);
    if (volume < 66) return iconVolume1(20);
    return iconVolume2(20);
  });

  const canNext = $derived(hasNextEp || !!nextEpAltDub);
  const nextLabel = $derived(
    hasNextEp || !nextEpAltDub ? 'Следующая серия' : `Следующая серия (${nextEpAltDub.dubber.name})`,
  );

  function goNext() {
    if (hasNextEp) onnextEp?.();
    else if (nextEpAltDub) onnextAltDub?.(nextEpAltDub);
  }

  /** Клик по кнопке не должен всплывать до play/pause */
  const stop = (fn: () => void) => (e: MouseEvent) => {
    e.stopPropagation();
    fn();
  };

  let settingsAnchor = $state<HTMLDivElement | null>(null);
  let settingsX = $state(0);
  let settingsY = $state(0);

  function syncSettingsPoint() {
    const el = settingsAnchor;
    if (!el) return;
    const r = el.getBoundingClientRect();
    settingsX = r.right;
    settingsY = r.top;
  }

  function enterSettings() {
    syncSettingsPoint();
    if (popoverType !== 'settings') onopenSettings();
  }

  function toggleSettings(e: MouseEvent) {
    e.stopPropagation();
    if (popoverType === 'settings') {
      onclosePopover();
      return;
    }
    enterSettings();
  }

  /** Не даём клику по громкости всплыть до play/pause (без a11y-роли на обёртке). */
  function stopPlayerToggle(node: HTMLElement) {
    const stop = (e: Event) => e.stopPropagation();
    // Только click — pointerdown нужен mute-кнопке без перехвата.
    node.addEventListener('click', stop);
    return {
      destroy() {
        node.removeEventListener('click', stop);
      },
    };
  }

  let muteLockUntil = 0;

  function fireMuteToggle() {
    const now = Date.now();
    if (now < muteLockUntil) return;
    muteLockUntil = now + 120;
    if (!requestPlayerMuteToggle()) ontoggleMute?.();
  }

  function onMutePointerDown(e: PointerEvent) {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    fireMuteToggle();
  }
</script>

<div class="watch-page__btn-row">
  <div class="watch-page__btns-left">
    <KzIconButton
      icon={paused ? iconPlay(20) : iconPause(20)}
      label={paused ? 'Воспроизвести (пробел)' : 'Пауза (пробел)'}
      onclick={stop(ontogglePlay)}
    />
    {#if onprevEp || onnextEp}
      <KzIconButton icon={iconSkipBack(20)} label="Предыдущая серия" disabled={!hasPrevEp} onclick={stop(() => onprevEp?.())} />
      <KzIconButton icon={iconSkipForward(20)} label={nextLabel} disabled={!canNext} onclick={stop(goNext)} />
    {/if}

    {#if useVideo}
      <KzIconButton icon={iconRotateCcw(20)} label={`Назад на ${seekSeconds} с (←)`} onclick={stop(onseekBack)} />
      <KzIconButton icon={iconRotateCw(20)} label={`Вперёд на ${seekSeconds} с (→)`} onclick={stop(onseekForward)} />
      <span class="watch-page__btn--accent">
        <KzIconButton
          icon={iconFastRewindTime(20)}
          label={`Перемотка вперёд на ${formatSeekSeconds(rewindSeconds)}`}
          onclick={stop(onseekRewind)}
        />
      </span>
    {/if}

    <div class="watch-page__vol-wrap" use:stopPlayerToggle>
      <button
        type="button"
        class="watch-page__vol-btn"
        aria-label={muted ? 'Включить звук (M)' : 'Выключить звук (M)'}
        title={muted ? 'Включить звук (M)' : 'Выключить звук (M)'}
        aria-pressed={muted}
        onpointerdown={onMutePointerDown}
      >
        {@html volumeIcon}
      </button>
      <div class="watch-page__vol-slider-wrap">
        <input
          type="range"
          class="watch-page__vol-slider"
          min="0"
          max="100"
          value={sliderValue}
          aria-label="Громкость"
          onpointerdown={(e) => e.stopPropagation()}
          oninput={onvolumechange}
        />
      </div>
    </div>

    <!-- Пока длительность неизвестна (манифест ещё грузится) таймкод не показываем, чтобы не мигало 0:00 / 0:00 -->
    <span class="watch-page__time-pill" style:visibility={!totalTime || totalTime === '0:00' ? 'hidden' : 'visible'}>{currentTime} / {totalTime}</span>
  </div>

  <div class="watch-page__btns-right">
    {#if onpip}
      <span class:watch-page__btn--accent={pipActive}>
        <KzIconButton
          icon={iconPictureInPicture(20)}
          label={pipActive ? 'Вернуть обычное окно' : 'Картинка в картинке'}
          active={pipActive}
          onclick={stop(onpip)}
        />
      </span>
    {/if}

    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div bind:this={settingsAnchor} class="watch-page__settings-anchor" onmouseenter={enterSettings}>
      <KzIconButton
        icon={iconSettings(20)}
        label="Настройки"
        active={popoverType === 'settings'}
        onclick={toggleSettings}
      />
    </div>

    <KzIconButton
      icon={isFullscreen ? iconMinimize2(20) : iconMaximize2(20)}
      label={isFullscreen ? 'Выйти из полного экрана (F)' : 'Полный экран (F)'}
      onclick={stop(() => onfullscreen())}
    />
  </div>
</div>

<SettingsPopover
  open={popoverType === 'settings'}
  x={settingsX}
  y={settingsY}
  anchor={settingsAnchor}
  {gpuAvailable}
  {upscaleEnabled}
  {upscaleType}
  {upscaleIntensity}
  {upscaleTargetRes}
  {playbackRate}
  {aspectRatio}
  {surroundMode}
  {eqGains}
  {eqLevel}
  {availableQualities}
  {currentQuality}
  {speedLocked}
  {onchangeAnime4k}
  {onchangeAnime4kTargetRes}
  {onchangeRate}
  {onchangeAspect}
  {onchangeSurround}
  {onchangeEq}
  {onchangeEqLevel}
  {onresetEq}
  {onchangeQuality}
  onclose={onclosePopover}
/>
