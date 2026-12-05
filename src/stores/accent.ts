import { writable } from 'svelte/store';
import { DEFAULT_ACCENT, accentVars, isAccentId, type AccentId } from '../lib/kinozal/accent';

const STORAGE_KEY = 'yumi.accent';

function readStored(): AccentId {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return isAccentId(raw) ? raw : DEFAULT_ACCENT;
  } catch {
    return DEFAULT_ACCENT;
  }
}

function apply(id: AccentId): void {
  const root = document.documentElement;
  for (const [name, value] of Object.entries(accentVars(id))) root.style.setProperty(name, value);
}

export const accentId = writable<AccentId>(DEFAULT_ACCENT);

export function setAccent(id: AccentId): void {
  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {
    /* приватный режим — только на эту сессию */
  }
  accentId.set(id);
  apply(id);
}

/** До монтирования приложения: акцент из настроек сразу, без вспышки янтаря. */
export function initAccent(): void {
  const id = readStored();
  accentId.set(id);
  apply(id);
  // Другое окно (плеер, настройки в отдельном окне) сменило акцент.
  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY && isAccentId(e.newValue)) {
      accentId.set(e.newValue);
      apply(e.newValue);
    }
  });
}
