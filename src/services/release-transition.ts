/** Открыть тайтл с перелётом постера: карточка → постер в герое страницы тайтла. */
import { tick } from 'svelte';
import { navigate } from '../stores/navigation';
import { setReleasePreview, type ReleasePreview } from '../stores/release-preview';
import { RELEASE_POSTER_VT, shouldAnimateTransition } from '../lib/kinozal/transition';

type StartViewTransition = (cb: () => Promise<void> | void) => { finished: Promise<void> };

const TARGET_SELECTOR = '[data-kz-release-poster]';

function setName(el: Element | null | undefined, name: string) {
  if (el instanceof HTMLElement) el.style.viewTransitionName = name;
}

/** Имя есть максимум у одного элемента: перед переходом снимаем его со всех */
function clearNames() {
  document.querySelectorAll<HTMLElement>('[style*="view-transition-name"]').forEach((el) => {
    if (el.style.viewTransitionName === RELEASE_POSTER_VT) el.style.viewTransitionName = '';
  });
}

export function openRelease(item: ReleasePreview, source?: HTMLElement | null): void {
  if (!item.id) return;
  setReleasePreview(item);
  const path = `/release/${item.id}`;

  const start = (document as Document & { startViewTransition?: StartViewTransition }).startViewTransition;
  const animate = shouldAnimateTransition({
    supported: typeof start === 'function',
    reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    hidden: document.visibilityState === 'hidden',
    hasSource: !!source && source.isConnected,
  });
  if (!animate || !start) {
    navigate(path);
    return;
  }

  clearNames();
  setName(source, RELEASE_POSTER_VT);
  let target: Element | null = null;
  try {
    const vt = start.call(document, async () => {
      setName(source, '');
      navigate(path);
      await tick();
      target = document.querySelector(TARGET_SELECTOR);
      setName(target, RELEASE_POSTER_VT);
    });
    void vt.finished.finally(() => {
      setName(source, '');
      setName(target, '');
    });
  } catch {
    // Переход не начался (уже идёт другой и т. п.) — просто открываем страницу
    setName(source, '');
    navigate(path);
  }
}
