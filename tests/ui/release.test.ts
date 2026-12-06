import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  episodeRanges,
  episodeTiles,
  nextEpisodeTile,
  pickDubberId,
  releaseBackdropSource,
  releaseKicker,
  seriesCountLabel,
  watchCta,
  type EpisodeTile,
} from '../../src/lib/kinozal/release.ts';

describe('releaseKicker', () => {
  it('shows ongoing progress for status 2', () => {
    assert.equal(
      releaseKicker({ status: { id: 2 }, episodes_released: 7, episodes_total: 12 }),
      'Выходит · 7 из 12 эп',
    );
  });

  it('shows plain ongoing without released episodes', () => {
    assert.equal(releaseKicker({ status: { id: 2, name: 'Выходит' } }), 'Выходит');
  });

  it('recognises ongoing by status name', () => {
    assert.equal(
      releaseKicker({ status: { name: 'выходит' }, episodes_released: 3 }),
      'Выходит · 3 эп',
    );
  });

  it('shows announce for status 3 or by name', () => {
    assert.equal(releaseKicker({ status: { id: 3 } }), 'Анонс');
    assert.equal(releaseKicker({ status: { name: 'Анонс' } }), 'Анонс');
  });

  it('falls back to category, then status name, then null', () => {
    assert.equal(releaseKicker({ status: { id: 1, name: 'Вышел' }, category: { name: 'ТВ-сериал' } }), 'ТВ-сериал');
    assert.equal(releaseKicker({ status: { id: 1, name: 'Вышел' } }), 'Вышел');
    assert.equal(releaseKicker({}), null);
  });
});

describe('releaseBackdropSource', () => {
  it('takes the first non-empty screenshot', () => {
    assert.deepEqual(
      releaseBackdropSource({ screenshot_images: ['', 'a.jpg'], poster: 'p.jpg' }),
      { kind: 'shot', path: 'a.jpg' },
    );
  });

  it('falls back to old screenshots field', () => {
    assert.deepEqual(releaseBackdropSource({ screenshots: ['s.jpg'] }), { kind: 'shot', path: 's.jpg' });
  });

  it('falls back to the poster without screenshots', () => {
    assert.deepEqual(releaseBackdropSource({ poster: 'p.jpg' }), { kind: 'poster', path: 'p.jpg' });
    assert.deepEqual(
      releaseBackdropSource({ screenshot_images: [], poster: { original: { url: 'o.jpg' } } }),
      { kind: 'poster', path: 'o.jpg' },
    );
    assert.deepEqual(releaseBackdropSource({ image: 'i.jpg' }), { kind: 'poster', path: 'i.jpg' });
  });

  it('returns null without any image', () => {
    assert.equal(releaseBackdropSource({ screenshot_images: [''] }), null);
  });
});

describe('episodeTiles', () => {
  it('numbers a zero-based (Sibnet) list from one', () => {
    const tiles = episodeTiles([{ position: 0 }, { position: 1 }, { position: 2 }], []);
    assert.deepEqual(tiles.map((t) => [t.position, t.number, t.label]), [
      [0, 1, '1 серия'],
      [1, 2, '2 серия'],
      [2, 3, '3 серия'],
    ]);
  });

  it('labels an unnumbered film by its name', () => {
    const [tile] = episodeTiles([{ position: 1, name: 'Фильм' }], []);
    assert.equal(tile.number, null);
    assert.equal(tile.label, 'Фильм');
    assert.equal(tile.title, null);
  });

  it('keeps a real episode name as title but not a bare number', () => {
    const tiles = episodeTiles([
      { position: 1, name: 'Начало пути' },
      { position: 2, name: '2 серия' },
      { position: 3, name: '3' },
    ], []);
    assert.deepEqual(tiles.map((t) => t.title), ['Начало пути', null, null]);
    assert.equal(tiles[0].label, '1 серия');
  });

  it('marks watched episodes', () => {
    const tiles = episodeTiles([{ position: 1, is_watched: true }, { position: 2 }], []);
    assert.deepEqual(tiles.map((t) => t.watched), [true, false]);
  });

  it('shows progress only strictly between start and end', () => {
    const tiles = episodeTiles([{ position: 1 }, { position: 2 }, { position: 3 }], [
      { episode_position: 1, position_sec: 600, duration_sec: 1200 },
      { episode_position: 2, position_sec: 1200, duration_sec: 1200 },
      { episode_position: 3, position_sec: 0, duration_sec: 1200 },
    ]);
    assert.deepEqual(tiles.map((t) => t.progress), [0.5, null, null]);
  });
});

