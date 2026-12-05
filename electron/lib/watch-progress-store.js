'use strict';

/**
 * Где пользователь остановился в каждой серии — локально, в JSON рядом с остальными
 * данными приложения. Раньше это хранил сервер автора оригинала.
 *
 * Формат файла:
 *   { "version": 1, "profiles": { "<profileId>": { "<releaseId>": { "<episode_position>": WatchProgress } } } }
 *
 * Запись синхронная и атомарная (tmp + rename): последнее сохранение при закрытии окна
 * плеера не теряется и файл не остаётся полузаписанным.
 */

const fs = require('fs');
const path = require('path');

const VERSION = 1;

/**
 * @typedef {{
 *   release_id: number,
 *   episode_position: number,
 *   position_sec: number,
 *   duration_sec: number,
 *   source_id: number | null,
 *   source_name: string | null,
 *   dubber_id: number | null,
 *   dubber_name: string | null,
 *   updated_at?: string,
 * }} WatchProgress
 */

function emptyData() {
  return { version: VERSION, profiles: {} };
}

function readData(filePath) {
  try {
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (raw && typeof raw === 'object' && raw.profiles && typeof raw.profiles === 'object') return raw;
  } catch {
    /* нет файла или он повреждён — начинаем с пустого */
  }
  return emptyData();
}

function writeData(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data));
  fs.renameSync(tmp, filePath);
}

function profileKey(profileId) {
  const n = Number(profileId);
  return Number.isFinite(n) && n > 0 ? String(Math.trunc(n)) : null;
}

const isFiniteNonNegative = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0;

function validBody(body) {
  if (!body || typeof body !== 'object') return false;
  return Number.isInteger(body.release_id) && body.release_id > 0
    && isFiniteNonNegative(body.episode_position)
    && isFiniteNonNegative(body.position_sec)
    && isFiniteNonNegative(body.duration_sec);
}

const notSignedIn = () => ({ ok: false, status: 401, error: 'not signed in' });

/**
 * @param {string} filePath
 */
function createWatchProgressStore(filePath) {
  /** @type {{ version: number, profiles: Record<string, Record<string, Record<string, WatchProgress>>> } | null} */
  let data = null;
  const load = () => {
    if (!data) data = readData(filePath);
    return data;
  };

  return {
    /**
     * @param {number | null} profileId
     * @param {{ release_id: number, episode?: number }} query
     */
    get(profileId, query) {
      const key = profileKey(profileId);
      if (!key) return notSignedIn();
      const releases = load().profiles[key] ?? {};
      const episodes = releases[String(query?.release_id)] ?? {};
      let items = Object.values(episodes);
      if (query && query.episode !== undefined && query.episode !== null) {
        items = items.filter((it) => it.episode_position === Number(query.episode));
      }
      items.sort((a, b) => String(b.updated_at ?? '').localeCompare(String(a.updated_at ?? '')));
      return { ok: true, items };
    },

    /**
     * @param {number | null} profileId
     * @param {WatchProgress} body
     */
    put(profileId, body) {
      const key = profileKey(profileId);
      if (!key) return notSignedIn();
      if (!validBody(body)) return { ok: false, status: 400, error: 'invalid watch progress' };
      const d = load();
      const releases = (d.profiles[key] ??= {});
      const episodes = (releases[String(body.release_id)] ??= {});
      episodes[String(body.episode_position)] = {
        release_id: body.release_id,
        episode_position: body.episode_position,
        position_sec: body.position_sec,
        duration_sec: body.duration_sec,
        source_id: body.source_id ?? null,
        source_name: body.source_name ?? null,
        dubber_id: body.dubber_id ?? null,
        dubber_name: body.dubber_name ?? null,
        updated_at: new Date().toISOString(),
      };
      writeData(filePath, d);
      return { ok: true };
    },
  };
}

/**
 * Запрос из рендерера по каналу `anix:watchProgress`: `{ method: 'GET', query }` или `{ method: 'PUT', body }`.
 * @param {ReturnType<typeof createWatchProgressStore>} store
 * @param {number | null} profileId
 * @param {{ method?: string, query?: { release_id?: unknown, episode?: unknown }, body?: unknown } | null} request
 */
function handleWatchProgressRequest(store, profileId, request) {
  const r = request && typeof request === 'object' ? request : null;
  if (r?.method === 'PUT') return store.put(profileId, /** @type {WatchProgress} */ (r.body));
  if (r?.method === 'GET') {
    const releaseId = Number(r.query?.release_id);
    if (!Number.isInteger(releaseId) || releaseId <= 0) return { ok: false, status: 400, error: 'release_id required' };
    const episode = r.query?.episode;
    return store.get(profileId, {
      release_id: releaseId,
      ...(episode !== undefined && episode !== null ? { episode: Number(episode) } : {}),
    });
  }
  return { ok: false, status: 400, error: 'unsupported request' };
}

module.exports = { createWatchProgressStore, handleWatchProgressRequest };
