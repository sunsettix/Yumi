'use strict';

const { ipcMain } = require('electron');
const { DefaultResult } = require('anixapi');
const config = require('../lib/config-store');
const state = require('../lib/app-state');

/** Текущая QR-сессия входа (Anixart 11+). secret не уходит в renderer. */
/** @type {{ key: string, secret: string } | null} */
let qrLoginSession = null;

const QR_STATUS_CONFIRMED = 2;

function qrDeviceName() {
  const os = { win32: 'Windows', darwin: 'macOS', linux: 'Linux' }[process.platform] || process.platform;
  return `AnixApp · ${os}`;
}

function register(deps) {
  const {
    loggedHandle,
    handleAnixError,
    getAnixart,
    createAnixClient,
    resetAnixart,
    appendLog,
    logger,
    isDev,
  } = deps;

  const accountsStore = require('../lib/accounts-store');

  function applySessionFields(profile, profileToken) {
    config.saveConfig({
      token: profileToken.token,
      profileId: profile?.id ?? null,
      profileLogin: profile?.login ?? null,
      profileAvatar: profile?.avatar ?? null,
      profileRaw: profile || null,
    });
  }

  function scheduleFcmSync() {
    setTimeout(() => {
      try { void deps.fcmPush?.sync?.(); } catch { /* ignore */ }
    }, 800);
  }

  function scheduleFcmStop() {
    try { void deps.fcmPush?.logout?.(); } catch { /* ignore */ }
  }

  function activateSavedAccount(account, baseUrl) {
    config.saveConfig({
      token: account.token,
      profileId: account.id,
      profileLogin: account.login,
      profileAvatar: account.avatar,
      profileRaw: account.profileRaw || null,
    });
    accountsStore.upsertAccount(account);
    state.anixart = createAnixClient({ baseUrl, token: account.token });
    scheduleFcmSync();
  }

  function clearActiveSession() {
    config.saveConfig({
      token: null,
      profileId: null,
      profileLogin: null,
      profileAvatar: null,
      profileRaw: null,
    });
    state.anixart = null;
    scheduleFcmStop();
  }

  function applyLoginSuccess(profile, profileToken, baseUrl) {
    const prev = config.loadConfig();
    const newId = Number(profile?.id) || 0;
    const prevId = Number(prev.profileId) || 0;
    // Старый аккаунт не затираем — кладём в список для быстрой смены
    if (prev.token && prevId > 0 && prevId !== newId) {
      accountsStore.upsertAccount({
        id: prevId,
        login: prev.profileLogin,
        avatar: prev.profileAvatar,
        token: prev.token,
        profileRaw: prev.profileRaw,
      });
    }
    applySessionFields(profile, profileToken);
    if (newId > 0 && profileToken?.token) {
      accountsStore.upsertAccount({
        id: newId,
        login: profile?.login,
        avatar: profile?.avatar,
        token: profileToken.token,
        profileRaw: profile,
      });
    }
    state.anixart = createAnixClient({ baseUrl, token: profileToken.token });
    scheduleFcmSync();
  }

// ——— Auth ———

ipcMain.handle('anix:getAuthStatus', () => {
  const token = config.loadSavedToken();
  return { hasToken: !!token };
});

// Где пользователь остановился в сериях — локально, в userData/watch-progress.json.
let watchProgressStore = null;
ipcMain.handle('anix:watchProgress', (_event, request) => {
  const { app } = require('electron');
  const path = require('path');
  const { createWatchProgressStore, handleWatchProgressRequest } = require('../lib/watch-progress-store');
  watchProgressStore ??= createWatchProgressStore(path.join(app.getPath('userData'), 'watch-progress.json'));
  return handleWatchProgressRequest(watchProgressStore, config.loadConfig().profileId, request);
});


// Лёгкая проверка соединения с API.
// Если токена ещё нет (пользователь не залогинен) — считаем соединение доступным,
// чтобы не блокировать экран логина.
// Если сеть/сервер недоступны — промис отклонится.
loggedHandle('anix:checkConnection', async () => {
  try {
    const token = config.loadSavedToken();
    if (!token) {
      return { ok: true };
    }
    const client = getAnixart();
    await client.endpoints.feed.latest(1);
    return { ok: true };
  } catch (err) {
    handleAnixError(err, 'checkConnection');
  }
});

loggedHandle('anix:login', async (_, username, password) => {
  // Для логина используем отдельный клиент БЕЗ сохранённого токена,
  // чтобы старый токен не перезаписывал учётку.
  const { baseUrl } = config.loadConfig();
  const loginClient = createAnixClient({ baseUrl });
  const res = await loginClient.endpoints.auth.signIn({ login: username, password });
  const code = res?.code;
  const profile = res?.profile;
  const profileToken = res?.profileToken;
  // Log auth result but never the token/password
  logger.info('auth', 'login attempt', { code, profileId: profile?.id, login: profile?.login });
  if (code === DefaultResult.Ok && profileToken?.token) {
    applyLoginSuccess(profile, profileToken, baseUrl);
    logger.info('auth', 'login success', { profileId: profile?.id, login: profile?.login });
    return { success: true };
  }
  logger.warn('auth', 'login failed', { code });
  return { success: false, code };
});

// Вход по QR: ПК показывает QR, телефон с Anixart сканирует и подтверждает PIN-кодом.
loggedHandle('anix:qrLoginStart', async () => {
  const { baseUrl } = config.loadConfig();
  const client = createAnixClient({ baseUrl });
  // anixapi < 0.4.1 не знает auth/qr/*
  if (typeof client.endpoints.auth.qrCreate !== 'function') return { success: false, code: -2 };
  const res = await client.endpoints.auth.qrCreate({ device: qrDeviceName() });
  if (res?.code !== DefaultResult.Ok || !res?.key || !res?.secret) {
    qrLoginSession = null;
    return { success: false, code: res?.code };
  }
  qrLoginSession = { key: res.key, secret: res.secret };
  return {
    success: true,
    key: res.key,
    pin: res.pin ?? null,
    expiresIn: res.expires_in ?? null,
    pollInterval: res.poll_interval ?? null,
  };
});

loggedHandle('anix:qrLoginPoll', async () => {
  const session = qrLoginSession;
  if (!session) return { success: false, code: -1 };
  const { baseUrl } = config.loadConfig();
  const client = createAnixClient({ baseUrl });
  const res = await client.endpoints.auth.qrStatus(session);
  const code = res?.code;
  if (code === DefaultResult.Ok && res?.status === QR_STATUS_CONFIRMED && res?.profileToken?.token) {
    qrLoginSession = null;
    applyLoginSuccess(res.profile, res.profileToken, baseUrl);
    logger.info('auth', 'qr login success', { profileId: res.profile?.id, login: res.profile?.login });
    return { success: true };
  }
  if (code !== DefaultResult.Ok) qrLoginSession = null;
  return {
    success: false,
    code,
    status: res?.status ?? null,
    pin: res?.pin ?? null,
    device: res?.device ?? null,
  };
});

loggedHandle('anix:qrLoginCancel', async () => {
  qrLoginSession = null;
  return { success: true };
});

loggedHandle('anix:signUp', async (_, payload) => {
  const login = String(payload?.login || '').trim();
  const email = String(payload?.email || '').trim();
  const password = String(payload?.password || '');
  if (!login || !email || !password) {
    return { success: false, error: 'fields_required' };
  }
  const { baseUrl } = config.loadConfig();
  const client = createAnixClient({ baseUrl });
  const res = await client.endpoints.auth.signUp({ login, email, password });
  const code = res?.code;
  logger.info('auth', 'signUp attempt', { code, login });
  if (code === DefaultResult.Ok && res?.hash) {
    return {
      success: true,
      needsVerify: true,
      hash: res.hash,
      codeTimestampExpires: res.codeTimestampExpires,
    };
  }
  if (res?.hash) {
    return {
      success: false,
      needsVerify: true,
      code,
      hash: res.hash,
      codeTimestampExpires: res.codeTimestampExpires,
      suggestedLogins: Array.isArray(res.suggested_logins) ? res.suggested_logins : null,
    };
  }
  return {
    success: false,
    code,
    suggestedLogins: Array.isArray(res?.suggested_logins) ? res.suggested_logins : null,
  };
});

loggedHandle('anix:signUpVerify', async (_, payload) => {
  const login = String(payload?.login || '').trim();
  const email = String(payload?.email || '').trim();
  const password = String(payload?.password || '');
  const hash = String(payload?.hash || '');
  const code = Number(payload?.code);
  if (!login || !email || !password || !hash || !Number.isFinite(code)) {
    return { success: false, error: 'fields_required' };
  }
  const { baseUrl } = config.loadConfig();
  const client = createAnixClient({ baseUrl });
  const res = await client.endpoints.auth.verify({ login, email, password, hash, code });
  const resultCode = res?.code;
  logger.info('auth', 'signUp verify', { code: resultCode, login });
  if (resultCode === DefaultResult.Ok) {
    const loginRes = await client.endpoints.auth.signIn({ login, password });
    if (loginRes?.code === DefaultResult.Ok && loginRes?.profileToken?.token) {
      applyLoginSuccess(loginRes.profile, loginRes.profileToken, baseUrl);
      return { success: true };
    }
    return { success: true, needsLogin: true };
  }
  return { success: false, code: resultCode };
});

loggedHandle('anix:signUpResend', async (_, payload) => {
  const login = String(payload?.login || '').trim();
  const email = String(payload?.email || '').trim();
  const password = String(payload?.password || '');
  const hash = String(payload?.hash || '');
  if (!hash) return { success: false, error: 'hash_required' };
  const { baseUrl } = config.loadConfig();
  const client = createAnixClient({ baseUrl });
  const res = await client.endpoints.auth.resend({ login, email, password, hash });
  const code = res?.code;
  logger.info('auth', 'signUp resend', { code });
  if (code === DefaultResult.Ok || res?.hash) {
    return {
      success: true,
      hash: res?.hash || hash,
      codeTimestampExpires: res?.codeTimestampExpires,
    };
  }
  return { success: false, code };
});

loggedHandle('anix:checkLogin', async (_, loginValue) => {
  const login = String(loginValue || '').trim();
  if (!login) return { available: false, code: 2 };
  const { baseUrl } = config.loadConfig();
  const client = createAnixClient({ baseUrl });
  const res = await client.endpoints.auth.checkLogin({ login });
  return {
    available: !!res?.available,
    code: res?.code,
    suggestedLogins: Array.isArray(res?.suggested_logins) ? res.suggested_logins : null,
  };
});

loggedHandle('anix:restore', async (_, dataValue) => {
  const data = String(dataValue || '').trim();
  if (!data) return { success: false, error: 'data_required' };
  const { baseUrl } = config.loadConfig();
  const client = createAnixClient({ baseUrl });
  const res = await client.endpoints.auth.restore({ data });
  const code = res?.code;
  logger.info('auth', 'restore attempt', { code });
  if ((code === DefaultResult.Ok || res?.hash) && res?.hash) {
    return {
      success: true,
      needsVerify: true,
      hash: res.hash,
      codeTimestampExpires: res.codeTimestampExpires,
    };
  }
  return { success: false, code };
});

loggedHandle('anix:restoreVerify', async (_, payload) => {
  const data = String(payload?.data || '').trim();
  const password = String(payload?.password || '');
  const hash = String(payload?.hash || '');
  const code = Number(payload?.code);
  if (!data || !password || !hash || !Number.isFinite(code)) {
    return { success: false, error: 'fields_required' };
  }
  const { baseUrl } = config.loadConfig();
  const client = createAnixClient({ baseUrl });
  const res = await client.endpoints.auth.restoreVerify({ data, password, hash, code });
  const resultCode = res?.code;
  const profile = res?.profile;
  const profileToken = res?.profileToken;
  logger.info('auth', 'restore verify', { code: resultCode, profileId: profile?.id });
  if (resultCode === DefaultResult.Ok && profileToken?.token) {
    applyLoginSuccess(profile, profileToken, baseUrl);
    return { success: true };
  }
  if (resultCode === DefaultResult.Ok) {
    // Фоллбэк: старые ответы без токена
    const loginRes = await client.endpoints.auth.signIn({ login: data, password });
    if (loginRes?.code === DefaultResult.Ok && loginRes?.profileToken?.token) {
      applyLoginSuccess(loginRes.profile, loginRes.profileToken, baseUrl);
      return { success: true };
    }
    return { success: true, needsLogin: true };
  }
  return { success: false, code: resultCode };
});

loggedHandle('anix:restoreResend', async (_, payload) => {
  const data = String(payload?.data || '').trim();
  const password = String(payload?.password || '');
  const hash = String(payload?.hash || '');
  if (!data || !password || !hash) return { success: false, error: 'fields_required' };
  const { baseUrl } = config.loadConfig();
  const client = createAnixClient({ baseUrl });
  const res = await client.endpoints.auth.restoreResend({ data, password, hash });
  const code = res?.code;
  logger.info('auth', 'restore resend', { code });
  if (code === DefaultResult.Ok || res?.hash) {
    return {
      success: true,
      hash: res?.hash || hash,
      codeTimestampExpires: res?.codeTimestampExpires,
    };
  }
  return { success: false, code };
});

loggedHandle('anix:logout', async () => {
  // То же, что «удалить из списка» для активного аккаунта
  const cfg = config.loadConfig();
  const activeId = Number(cfg.profileId) || 0;
  if (!(activeId > 0)) {
    clearActiveSession();
    logger.info('auth', 'logout (no active)');
    return { switched: false, loggedOut: true };
  }
  const { baseUrl } = cfg;
  // Замену выбираем до удаления, а сессию гасим до него же: иначе getAccounts()
  // внутри removeAccount() мигрирует активный аккаунт обратно в список.
  const fallback = accountsStore.pickFallbackAccount(activeId);
  clearActiveSession();
  accountsStore.removeAccount(activeId);
  if (fallback) {
    activateSavedAccount(fallback, baseUrl);
    logger.info('auth', 'logout → switched to other account', { profileId: fallback.id });
    return { switched: true, profileId: fallback.id };
  }
  logger.info('auth', 'logout');
  return { switched: false, loggedOut: true };
});

ipcMain.handle('anix:listAccounts', () => {
  return { accounts: accountsStore.listAccountsPublic() };
});

loggedHandle('anix:switchAccount', async (_, profileId) => {
  const id = Number(profileId);
  const account = accountsStore.findAccount(id);
  if (!account) return { success: false, error: 'not_found' };
  const activeId = Number(config.loadConfig().profileId) || 0;
  if (account.id === activeId) return { success: true, alreadyActive: true };

  // Сохраняем текущий перед сменой (на случай обновлённого токена)
  accountsStore.preserveActiveSession();

  const { baseUrl } = config.loadConfig();
  activateSavedAccount(account, baseUrl);
  logger.info('auth', 'switch account', { profileId: account.id, login: account.login });
  return { success: true, profileId: account.id };
});

loggedHandle('anix:removeAccount', async (_, profileId) => {
  const id = Number(profileId);
  if (!(id > 0)) return { success: false, error: 'bad_id' };
  const cfg = config.loadConfig();
  const activeId = Number(cfg.profileId) || 0;
  const { baseUrl } = cfg;
  const wasActive = id === activeId;
  // Замену — до удаления, сессию гасим до него: getAccounts() мигрирует активный аккаунт в список.
  const fallback = wasActive ? accountsStore.pickFallbackAccount(id) : null;
  if (wasActive) clearActiveSession();
  accountsStore.removeAccount(id);
  if (!wasActive) {
    return { success: true, switched: false };
  }
  if (fallback) {
    activateSavedAccount(fallback, baseUrl);
    logger.info('auth', 'remove active account → switched', { profileId: fallback.id });
    return { success: true, switched: true, profileId: fallback.id };
  }
  logger.info('auth', 'remove active account → logged out');
  return { success: true, switched: false, loggedOut: true };
});

ipcMain.handle('anix:getBaseUrl', () => {
  return config.loadConfig().baseUrl;
});

ipcMain.handle('anix:setBaseUrl', (_, baseUrl) => {
  if (typeof baseUrl !== 'string' || !baseUrl) return;
  config.saveConfig({ baseUrl });
  state.anixart = null;
  return undefined;
});

// Пинг произвольного эндпоинта без изменения глобального baseUrl и без оффлайн‑экрана.
ipcMain.handle('anix:pingBaseUrl', async (_, baseUrl) => {
  if (typeof baseUrl !== 'string' || !baseUrl) return { ok: false, latencyMs: null };
  if (baseUrl.includes('.invalid')) return { ok: false, latencyMs: null };
  try {
    const started = Date.now();
    // Без failover — иначе мёртвый primary будет «зелёным» через прокси
    const client = createAnixClient({ baseUrl, token: undefined });
    await client.endpoints.feed.latest(1);
    return { ok: true, latencyMs: Date.now() - started };
  } catch (err) {
    // Здесь намеренно НЕ вызываем handleAnixError, чтобы не включать глобальный оффлайн‑режим
    // при проверке альтернативных эндпоинтов.
    appendLog('endpoint_ping', { baseUrl, error: String(err) });
    return { ok: false, latencyMs: null };
  }
});

ipcMain.handle('anix:endpointGeo', async (_, baseUrl) => {
  if (typeof baseUrl !== 'string' || !baseUrl) {
    return { countryCode: null, countryName: null, ip: null };
  }
  try {
    const { resolveEndpointGeo } = require('../lib/endpoint-geo');
    return await resolveEndpointGeo(baseUrl);
  } catch (err) {
    appendLog('endpoint_geo', { baseUrl, error: String(err) });
    return { countryCode: null, countryName: null, ip: null };
  }
});

// Тестовый метод для проверки оффлайн‑экрана из renderer (dev).
ipcMain.handle('anix:testOffline', async () => {
  const err = new Error('TypeError: fetch failed (test)');
  (err).code = 'ENOTFOUND';
  handleAnixError(err, 'testOffline');
});

ipcMain.handle('app:getDeviceId', () => {
  return config.getOrCreateDeviceId();
});

ipcMain.handle('anix:selfProfile', async () => {
  const cfg = config.loadConfig();
  const { profileLogin, profileAvatar, profileRaw } = cfg;
  const profileId = cfg.profileId || (profileRaw && profileRaw.id) || null;
  appendLog('profile', { event: 'selfProfile_start', profileId, hasRaw: !!profileRaw, hasLogin: !!profileLogin });

  // Если есть profileId — всегда пробуем свежий запрос для полных данных
  if (profileId) {
    try {
      const client = getAnixart();
      const data = await client.endpoints.profile.info(profileId);
      if (data && data.is_my_profile === false) {
        appendLog('profile', { event: 'selfProfile_mismatch', savedProfileId: profileId });
        config.saveConfig({ profileId: null, profileLogin: null, profileAvatar: null, profileRaw: null });
        return { profile: null, session_mismatch: true };
      }
      if (data && data.profile) {
        appendLog('profile', { event: 'selfProfile_ok', profileId });
        const p = data.profile;
        const login = p.login ?? p.nickname ?? null;
        const avatar = p.avatar ?? null;
        config.saveConfig({
          profileLogin: login,
          profileAvatar: avatar,
          profileRaw: p,
        });
        try {
          const token = typeof cfg.token === 'string' ? cfg.token : '';
          const id = Number(p.id ?? profileId) || 0;
          if (id > 0 && token) {
            accountsStore.upsertAccount({
              id,
              login,
              avatar,
              token,
              profileRaw: p,
            });
          }
        } catch {
          /* ignore */
        }
        return data;
      }
    } catch (err) {
      appendLog('profile', { event: 'selfProfile_api_error', profileId, error: String(err) });
      handleAnixError(err, 'selfProfile');
    }
  }

  // Фоллбэк: кэшированный profileRaw
  if (profileRaw) {
    appendLog('profile', { event: 'selfProfile_cached_fallback', profileId });
    return { code: 0, profile: profileRaw, is_my_profile: true };
  }

  // Последний фоллбэк: базовые данные
  if (profileLogin || profileAvatar) {
    return {
      profile: { id: profileId || null, login: profileLogin || '', avatar: profileAvatar || '' },
      is_my_profile: true,
    };
  }

  appendLog('profile', { event: 'selfProfile_no_data' });
  return null;
});

}

module.exports = { register };
