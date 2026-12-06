/** Очередь тостов «Кинозала»: чистые операции над списком, без таймеров и DOM. */

export type ToastType = 'ok' | 'err' | 'info';

export interface ToastItem {
  id: number;
  message: string;
  type: ToastType;
  /** Тост уходит: играет анимация исчезновения, затем его удаляют */
  leaving?: boolean;
}

/** Больше трёх плашек сразу не показываем — старые уходят */
export const TOAST_MAX = 3;
/** Длительность анимации ухода, мс */
export const TOAST_EXIT_MS = 180;

export function pushToast(list: ToastItem[], item: ToastItem, max = TOAST_MAX): ToastItem[] {
  return [...list, item].slice(-Math.max(1, max));
}

export function markLeaving(list: ToastItem[], id: number): ToastItem[] {
  return list.map((t) => (t.id === id ? { ...t, leaving: true } : t));
}

export function removeToast(list: ToastItem[], id: number): ToastItem[] {
  return list.filter((t) => t.id !== id);
}
