import { createRequire } from 'module';
import https from 'node:https';

const require = createRequire(import.meta.url);
const { proxyMediaRequest, corsHeaders } = require('../electron/lib/media-proxy.js');

const ANIXART_REFERER = 'https://anixart.tv/';
const ANIXART_ORIGIN = 'https://anixart.tv';

function readBody(req, maxBytes = 4 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('Body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, code, payload) {
  if (res.headersSent || res.writableEnded) return;
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

async function proxyCdn(url, res) {
  const headers = {
    Referer: ANIXART_REFERER,
    Origin: ANIXART_ORIGIN,
    Accept: 'image/*,*/*',
    'User-Agent': 'AnixApp/0.1 (Web Dev)',
  };
  const candidates = [];
  try {
    const parsed = new URL(url);
    const parts = parsed.hostname.split('.');
    parsed.hostname = parts.length > 2
      ? `mirror-${parts[0]}.${parts.slice(1).join('.')}`
      : `mirror.${parsed.hostname}`;
    const mirror = parsed.toString();
    if (mirror !== url) candidates.push(mirror);
  } catch {
    /* keep original only */
  }
  candidates.push(url);

  const DUMMY_MIN = 400;

  async function fetchCandidate(candidate, timeoutMs) {
    return await new Promise((resolve, reject) => {
      const req = https.get(candidate, {
        headers,
        timeout: timeoutMs,
        rejectUnauthorized: false,
      }, (upstream) => {
        if (!upstream.statusCode || upstream.statusCode < 200 || upstream.statusCode >= 300) {
          upstream.resume();
          reject(new Error(`CDN HTTP ${upstream.statusCode}`));
          return;
        }
        const chunks = [];
        upstream.on('data', (chunk) => chunks.push(chunk));
        upstream.on('end', () => {
          const buf = Buffer.concat(chunks);
          if (!buf.length || buf.length < DUMMY_MIN) {
            reject(new Error('CDN dummy/empty body'));
            return;
          }
          const ct = String(upstream.headers['content-type'] || 'application/octet-stream');
          resolve({ buf, ct });
        });
        upstream.on('error', reject);
      });
      req.on('timeout', () => {
        req.destroy(new Error('timeout'));
      });
      req.on('error', reject);
    });
  }

  const origin = url;
  const mirror = candidates.find((c) => c !== origin) || null;

  function writeCdn(winner, extra = {}) {
    if (res.headersSent || res.writableEnded) return;
    res.writeHead(200, {
      'Content-Type': winner.ct,
      'Cache-Control': 'public, max-age=3600',
      ...extra,
    });
    res.end(winner.buf);
  }

  try {
    writeCdn(await fetchCandidate(origin, 5000));
    return;
  } catch {
    /* origin blocked / dummy — запасные пути */
  }

  let lastErr = null;
  if (mirror) {
    try {
      writeCdn(await fetchCandidate(mirror, 3000));
      return;
    } catch (err) {
      lastErr = err;
    }
  }

  for (let attempt = 0; attempt < 6; attempt += 1) {
    if (attempt > 0) {
      await new Promise((r) => setTimeout(r, Math.min(4000, 300 * 2 ** (attempt - 1))));
    }

    try {
      writeCdn(await fetchCandidate(origin, 5000));
      return;
    } catch (err) {
      lastErr = err;
    }

    if (mirror) {
      try {
        writeCdn(await fetchCandidate(mirror, 3000));
        return;
      } catch (err) {
        lastErr = err;
      }
    }

  }

  sendJson(res, 502, { ok: false, error: String(lastErr?.message || lastErr || 'CDN fetch failed') });
}

function attachBridgeMiddleware(server, bridge) {
  server.middlewares.on('error', (err) => {
    console.warn('[anix-web-bridge] middleware error:', err?.message || err);
  });

  server.middlewares.use(createBridgeRequestHandler(bridge));
}

export function createAnixBridgeInstance(options = {}) {
  const { createAnixBridgeCore } = require('../electron/anix-bridge-core.js');
  return createAnixBridgeCore(options);
}

/** HTTP handler for /__anix/*, /__anix/media, /__cdn (Node http or Vite middleware). */
export function createBridgeRequestHandler(bridge) {
  return async (req, res, next) => {
    const url = req.url ?? '';

    if (url.startsWith('/__cdn/?')) {
      let target = new URL(url, 'http://localhost').searchParams.get('u');
      if (!target) {
        sendJson(res, 400, { ok: false, error: 'Bad CDN url' });
        return;
      }
      // Размотать случайную двойную обёртку
      for (let i = 0; i < 4; i += 1) {
        const embedded = target.match(/\/__cdn\/\?u=([^&]+)/);
        if (embedded) {
          try {
            target = decodeURIComponent(embedded[1]);
            continue;
          } catch {
            break;
          }
        }
        if (target.includes('/posters//__cdn/') || target.includes('/avatars//__cdn/')) {
          const m = target.match(/\/__cdn\/\?u=([^&]+)/);
          if (m) {
            try {
              target = decodeURIComponent(m[1]);
              continue;
            } catch {
              break;
            }
          }
        }
        break;
      }
      if (!/^https:\/\//i.test(target)) {
        sendJson(res, 400, { ok: false, error: 'Bad CDN url' });
        return;
      }
      await proxyCdn(target, res);
      return;
    }

    if (url.startsWith('/__anix/media')) {
      if (req.method === 'OPTIONS') {
        res.writeHead(204, corsHeaders());
        res.end();
        return;
      }
      const parsed = new URL(url, 'http://localhost');
      const target = parsed.searchParams.get('u');
      const ref = parsed.searchParams.get('ref');
      const ck = parsed.searchParams.get('ck');
      if (!target) {
        sendJson(res, 400, { ok: false, error: 'Missing media url' });
        return;
      }
      try {
        await proxyMediaRequest(req, res, target, ref, ck);
      } catch (err) {
        if (!res.headersSent && !res.writableEnded) {
          sendJson(res, 502, { ok: false, error: String(err?.message || err) });
        } else if (!res.writableEnded) {
          res.destroy();
        }
      }
      return;
    }

    if (!url.startsWith('/__anix/')) {
      next();
      return;
    }

    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    try {
      if (url === '/__anix/health' && req.method === 'GET') {
        const cfg = bridge.loadConfig();
        sendJson(res, 200, { ok: true, hasAuth: !!cfg.token, baseUrl: cfg.baseUrl });
        return;
      }

      if (url === '/__anix/invoke' && req.method === 'POST') {
        const body = await readBody(req);
        const channel = body.channel;
        const args = Array.isArray(body.args) ? body.args : [];
        if (!channel || typeof channel !== 'string') {
          sendJson(res, 400, { ok: false, error: 'Missing channel' });
          return;
        }
        const data = await bridge.invoke(channel, args);
        sendJson(res, 200, { ok: true, data });
        return;
      }


      sendJson(res, 404, { ok: false, error: 'Not found' });
    } catch (err) {
      sendJson(res, 500, { ok: false, error: String(err?.message || err) });
    }
  };
}

/** Vite plugin: Anixart API + CDN proxy для браузерного dev-режима */
export function anixWebBridgePlugin() {
  let bridge = null;

  function getBridge() {
    if (!bridge) {
      bridge = createAnixBridgeInstance();
    }
    return bridge;
  }

  return {
    name: 'anix-web-bridge',
    configureServer(server) {
      attachBridgeMiddleware(server, getBridge());
      console.log('[anix-web-bridge] Browser API at /__anix/invoke');
      console.log(`[anix-web-bridge] Session config: ${getBridge().configPath}`);
    },
    configurePreviewServer(server) {
      attachBridgeMiddleware(server, getBridge());
    },
  };
}
