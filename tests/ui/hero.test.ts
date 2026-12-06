import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  bannerReleaseId,
  heroAutoplay,
  heroMeta,
  pickHeroSlides,
  slideDurationMs,
  type HeroBannerInput,
} from '../../src/lib/kinozal/hero.ts';

const banner = (over: Partial<HeroBannerInput> = {}): HeroBannerInput => ({
  id: 1,
  title: 'Монолог фармацевта 3',
  description: 'Столица залечивает раны',
  image: 'https://s3.example/banner/1.webp',
  imageAnimation: 'https://s3.example/banner/1.mp4',
  type: 1,
  action: '123',
  ...over,
});

describe('bannerReleaseId', () => {
  it('reads the release id of a release banner', () => {
    assert.equal(bannerReleaseId(banner({ type: 1, action: '123' })), 123);
  });
  it('is null for links and collections', () => {
    assert.equal(bannerReleaseId(banner({ type: 2, action: 'https://x' })), null);
    assert.equal(bannerReleaseId(banner({ type: 3, action: '7' })), null);
  });
});

describe('pickHeroSlides', () => {
  it('drops banners without a picture', () => {
    const slides = pickHeroSlides([banner({ id: 1, image: '' }), banner({ id: 2 })], []);
    assert.deepEqual(slides.map((s) => s.key), ['banner-2']);
  });

  it('has no video when the banner has no animation', () => {
    const [slide] = pickHeroSlides([banner({ imageAnimation: '' })], []);
    assert.equal(slide.video, null);
  });

  it('keeps the animation as the slide video', () => {
    const [slide] = pickHeroSlides([banner()], []);
    assert.equal(slide.video, 'https://s3.example/banner/1.mp4');
    assert.equal(slide.releaseId, 123);
    assert.deepEqual(slide.link, { kind: 'release', target: '123' });
  });

  it('maps banner types to link kinds', () => {
    const [ext] = pickHeroSlides([banner({ type: 2, action: 'https://anixart.tv/x' })], []);
    assert.deepEqual(ext.link, { kind: 'external', target: 'https://anixart.tv/x' });
    assert.equal(ext.releaseId, null);
    const [col] = pickHeroSlides([banner({ type: 3, action: '55' })], []);
    assert.deepEqual(col.link, { kind: 'collection', target: '55' });
  });

  it('falls back to releases when there are no banners', () => {
    const slides = pickHeroSlides([], [
      { id: 10, title: 'A', description: 'a', image: 'https://img/a.jpg' },
      { id: 11, title: 'B', description: 'b', image: 'https://img/b.jpg' },
    ]);
    assert.deepEqual(slides.map((s) => [s.key, s.releaseId, s.video]), [
      ['release-10', 10, null],
      ['release-11', 11, null],
    ]);
    assert.deepEqual(slides[0].link, { kind: 'release', target: '10' });
  });

  it('shows at most max slides', () => {
    const many = Array.from({ length: 8 }, (_, i) => banner({ id: i + 1 }));
    assert.equal(pickHeroSlides(many, [], 6).length, 6);
  });
});

describe('slideDurationMs', () => {
  it('lasts 8 s without a video', () => {
    assert.equal(slideDurationMs(null), 8000);
    assert.equal(slideDurationMs(undefined), 8000);
    assert.equal(slideDurationMs(Number.NaN), 8000);
  });
  it('plays a short video a whole number of times, close to 8 s', () => {
    assert.equal(slideDurationMs(3), 9000);
  });
  it('plays a long video once', () => {
    assert.equal(slideDurationMs(20), 20000);
  });
});

describe('heroAutoplay', () => {
  const ok = { reducedMotion: false, hidden: false, hovered: false, inView: true };
  it('runs only when visible, untouched and motion is allowed', () => {
    assert.equal(heroAutoplay(ok), true);
    assert.equal(heroAutoplay({ ...ok, reducedMotion: true }), false);
    assert.equal(heroAutoplay({ ...ok, hidden: true }), false);
    assert.equal(heroAutoplay({ ...ok, hovered: true }), false);
    assert.equal(heroAutoplay({ ...ok, inView: false }), false);
  });
});

describe('heroMeta', () => {
  it('formats rating, year, three genres, age and episodes', () => {
    assert.deepEqual(
      heroMeta({
        grade: 4.893,
        year: '2026',
        genres: 'драма, тайна, медицина, история',
        age_rating: 4,
        episodes_released: 10,
        episodes_total: 12,
      }),
      { rating: '4.89', year: '2026', genres: 'Драма · Тайна · Медицина', age: '16+', episodes: '10 из 12 эп' },
    );
  });

  it('copes with missing fields', () => {
    assert.deepEqual(heroMeta({ episodes_released: 3 }), {
      rating: null,
      year: null,
      genres: null,
      age: null,
      episodes: '3 эп',
    });
  });
});
