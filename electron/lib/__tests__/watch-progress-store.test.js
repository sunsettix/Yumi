'use strict';

/**
 * Локальное хранилище позиций просмотра (вместо сервера автора оригинала).
 * Каждый тест работает в своей временной папке.
 */

const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createWatchProgressStore, handleWatchProgressRequest } = require('../watch-progress-store');

function p(ep, extra = {}) {
  return {
    release_id: 42,
    episode_position: ep,
    position_sec: 300,
    duration_sec: 1400,
    source_id: 1,
    source_name: 'Kodik',
    dubber_id: 7,
    dubber_name: 'AniLibria',
    ...extra,
  };
}

describe('watch-progress-store', () => {
  let dir;
  let file;

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'yumi-wp-'));
    file = path.join(dir, 'watch-progress.json');
  });

  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('put then get returns items newest first', async () => {
    const store = createWatchProgressStore(file);
    assert.deepEqual(store.put(1, p(1)), { ok: true });
    await new Promise((r) => setTimeout(r, 5));
    assert.deepEqual(store.put(1, p(2)), { ok: true });
    const res = store.get(1, { release_id: 42 });
    assert.equal(res.ok, true);
    assert.equal(res.items.length, 2);
    assert.equal(res.items[0].episode_position, 2);
    assert.equal(res.items[1].episode_position, 1);
    assert.ok(!Number.isNaN(Date.parse(res.items[0].updated_at)), 'updated_at is an ISO date');
  });

  it('get with episode filters to that episode', () => {
    const store = createWatchProgressStore(file);
    store.put(1, p(1));
    store.put(1, p(2));
    const res = store.get(1, { release_id: 42, episode: 1 });
    assert.equal(res.ok, true);
    assert.equal(res.items.length, 1);
    assert.equal(res.items[0].episode_position, 1);
  });

  it('put same episode overwrites', () => {
    const store = createWatchProgressStore(file);
    store.put(1, p(1, { position_sec: 300 }));
    store.put(1, p(1, { position_sec: 900 }));
    const res = store.get(1, { release_id: 42 });
    assert.equal(res.items.length, 1);
    assert.equal(res.items[0].position_sec, 900);
  });

  it('profiles are isolated', () => {
    const store = createWatchProgressStore(file);
    store.put(1, p(1));
    assert.deepEqual(store.get(2, { release_id: 42 }), { ok: true, items: [] });
  });

  it('no profile → 401', () => {
    const store = createWatchProgressStore(file);
    const put = store.put(null, p(1));
    assert.equal(put.ok, false);
    assert.equal(put.status, 401);
    const get = store.get(null, { release_id: 42 });
    assert.equal(get.ok, false);
    assert.equal(get.status, 401);
  });

  it('invalid body → 400 and nothing written', () => {
    const store = createWatchProgressStore(file);
    for (const bad of [
      p(1, { release_id: 0 }),
      p(1, { position_sec: Number.NaN }),
      p(1, { duration_sec: -1 }),
      p(-1),
    ]) {
      const res = store.put(1, bad);
      assert.equal(res.ok, false);
      assert.equal(res.status, 400);
    }
    assert.equal(fs.existsSync(file), false);
  });

  it('new store instance reads persisted data', () => {
    createWatchProgressStore(file).put(1, p(3, { position_sec: 777 }));
    const res = createWatchProgressStore(file).get(1, { release_id: 42 });
    assert.equal(res.items.length, 1);
    assert.equal(res.items[0].episode_position, 3);
    assert.equal(res.items[0].position_sec, 777);
  });

  it('corrupted file → empty, next put repairs', () => {
    fs.writeFileSync(file, '{not json');
    const store = createWatchProgressStore(file);
    assert.deepEqual(store.get(1, { release_id: 42 }), { ok: true, items: [] });
    assert.deepEqual(store.put(1, p(1)), { ok: true });
    assert.doesNotThrow(() => JSON.parse(fs.readFileSync(file, 'utf8')));
  });

  it('handleWatchProgressRequest routes PUT and GET', () => {
    const store = createWatchProgressStore(file);
    assert.deepEqual(handleWatchProgressRequest(store, 5, { method: 'PUT', body: p(4) }), { ok: true });
    const res = handleWatchProgressRequest(store, 5, { method: 'GET', query: { release_id: 42, episode: 4 } });
    assert.equal(res.ok, true);
    assert.equal(res.items.length, 1);
    assert.equal(res.items[0].episode_position, 4);
  });

  it('handleWatchProgressRequest rejects bad requests', () => {
    const store = createWatchProgressStore(file);
    assert.equal(handleWatchProgressRequest(store, 5, null).status, 400);
    assert.equal(handleWatchProgressRequest(store, 5, { method: 'DELETE' }).status, 400);
    assert.equal(handleWatchProgressRequest(store, 5, { method: 'GET', query: { release_id: 0 } }).status, 400);
  });

  it('missing directory is created on put', () => {
    const nested = path.join(dir, 'a', 'b', 'watch-progress.json');
    const store = createWatchProgressStore(nested);
    assert.deepEqual(store.put(1, p(1)), { ok: true });
    assert.equal(fs.existsSync(nested), true);
  });
});
