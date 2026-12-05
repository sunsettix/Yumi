/**
 * Ручная подмена фона/видео баннера «Обзора». В оригинале её задавала админка на сервере
 * автора; в Yumi источника нет, список всегда пустой. Страница «Обзор» переедет в новую
 * главную на этапе 1 — тогда этот модуль уйдёт вместе с каруселью.
 */
export interface OverviewOverride {
  bannerId: number;
  releaseId: number | null;
  customBgUrl: string | null;
  customVideoUrl: string | null;
  assetVersion?: string | null;
}

export function resolveCustomVideoUrl(override: Pick<OverviewOverride, 'customVideoUrl'> | null): string | null {
  return override?.customVideoUrl ?? null;
}

export function resolveCustomBgUrl(override: Pick<OverviewOverride, 'customBgUrl'> | null): string | null {
  return override?.customBgUrl ?? null;
}
