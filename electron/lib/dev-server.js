'use strict';

/** Vite dev server origin for Electron windows. */
function getDevServerOrigin() {
  const port = process.env.ANIXAPP_DEV_PORT
    || '5173';
  return `http://127.0.0.1:${port}`;
}

function getDevServerPort() {
  const raw = process.env.ANIXAPP_DEV_PORT
    || '5173';
  return Number(raw) || 5173;
}

module.exports = { getDevServerOrigin, getDevServerPort };