describe('nextEpisodeTile', () => {
  const tile = (position: number, watched = false): EpisodeTile => ({
    position, number: position, label: `${position} серия`, title: null, watched, progress: null,
  });

  it('prefers the continue target over the first unwatched', () => {
    const tiles = [tile(1, true), tile(2), tile(3)];
    assert.equal(nextEpisodeTile(tiles, 3)?.position, 3);
  });

  it('falls back to the first unwatched', () => {
    const tiles = [tile(1, true), tile(2), tile(3)];
    assert.equal(nextEpisodeTile(tiles, null)?.position, 2);
    assert.equal(nextEpisodeTile(tiles, 99)?.position, 2);
  });

  it('starts over when everything is watched', () => {
    assert.equal(nextEpisodeTile([tile(1, true), tile(2, true)], null)?.position, 1);
  });

  it('returns null without tiles', () => {
    assert.equal(nextEpisodeTile([], 1), null);
  });
});

describe('watchCta', () => {
  it('names the episode when it has a number', () => {
    assert.deepEqual(watchCta({ canPlay: true, episodeNumber: 7, airedText: '' }), {
      label: 'Смотреть серию 7',
      disabled: false,
    });
  });

  it('says just «Смотреть» without a number', () => {
    assert.deepEqual(watchCta({ canPlay: true, episodeNumber: null, airedText: '' }), {
      label: 'Смотреть',
      disabled: false,
    });
  });

  it('shows the air date or «Скоро» when nothing can be played', () => {
    assert.deepEqual(watchCta({ canPlay: false, episodeNumber: null, airedText: '12 янв. 2027 г.' }), {
      label: 'Выйдет 12 янв. 2027 г.',
      disabled: true,
    });
    assert.deepEqual(watchCta({ canPlay: false, episodeNumber: null, airedText: '' }), {
      label: 'Скоро',
      disabled: true,
    });
  });
});

describe('pickDubberId', () => {
  it('skips a continue dubber that is not in the list', () => {
    assert.equal(pickDubberId([{ id: 5 }, { id: 9 }], { continueDubberId: 7, lastDubberId: 9 }), 9);
  });

  it('prefers the continue dubber when present', () => {
    assert.equal(pickDubberId([{ id: 5 }, { id: 9 }], { continueDubberId: 5, lastDubberId: 9 }), 5);
  });

  it('falls back to the first dubber, or null for an empty list', () => {
    assert.equal(pickDubberId([{ id: 5 }, { id: 9 }], {}), 5);
    assert.equal(pickDubberId([], { lastDubberId: 9 }), null);
  });
});

describe('episodeRanges', () => {
  it('needs no ranges for short lists', () => {
    assert.deepEqual(episodeRanges(100), []);
    assert.deepEqual(episodeRanges(12), []);
  });

  it('splits 250 episodes into three ranges', () => {
    assert.deepEqual(episodeRanges(250).map((r) => r.label), ['1–100', '101–200', '201–250']);
  });

  it('splits 1100 episodes into eleven ranges', () => {
    const ranges = episodeRanges(1100);
    assert.equal(ranges.length, 11);
    assert.deepEqual(ranges[10], { start: 1000, end: 1100, label: '1001–1100' });
  });
});

describe('seriesCountLabel', () => {
  it('declines «серия» by number', () => {
    assert.deepEqual(
      [1, 2, 5, 11, 21, 24, 112, 1100].map(seriesCountLabel),
      ['1 серия', '2 серии', '5 серий', '11 серий', '21 серия', '24 серии', '112 серий', '1100 серий'],
    );
  });
});
