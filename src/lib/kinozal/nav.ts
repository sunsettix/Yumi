/** Верхнее меню «Кинозала» (spec §5.4, каркас окна). Без DOM. */

export type TopNavId = 'home' | 'catalog' | 'schedule' | 'bookmarks' | 'feed';

export interface TopNavItem {
  id: TopNavId;
  label: string;
  href: string;
}

export const TOP_NAV: readonly TopNavItem[] = [
  { id: 'home', label: 'Главная', href: '/' },
  { id: 'catalog', label: 'Каталог', href: '/catalog' },
  { id: 'schedule', label: 'Расписание', href: '/schedule' },
  { id: 'bookmarks', label: 'Закладки', href: '/bookmarks' },
  { id: 'feed', label: 'Лента', href: '/feed' },
];

/** Какой пункт меню подсветить на этом пути (query отбрасывается). */
export function activeNavId(path: string): TopNavId | null {
  const p = path.split(/[?#]/)[0] || '/';
  if (p === '/') return 'home';
  if (p === '/catalog' || p === '/overview/popular' || p === '/filtered' || p === '/collections' || p.startsWith('/collections/')) {
    return 'catalog';
  }
  if (p === '/schedule') return 'schedule';
  if (p === '/bookmarks') return 'bookmarks';
  if (p === '/feed' || p.startsWith('/feed/') || p.startsWith('/article/') || p.startsWith('/channel/')) return 'feed';
  return null;
}
