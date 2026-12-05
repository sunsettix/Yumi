import type { AppReleaseInfo } from '../types/electron';

export interface UpdateInfo {
  version: string;
  url: string;
  body: string | null;
}

/** Обновления идут только из GitHub Releases. */
export type UpdateChannel = 'stable';
export type { AppReleaseInfo };

/** При ошибке (404, сеть, неверный JSON) возвращаем null — обновление не показываем. */
export async function checkForUpdate(
  currentVersion: string,
  opts?: { force?: boolean },
): Promise<UpdateInfo | null> {
  if (!window.electron?.checkForUpdate) return null;
  try {
    return await window.electron.checkForUpdate(currentVersion, !!opts?.force);
  } catch {
    return null;
  }
}

/** Релизы из GitHub (без prerelease). */
export async function listStableReleases(
  currentVersion?: string,
  opts?: { force?: boolean },
): Promise<AppReleaseInfo[]> {
  if (!window.electron?.listAppReleases) return [];
  try {
    const rows = await window.electron.listAppReleases(currentVersion, 'stable', !!opts?.force);
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}
