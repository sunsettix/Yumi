import { writable } from 'svelte/store';
import {
  TOAST_EXIT_MS,
  markLeaving,
  pushToast,
  removeToast,
  type ToastItem,
  type ToastType,
} from '../lib/kinozal/toast';

export type Toast = ToastItem;

export const toasts = writable<Toast[]>([]);

let _id = 0;

export function showToast(message: string, type: ToastType = 'ok', duration = 3000): void {
  const id = ++_id;
  toasts.update((t) => pushToast(t, { id, message, type }));
  setTimeout(() => {
    toasts.update((t) => markLeaving(t, id));
    setTimeout(() => {
      toasts.update((t) => removeToast(t, id));
    }, TOAST_EXIT_MS);
  }, duration);
}
