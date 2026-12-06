import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { TOP_NAV, activeNavId } from '../../src/lib/kinozal/nav.ts';

describe('top navigation', () => {
  it('lists the five sections in spec order', () => {
    assert.deepEqual(
      TOP_NAV.map((n) => [n.label, n.href]),
      [
        ['Главная', '/'],
        ['Каталог', '/catalog'],
        ['Расписание', '/schedule'],
        ['Закладки', '/bookmarks'],
        ['Лента', '/feed'],
      ],
    );
  });

  it('marks home only on the root', () => {
    assert.equal(activeNavId('/'), 'home');
  });

  it('treats catalog, popular, collections and filters as the catalog', () => {
    for (const p of ['/catalog', '/catalog?tab=ongoing', '/overview/popular', '/collections', '/collections/my', '/filtered']) {
      assert.equal(activeNavId(p), 'catalog', p);
    }
  });

  it('maps schedule, bookmarks and the feed with its articles and channels', () => {
    assert.equal(activeNavId('/schedule'), 'schedule');
    assert.equal(activeNavId('/bookmarks'), 'bookmarks');
    for (const p of ['/feed', '/article/5', '/channel/3']) assert.equal(activeNavId(p), 'feed', p);
  });

  it('leaves other pages unmarked', () => {
    for (const p of ['/release/1', '/downloads', '/search']) assert.equal(activeNavId(p), null, p);
  });
});
