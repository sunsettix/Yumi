/**
 * Пишет electron/lib/env.generated.js: собранное приложение не видит .env и переменные CI.
 * Ничего не требует. Без FIREBASE_API_KEY в файл попадает пустая строка, и приложение
 * берёт публичный ключ Anixart из electron/lib/anixart-firebase.js.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { applyDotEnv } = require('../electron/lib/load-dotenv');

// Только окружение и .env: старый env.generated.js не должен переносить ключ в новую сборку.
applyDotEnv();

const firebaseKey = String(process.env.FIREBASE_API_KEY || '').trim();

const dest = path.join(__dirname, '..', 'electron', 'lib', 'env.generated.js');
const body =
  `'use strict';\n`
  + `module.exports = ${JSON.stringify({ FIREBASE_API_KEY: firebaseKey }, null, 2)};\n`;
fs.writeFileSync(dest, body, 'utf8');
console.log(`env.generated.js записан (FIREBASE_API_KEY: ${firebaseKey ? 'задан' : 'пусто'})`);
