/** Герой главной «Кинозала»: слайды, длительность, автопрокрутка, строка метаданных. Без DOM. */
import { ageLabel, ratingLabel } from './format.ts';

/** По форме совпадает с OverviewBanner (utils/overview.ts) — баннер из discover/interesting. */
export interface HeroBannerInput {
  id: number;
  title: string;
  description: string;
  image: string;
  imageAnimation: string;
  type: number;
  action: string;
}

/** Запасной слайд из релиза, когда баннеров нет. */
export interface HeroFallbackInput {
  id: number;
  title: string;
  description: string;
  image: string;
}

export type HeroLinkKind = 'release' | 'collection' | 'external';

export interface HeroSlide {
  key: string;
  title: string;
  description: string;
  image: string;
  video: string | null;
  link: { kind: HeroLinkKind; target: string } | null;
  releaseId: number | null;
}

export function bannerReleaseId(b: HeroBannerInput): number | null {
  if (b.type !== 1) return null;
  const id = parseInt(b.action, 10);
  return id > 0 ? id : null;
}

function bannerLink(b: HeroBannerInput): HeroSlide['link'] {
  const target = b.action.trim();
  if (!target) return null;
  if (b.type === 1) return { kind: 'release', target };
  if (b.type === 2) return { kind: 'external', target };
  if (b.type === 3) return { kind: 'collection', target };
  return null;
}

export function pickHeroSlides(banners: HeroBannerInput[], fallback: HeroFallbackInput[], max = 6): HeroSlide[] {
  const fromBanners = banners
    .filter((b) => b.image.trim() !== '')
    .map<HeroSlide>((b) => ({
      key: `banner-${b.id}`,
      title: b.title,
      description: b.description,
      image: b.image,
      video: b.imageAnimation.trim() || null,
      link: bannerLink(b),
      releaseId: bannerReleaseId(b),
    }));
  if (fromBanners.length) return fromBanners.slice(0, max);
  return fallback
    .filter((r) => r.id > 0 && r.image.trim() !== '')
    .slice(0, max)
    .map((r) => ({
      key: `release-${r.id}`,
      title: r.title,
      description: r.description,
      image: r.image,
      video: null,
      link: { kind: 'release', target: String(r.id) },
      releaseId: r.id,
    }));
}

/** Слайд длится целое число проигрываний видео, ближайшее к baseSec; без видео — baseSec. */
export function slideDurationMs(videoDurationSec: number | null | undefined, baseSec = 8): number {
  if (typeof videoDurationSec !== 'number' || !Number.isFinite(videoDurationSec) || videoDurationSec <= 0) {
    return baseSec * 1000;
  }
  const loops = Math.max(1, Math.round(baseSec / videoDurationSec));
  return Math.round(loops * videoDurationSec * 1000);
}

export function heroAutoplay(o: { reducedMotion: boolean; hidden: boolean; hovered: boolean; inView: boolean }): boolean {
  return !o.reducedMotion && !o.hidden && !o.hovered && o.inView;
}

export interface HeroMeta {
  rating: string | null;
  year: string | null;
  genres: string | null;
  age: string | null;
  episodes: string | null;
}

function capitalize(s: string): string {
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/** Строка под названием: ★ рейтинг · год · жанры · возраст; эпизоды — для метки онгоинга. */
export function heroMeta(raw: Record<string, unknown>): HeroMeta {
  const genres = typeof raw.genres === 'string'
    ? raw.genres.split(',').map((g) => g.trim()).filter(Boolean).slice(0, 3).map(capitalize).join(' · ')
    : '';
  const released = num(raw.episodes_released);
  const total = num(raw.episodes_total);
  const year = raw.year === null || raw.year === undefined || raw.year === '' ? null : String(raw.year);
  return {
    rating: ratingLabel(num(raw.grade)),
    year,
    genres: genres || null,
    age: ageLabel(raw.age_rating as number | string | null | undefined),
    episodes: released && released > 0 ? (total ? `${released} из ${total} эп` : `${released} эп`) : null,
  };
}
