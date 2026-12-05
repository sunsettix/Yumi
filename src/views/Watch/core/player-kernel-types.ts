/** Типы ядра плеера (PlayerKernel): состояние, события, команды. */

/** Кто инициировал команду: пользователь, синхронизация или сам плеер. */
export type KernelOrigin = 'user' | 'sync' | 'system';

export type KernelLoadState = 'idle' | 'loading' | 'ready' | 'error';

export interface KernelContent {
  releaseId: string;
  sourceId: string;
  ep: string;
  dubberId?: string;
  /** Имя озвучки (команда) */
  dubberName?: string;
  title: string;
  sourceName: string;
  posterUrl?: string;
}

export interface KernelEpisodeItem {
  position: number;
  name?: string;
}

export interface KernelState {
  content: KernelContent | null;
  paused: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  playbackRate: number;
  quality: string;
  availableQualities: Record<string, string>;
  buffering: boolean;
  loadState: KernelLoadState;
  /** Эпизоды текущего источника (очередь next/previous). */
  queue: KernelEpisodeItem[];
}

export type KernelEventMap = {
  state: KernelState;
  timeupdate: { currentTime: number; duration: number; origin: KernelOrigin };
  play: { origin: KernelOrigin };
  pause: { origin: KernelOrigin };
  seek: { currentTime: number; origin: KernelOrigin };
  ended: { origin: KernelOrigin };
  buffering: { buffering: boolean; origin: KernelOrigin };
  error: { message: string; origin: KernelOrigin };
  content: { content: KernelContent | null; origin: KernelOrigin };
};

export type KernelEventName = keyof KernelEventMap;

export interface KernelLoadParams extends KernelContent {
  seek?: number;
  paused?: boolean;
  /** Прямой URL (если уже резолвлен). */
  url?: string;
  useVideo?: boolean;
}

export interface KernelCommandOptions {
  origin?: KernelOrigin;
}

export function emptyKernelState(): KernelState {
  return {
    content: null,
    paused: true,
    currentTime: 0,
    duration: 0,
    volume: 100,
    muted: false,
    playbackRate: 1,
    quality: '',
    availableQualities: {},
    buffering: false,
    loadState: 'idle',
    queue: [],
  };
}
