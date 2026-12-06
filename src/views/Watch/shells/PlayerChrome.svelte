<script lang="ts">
  import type { EpisodeItem, DubberItem, DownloadedEpisodeItem, NextEpAltDub, PopoverType, SourceItem } from '../_types';
  import type { Anime4kIntensity, Anime4kTargetRes, Anime4kType } from '../core/anime4k-presets';
  import type { SurroundMode, EqGains, EqBandId } from '../core/surround-audio';
  import type { SkipMarkKind, TimelineSausage } from '../_skipMarks';
  import ControlsBar from '../components/ControlsBar.svelte';
  import ActionsBar from '../components/ActionsBar.svelte';
  import PlayerPanel from '../components/PlayerPanel.svelte';
  import KzButton from '../../../components/kz/KzButton.svelte';
  import { iconListVideo } from '../../../components/icons';
  import { sourcePlayerLabel } from '../../../utils/dubber-sources';
  import { episodeHistoryLabel } from '../../../utils/episode-display';
  import { isFillerEpisode } from '../../../utils/episode-filler';
  import { playerSubtitle, type PanelTab } from '../../../lib/kinozal/player';
  import CenterPlay from '../components/CenterPlay.svelte';
  import { createClickOrDblclick } from '../_clickGate';

  export interface PlayerChromeProps {
    overlayVisible: boolean;
    ep: number;
    title: string;
    dubberName: string;
    sourceName: string;
    useVideo: boolean;
    hasPrevEp: boolean;
    hasNextEp: boolean;
    prevEp: number | null;
    nextEp: number | null;
    nextEpAltDub: NextEpAltDub | null;
    currentDubLabel: string;
    paused: boolean;
    currentTime: string;
    totalTime: string;
    progressPct: number;
    bufferedPct: number;
    bufferedRanges?: { startPct: number; endPct: number }[];
    duration?: number;
    sausages?: TimelineSausage[];
    skipPrompt?: SkipMarkKind | null;
    skipNextEp?: number | null;
    skipCountdownPct?: number;
    watchCountdownPct?: number;
    muted: boolean;
    volume: number;
    isFullscreen: boolean;
    pipActive?: boolean;
    episodes: EpisodeItem[];
    dubbers: DubberItem[];
    sources: SourceItem[];
    downloadedEpisodes: DownloadedEpisodeItem[];
    downloadedPositions: number[];
    localMode: boolean;
    currentDownloadedPath: string;
    currentDubberId: string;
    currentSourceId: string;
    popoverType: PopoverType;
    popoverLoading: boolean;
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
    speedLocked: boolean;
    lastEpisodeTypeUpdateId: number | null;
    seekSeconds: number;
    rewindSeconds: number;
    onprevEp: () => void;
    onnextEp: () => void;
    onnextAltDub: (alt: NextEpAltDub) => void;
    ontogglePlay: () => void;
    onplay: () => void;
    onseek: (e: MouseEvent) => void;
    /** Mute — тот же on* паттерн, что ontogglePlay (spread через SoloShell). */
    ontoggleMute: () => void;
    onvolumechange: (e: Event) => void;
    onchangeAnime4k: (type: Anime4kType, intensity: Anime4kIntensity) => void;
    onchangeAnime4kTargetRes: (res: Anime4kTargetRes) => void;
    onskipMark: () => void;
    onwatchSkip: () => void;
    onopenSeries: () => void;
    onopenDubbing: () => void;
    onopenSource: () => void;
    onopenSettings: () => void;
    onselectEp: (ep: number) => void;
    onselectDub: (dub: DubberItem) => void;
    onselectSource: (src: SourceItem) => void;
    onselectDownloadedDub: (dubberName: string) => void;
    ontogglePinDub: (dub: DubberItem) => void | Promise<void>;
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

  let props: PlayerChromeProps = $props();

  // ── Верх: название и «7 серия · AniLibria · Kodik» ─────────────────────────
  const episodeLabel = $derived.by(() => {
    if (props.localMode) {
      const dl = props.downloadedEpisodes.find((d) => d.filePath === props.currentDownloadedPath);
      if (dl) {
        return episodeHistoryLabel(
          { position: dl.episodePosition, name: dl.name },
          props.downloadedEpisodes.map((d) => ({ position: d.episodePosition, name: d.name })),
        );
      }
      return 'Локальный файл';
    }
    const current = props.episodes.find((e) => e.position === props.ep);
    return episodeHistoryLabel(current ?? { position: props.ep, name: null }, props.episodes);
  });
  const sourceLabel = $derived.by(() => {
    if (props.localMode) return props.sourceName || 'Файл';
    const fromList = props.sources.find((s) => String(s.id) === String(props.currentSourceId));
    if (fromList?.name) return sourcePlayerLabel(fromList.name, props.dubberName);
    return props.sourceName ? sourcePlayerLabel(props.sourceName, props.dubberName) : '';
  });
  const subtitle = $derived(playerSubtitle({
    episodeLabel,
    dubberName: props.dubberName || (props.localMode ? 'Локальные' : ''),
    sourceLabel,
    filler: isFillerEpisode(props.title, props.episodes.find((e) => e.position === props.ep) ?? { position: props.ep }),
  }));

  // ── Панель «Серии и озвучки»: вкладка — это popoverType страницы ──────────
  const panelTab = $derived<PanelTab | null>(
    props.popoverType === 'series' || props.popoverType === 'dubbing' || props.popoverType === 'source'
      ? props.popoverType
      : null,
  );
  let panelToggle = $state<HTMLButtonElement | null>(null);

  function openTab(tab: PanelTab) {
    if (tab === 'series') props.onopenSeries();
    else if (tab === 'dubbing') props.onopenDubbing();
    else props.onopenSource();
  }

  function togglePanel() {
    if (panelTab) props.onclosePopover();
    else openTab('series');
  }

  const tapClicks = createClickOrDblclick({
    onSingle: () => props.ontogglePlay(),
    onDouble: () => props.onfullscreen({ osd: true }),
  });

  $effect(() => () => tapClicks.dispose());

  function onTapClick(e: MouseEvent) {
    tapClicks.handle(e);
    // Не оставляем фокус на зоне клика — иначе Space срабатывает дважды.
    const ae = document.activeElement;
    if (ae instanceof HTMLElement && (ae === e.currentTarget || e.currentTarget.contains(ae))) {
      ae.blur();
    }
  }
</script>

<div class="watch-page__gui-overlay">
  <div class="watch-page__top-bar">
    <div class="watch-page__top-info">
      <h1 class="watch-page__title">{props.title}</h1>
      {#if subtitle}<p class="watch-page__subtitle">{subtitle}</p>{/if}
    </div>
    <KzButton
      variant="glass"
      size="md"
      icon={iconListVideo(18)}
      label="Серии и озвучки"
      ariaLabel={panelTab ? 'Закрыть «Серии и озвучки»' : 'Серии и озвучки'}
      bind:el={panelToggle}
      onclick={togglePanel}
    />
  </div>

  <PlayerPanel
    tab={panelTab}
    loading={props.popoverLoading}
    localMode={props.localMode}
    title={props.title}
    episodes={props.episodes}
    currentEp={props.ep}
    downloadedPositions={props.downloadedPositions}
    dubbers={props.dubbers}
    currentDubberId={props.currentDubberId}
    dubberName={props.dubberName}
    lastEpisodeTypeUpdateId={props.lastEpisodeTypeUpdateId}
    downloadedEpisodes={props.downloadedEpisodes}
    currentDownloadedPath={props.currentDownloadedPath}
    sources={props.sources}
    currentSourceId={props.currentSourceId}
    sourceName={props.sourceName}
    toggle={panelToggle}
    ontab={openTab}
    onselectEp={(next) => { props.onselectEp(next); props.onclosePopover(); }}
    onselectDub={(dub) => { props.onselectDub(dub); props.onclosePopover(); }}
    onselectSource={(src) => { props.onselectSource(src); props.onclosePopover(); }}
    onselectDownloadedDub={(name) => { props.onselectDownloadedDub(name); props.onclosePopover(); }}
    ontogglePinDub={props.ontogglePinDub}
    onclose={props.onclosePopover}
  />

  <div
    class="watch-page__tap-layer"
    role="presentation"
    onclick={onTapClick}
    ondblclick={(e) => e.preventDefault()}
  ></div>

  <CenterPlay paused={props.paused} onplay={props.onplay} />

  <div class="watch-page__bottom-controls">
    <ControlsBar
      currentTime={props.currentTime}
      totalTime={props.totalTime}
      progressPct={props.progressPct}
      bufferedPct={props.bufferedPct}
      bufferedRanges={props.bufferedRanges ?? []}
      duration={props.duration ?? 0}
      sausages={props.sausages ?? []}
      skipPrompt={props.skipPrompt ?? null}
      skipNextEp={props.skipNextEp ?? null}
      skipCountdownPct={props.skipCountdownPct ?? 0}
      watchCountdownPct={props.watchCountdownPct ?? 0}
      onseek={props.onseek}
      onskipMark={props.onskipMark}
      onwatchSkip={props.onwatchSkip}
    />
    <ActionsBar
      paused={props.paused}
      muted={props.muted}
      volume={props.volume}
      isFullscreen={props.isFullscreen}
      pipActive={props.pipActive === true}
      popoverType={props.popoverType}
      useVideo={props.useVideo}
      gpuAvailable={props.gpuAvailable}
      upscaleEnabled={props.upscaleEnabled}
      upscaleType={props.upscaleType}
      upscaleIntensity={props.upscaleIntensity}
      upscaleTargetRes={props.upscaleTargetRes}
      playbackRate={props.playbackRate}
      aspectRatio={props.aspectRatio}
      surroundMode={props.surroundMode}
      eqGains={props.eqGains}
      eqLevel={props.eqLevel}
      availableQualities={props.availableQualities}
      currentQuality={props.currentQuality}
      speedLocked={props.speedLocked}
      currentTime={props.currentTime}
      totalTime={props.totalTime}
      seekSeconds={props.seekSeconds}
      rewindSeconds={props.rewindSeconds}
      hasPrevEp={props.hasPrevEp}
      hasNextEp={props.hasNextEp}
      nextEpAltDub={props.nextEpAltDub}
      onprevEp={props.onprevEp}
      onnextEp={props.onnextEp}
      onnextAltDub={props.onnextAltDub}
      ontogglePlay={props.ontogglePlay}
      ontoggleMute={props.ontoggleMute}
      onvolumechange={props.onvolumechange}
      onchangeAnime4k={props.onchangeAnime4k}
      onchangeAnime4kTargetRes={props.onchangeAnime4kTargetRes}
      onopenSettings={props.onopenSettings}
      onclosePopover={props.onclosePopover}
      onfullscreen={props.onfullscreen}
      onpip={props.onpip}
      onchangeRate={props.onchangeRate}
      onchangeAspect={props.onchangeAspect}
      onchangeSurround={props.onchangeSurround}
      onchangeEq={props.onchangeEq}
      onchangeEqLevel={props.onchangeEqLevel}
      onresetEq={props.onresetEq}
      onchangeQuality={props.onchangeQuality}
      onseekBack={props.onseekBack}
      onseekForward={props.onseekForward}
      onseekRewind={props.onseekRewind}
    />
  </div>
</div>
