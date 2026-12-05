/**
 * Рендерит public/logo/yumi-mark.svg в PNG-иконки приложения через офскрин-окно Electron.
 * Запуск: npx electron scripts/render-icon.js, затем npm run build:icon (icon.ico из 512x512.png).
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { app, BrowserWindow } = require('electron');

const logoDir = path.join(__dirname, '..', 'public', 'logo');
const markSvg = fs.readFileSync(path.join(logoDir, 'yumi-mark.svg'), 'utf8');

/** Монохромный знак для строки меню macOS: чёрный по прозрачному, система сама перекрашивает. */
const traySvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <path d="M118 112 L256 272 L394 112 M256 272 V408" fill="none" stroke="#000" stroke-width="84" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

const TARGETS = [
  { file: '512x512.png', size: 512, svg: markSvg },
  { file: '256x256.png', size: 256, svg: markSvg },
  { file: '100x100.png', size: 100, svg: markSvg },
  // Сетка Apple: знак 824 из 1024, остальное — прозрачные поля.
  { file: 'icon-mac.png', size: 1024, svg: markSvg, inset: 100 },
  { file: 'trayTemplate.png', size: 16, svg: traySvg },
  { file: 'trayTemplate@2x.png', size: 32, svg: traySvg },
];

const CANVAS = 1024;

function pageHtml(svg, size, inset) {
  const src = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
  const inner = size - inset * 2;
  return `<!DOCTYPE html><html><head><style>
    html, body { margin: 0; padding: 0; background: transparent; overflow: hidden; }
    img { position: absolute; left: ${inset}px; top: ${inset}px; width: ${inner}px; height: ${inner}px; }
  </style></head><body><img src="${src}"></body></html>`;
}

async function render(win, target) {
  const inset = target.inset || 0;
  const html = pageHtml(target.svg, target.size, inset);
  await win.loadURL(`data:text/html;base64,${Buffer.from(html).toString('base64')}`);
  await win.webContents.executeJavaScript(
    'new Promise((r) => { const i = document.querySelector("img"); if (i.complete) r(); else i.onload = r; })',
  );
  await new Promise((r) => setTimeout(r, 150));
  let image = await win.webContents.capturePage({ x: 0, y: 0, width: target.size, height: target.size });
  const { width } = image.getSize();
  if (width !== target.size) {
    image = image.resize({ width: target.size, height: target.size, quality: 'best' });
  }
  fs.writeFileSync(path.join(logoDir, target.file), image.toPNG());
  console.log(`${target.file} ${target.size}×${target.size}`);
}

app.disableHardwareAcceleration();

app.whenReady().then(async () => {
  const win = new BrowserWindow({
    width: CANVAS,
    height: CANVAS,
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    useContentSize: true,
    webPreferences: { offscreen: true },
  });
  win.webContents.setFrameRate(10);
  try {
    for (const target of TARGETS) {
      await render(win, target);
    }
  } catch (err) {
    console.error('render-icon:', err);
    process.exitCode = 1;
  } finally {
    win.destroy();
    app.quit();
  }
});
