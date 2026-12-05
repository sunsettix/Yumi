# Yumi — этап 0: чистка и брендинг. План реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Превратить исходники AnixApp в Yumi: только ПК, без платного, рекламы, ИИ, совместного просмотра и сервера автора; своё имя, иконка, обновления с `sunsettix/yumi`. Всё, что работает через Anixart, продолжает работать.

**Architecture:** Удаляем модули целиком и вычищаем точки подключения: маршруты в `src/App.svelte`, каркас (`src/layout/Layout.svelte`), IPC-каналы (`electron/preload.js`, `electron/ipc/*`, `electron/anix-bridge-core.js`), типы (`src/types/*.d.ts`). Там, где сервер автора давал полезную функцию, ставим локальную замену с тем же интерфейсом: позиции просмотра хранятся в JSON в userData, видео резолвится только локально, обновления идут через GitHub. Визуал этап 0 не трогает (это этап 1).

**Tech Stack:** Electron 45, Svelte 5 + TypeScript, Vite, SCSS, yarn v1, `node:test` (Node 24).

**Spec:** `docs/superpowers/specs/2026-12-05-yumi-design.md`. Этот план реализует §5.1–5.3 и §6 «Этап 0».

## Global Constraints

- LICENSE не меняется. Строка `Required Notice: Copyright Maks1mio (https://github.com/Maks1mio/anixapp)` дословно присутствует в LICENSE и README.
- Ни одного запроса к `*.anixapp.com`. Токен Anixart не уходит никуда, кроме API Anixart.
- Коммиты от `sunsettix <sunsettix@users.noreply.github.com>` (уже задано в локальном git-конфиге). **Никаких** `Co-Authored-By: Claude` и строк «Generated with Claude Code».
- Пакетный менеджер — yarn v1 через `npx --yes yarn@1.22.22 …`. `yarn.lock` не перегенерировать другим менеджером.
- Внутренние имена не переименовываем: `window.anixApi`, IPC-каналы `anix:*`, файлы `anix-*`, ключи localStorage `anixapp.*`. Переименовывается только видимое пользователю.
- Режим разработки в браузере (`yarn dev` + `vite/anix-web-bridge-plugin.mjs`) **остаётся**: только для разработки, через него делаются смоук-проверки во встроенном браузере. Веб-версией для пользователей он не является.
- `electron/assets/adblock.txt` **остаётся**: он режет рекламу внутри сторонних плееров, это польза для пользователя, а не наша реклама.
- Визуал, темы и светлая тема в этапе 0 не трогаются: их удаляет и заменяет план этапа 1. Маршрут `/overview` остаётся до этапа 1, пропадают только оверрайды из админки.
- Claude не входит в аккаунт владельца и не вводит его пароль. Проверку входа по логину и паролю делает владелец.
- Конфиги сборки под Linux и macOS остаются (меняется только брендинг), но не проверяются.

## Review Focus

1. **Каждый источник видео (Kodik, Sibnet, Collaps, AniLibria, Alloha) по-прежнему резолвится** после отключения резолва через anixback. Раньше не-Kodik источники сначала шли на сервер автора. Ожидание: прямая ссылка из локального резолвера. Проверка — задача 6, шаг «probe».
2. **Файл позиций просмотра повреждён, отсутствует или каталога нет.** Приложение не падает, прогресс пустой, следующая запись чинит файл. Тесты — задача 5.
3. **Окно плеера закрывается сразу после сохранения позиции.** Последняя позиция не теряется: запись синхронная и атомарная. Тест «новый экземпляр стора читает только что записанное» — задача 5.
4. **Репозитория `sunsettix/yumi` ещё нет, в нём нет релизов, или GitHub отвечает 403 по лимиту.** Проверка обновлений тихо отвечает «обновлений нет», без тоста с ошибкой. Проверка — задача 7.
5. **Первый запуск с чистой папкой данных Yumi** (и устаревшие ключи вроде `anixbackEndpoint` в старом конфиге dev-моста). Открывается экран входа, ошибок нет. Проверка — задача 9.

---

### Task 1: Базовая линия и первый коммит

**Files:**
- Create: `docs/superpowers/baseline-stage0.md`

**Interfaces:**
- Produces: зафиксированные числа «до» (ошибки `svelte-check`, результат `vite build`, результат `node --test`), с которыми сравниваются все следующие задачи.

- [ ] **Step 1: Установить зависимости**

Run (PowerShell): `$env:PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD='1'; npx --yes yarn@1.22.22 install --frozen-lockfile`
Expected: `Done in …`, папка `node_modules` создана.

- [ ] **Step 2: Снять базовые показатели**

Run: `npx svelte-check --tsconfig ./tsconfig.json --output human | Select-Object -Last 3`, затем `npx vite build`, затем `node --test electron/lib/__tests__/`.
Expected: три результата записаны в `docs/superpowers/baseline-stage0.md` (число ошибок и предупреждений svelte-check, «built in …» или ошибка vite, pass/fail тестов). Ошибки «до» не чинятся, только фиксируются.

- [ ] **Step 3: Первый коммит**

```bash
git add -A
git commit -m "chore: импорт исходников AnixApp 0.1.68 (PolyForm Noncommercial, © Maks1mio) и дизайн-документ Yumi"
```

---

### Task 2: Удалить телефон и TV

**Files:**
- Delete: `android/`, `android-mobile/`, `capacitor.config.ts`, `deploy/`, `.github/workflows/release-android.yml`
- Delete: `src/tv/`, `src/components/tv/`, все `src/views/*.tv.svelte`, `src/views/Watch.tv/`, `src/views/Watch.mobile/`, `src/views/TvFallback.svelte`, `src/views/TvPairPage.svelte`, `src/views/MobileDownloads.svelte`, `src/views/MobileFeedCompose.svelte`
- Delete: `src/layout/Mobile*.svelte` (Dock, Layout, PullRefresh, QrSignIn, Rail, Search, Settings, Support, UpdatePage), `src/layout/TvLayout.svelte`
- Delete: `src/platform/` (mobile.ts, mobile-back.ts, tv.ts), `src/services/tv-navigation.ts`, `tv-release-transition.ts`, `tv-lan-login.ts`, `tv-pair-login.ts`, `src/constants/tv-bridge.ts`, `src/stores/mobile-*.ts`, `src/utils/mobile-download-actions.ts`, `src/actions/tv*.ts`
- Delete: `src/native/*` **кроме** `src/native/anix-errors.ts` (его импортируют общие компоненты)
- Delete: `src/styles/tv.scss`, `tv-pages.scss`, `fonts-tv.scss`, `mobile-*.scss`, `_mobile-tokens.scss`
- Delete: `scripts/build-android-*.mjs`, `android-sdk-env.mjs`, `setup-android-tv-emu.mjs`, `run-android-tv-emu.mjs`, `emu-live.mjs`, `live.mjs`, `tv-bridge-server.mjs`, `tv-live-url.mjs`, `deploy-tv-to-server.ps1`; `electron/ipc/tv-lan-login.js`
- Modify: `src/main.ts`, `src/App.svelte`, `src/services/anix-api-web.ts` (оставить только `invoke` через `/__anix/invoke` для браузерного dev-режима, без native и OAuth), `vite.config.mts` (ветки `VITE_TV_MODE`, алиас `form-data-stub`, если он только для Capacitor), `vite/anix-web-bridge-plugin.mjs` (убрать `/__anix/pair/*`), `electron/main.js` и `electron/windows/*` (ветки `ANIXAPP_TV`), `package.json`
- Modify: каждый общий файл с `isMobileMode()` / `isTvMode()` (около 45 и 29 файлов, список выдаёт `rg -l "isMobileMode|isTvMode" src`). Условие заменяется на `false`, мёртвая ветка удаляется целиком, вместе с импортами, которые остались без использования.

**Interfaces:**
- Produces: в `src/` больше нет понятий «телефон» и «TV». Следующие задачи могут считать, что путь кода всегда десктопный.

- [ ] **Step 1: Удалить файлы и папки из списка Delete**

- [ ] **Step 2: Вычистить ветки и импорты в общих файлах, `main.ts`, `App.svelte`, electron и vite**

В `package.json`: убрать скрипты `dev:tv`, `electron:dev-tv`, `build:tv:vite`, `build:tv:web`, `tv:bridge`, `deploy:tv`, `build:android-tv`, `build:android-mobile`, `emu:tv:setup`, `emu:tv`, `live` и зависимости `@capacitor/app`, `@capacitor/core`, `@capacitor/android`, `@capacitor/cli`. Затем `npx --yes yarn@1.22.22 install`, чтобы обновить `yarn.lock`.

- [ ] **Step 3: Проверка — следов нет**

Run: `rg -l "isMobileMode|isTvMode|platform/mobile|platform/tv|@capacitor|VITE_TV_MODE|ANIXAPP_TV|tv-navigation|anix-api-native" src electron vite scripts vite.config.mts package.json`
Expected: пустой вывод.

- [ ] **Step 4: Проверка — сборка и тесты**

Run: `npx svelte-check --tsconfig ./tsconfig.json`, `npx vite build`, `node --test electron/lib/__tests__/`
Expected: ошибок svelte-check не больше базовой линии, vite build проходит, тесты как в базовой линии.

- [ ] **Step 5: Смоук в браузерном dev-режиме**

Run: `npx --yes yarn@1.22.22 dev`, открыть `http://127.0.0.1:5173` во встроенном браузере.
Expected: открывается экран входа или главная, в консоли нет ошибок импорта.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "chore: удалить версии для телефона и TV"
```

---

### Task 3: Удалить платное, значки, рекламу, админку и демо-страницы

**Files:**
- Delete: `src/components/SupportModal.svelte`, `SupportPromo.svelte`, `AnixappTermsModal.svelte`, `AppBadges.svelte`, `ProfilePanelBadgesView.svelte`, `BadgeTip.svelte` (если используется только значками), `src/components/profile-badges/`, `src/stores/support-promo.ts`, `badge-events.ts`, `admin.ts`, `src/utils/support-tiers.ts`, `src/services/badges-api.ts`, `admin-api.ts`, `overview-admin-api.ts`, `overview-overrides.ts`, `src/assets/media/Teer 1.png`, `Teer 2.png`, `Teer 3.png`
- Delete: `src/services/ads-api.ts`, `src/ads-embed/`, `scripts/build-ads-embed.mjs`, `src/components/uikit-v2/UiV2CrtAdBanner.svelte`, `UiV2VpnCrtBanner.svelte`, `AdDesignCanvas.svelte`, `AdFigmaEditor.svelte`, `src/utils/vpnSponsorBanner.ts`, `vpnBannerIcons.ts`, `crtScreen.ts`, `adDesignDoc.ts`, `adDesignMotion.ts`, `adLayerShaders.ts`, `composeAdDesign.ts`
- Delete: `src/views/Admin/`, `overview-video-editor.html`, `src/overview-video-editor-main.ts`, `src/styles/overview-video-editor.scss`
- Delete: `src/views/Uikit.svelte`, `src/views/UikitV2.svelte`, `src/components/DevPagesPanel.svelte`
- Modify: `src/App.svelte` (маршруты `/admin`, `/admin/panel`, `/uikit`, `/uikit-v2`, монтирование `SupportModal` и `SupportPromo`), `src/layout/Layout.svelte`, `src/components/SidebarNavigation.svelte`, `SidebarNavRail.svelte` (ссылка `.sidebar__link--support`), `SettingsModal.svelte`, `ProfilePanelBlock.svelte`, `NotificationsModal.svelte`, `uikit-v2/UiV2EndpointSelect.svelte`, `uikit-v2/UiV2Tooltip.svelte`, `src/utils/profile.ts`, `src/views/Settings/pages/AboutPage.svelte`, `src/views/Overview.svelte`, `src/components/overview/OverviewSteamCarousel.svelte` (без оверрайдов, только данные Anixart), стили `layout.scss` и `profile-panel.scss` (блоки support и badge), 15 файлов с `<AppBadges>` (список — `rg -l AppBadges src`: значок просто убирается из разметки), `vite.config.mts` (входы `overview-video-editor`), `package.json` (скрипт `build:ads-embed`)

**Interfaces:**
- Consumes: ничего из задачи 2, кроме того, что мобильных веток уже нет.
- Produces: в UI нет пунктов «Поддержать», Anix+, значков, баннеров и админки.

- [ ] **Step 1: Удалить файлы из списка Delete**
- [ ] **Step 2: Вычистить точки подключения из списка Modify**
- [ ] **Step 3: Проверка — следов нет**

Run: `rg -n -i "anix\+|support-promo|SupportModal|SupportPromo|badges-api|AppBadges|badge-events|ads-api|VpnCrt|CrtAd|AdDesign|AdFigma|vpnSponsor|67vpn|admin-api|overview-admin|overview-overrides|/admin|Uikit|DevPagesPanel|Teer " src electron vite.config.mts package.json *.html`
Expected: пустой вывод.

- [ ] **Step 4: Проверка — сборка и тесты** (как в задаче 2, шаг 4)
- [ ] **Step 5: Смоук.** В dev-режиме открыть главную, тайтл, профиль, настройки. Expected: нигде нет кнопки «Поддержать», значков и баннеров, в консоли нет ошибок.
- [ ] **Step 6: Commit** — `git commit -am "chore: удалить Anix+, значки, рекламу и админку"` (сначала `git add -A`)

---

### Task 4: Удалить ИИ-агента, поддержку, чат объявлений и совместный просмотр

**Files:**
- Delete: `src/views/Agent/`, `src/services/agent-api.ts`, `agent-client-tools.ts`, `agent-profile.ts`, `support-api.ts`, `src/stores/support-inbox.ts`, `electron/lib/anixapp-agent.js`
- Delete: `src/views/AnnouncementChat/`, `src/services/announcements.ts`, `src/components/AnnouncementBanner.svelte`
- Delete: `src/fluo/`, `src/views/Fluo/`, `src/components/FluoCreateRoomModal.svelte`, `LobbyNowWatching.svelte`, `LobbyVoteNotification.svelte`, `src/views/Watch/shells/LobbyShell.svelte`, `src/views/Watch/_useLobby.svelte.ts`, `src/views/Watch/components/LobbyActionLogPanel.svelte`, `src/services/lobby-action-log.ts`, `src/styles/lobby-modal.scss`, `lobby-vote.scss`
- Modify: `src/main.ts` (`installWindowFluo`, импорт `lobby-action-log`), `src/App.svelte` (маршруты `/agent`, `/fluo`, страница объявления), `src/views/Home.svelte` (баннер объявлений), `src/layout/Layout.svelte` и `SidebarNavRail.svelte` (support-inbox), `src/views/Watch/page.svelte` (остаётся только `SoloShell`, ветки лобби удаляются), `electron/preload.js`, `electron/ipc/auth.js`, `electron/anix-bridge-core.js` (канал `anix:agentSession`), `electron/discord-rpc.js` (party, join, приглашения в комнату), `src/types/*.d.ts`

**Interfaces:**
- Produces: плеер работает только в одиночном режиме (`SoloShell`). Discord-статус без кнопок «Присоединиться».

- [ ] **Step 1: Удалить файлы из списка Delete**
- [ ] **Step 2: Вычистить точки подключения**
- [ ] **Step 3: Проверка — следов нет**

Run: `rg -n "views/Agent|agent-api|agent-client-tools|agent-profile|anixapp-agent|agentSession|support-api|support-inbox|AnnouncementChat|announcements|AnnouncementBanner|fluo|Fluo|Lobby|lobby" src electron vite.config.mts`
Expected: пустой вывод.

- [ ] **Step 4: Проверка — сборка и тесты** (как в задаче 2, шаг 4)
- [ ] **Step 5: Смоук.** В dev-режиме открыть тайтл и запустить серию. Expected: видео играет, переключение серии и озвучки работает, следующая серия запускается.
- [ ] **Step 6: Commit** — `"chore: удалить ИИ-агента, поддержку, чат объявлений и совместный просмотр"`

---

### Task 5: Локальное хранение позиций просмотра

**Files:**
- Create: `electron/lib/watch-progress-store.js`
- Test: `electron/lib/__tests__/watch-progress-store.test.js`
- Modify: `electron/ipc/auth.js` (обработчик `anix:watchProgress`), `electron/anix-bridge-core.js` (тот же канал в dev-мосте), `src/services/watch-progress.ts`, `electron/preload.js` и `src/types/*.d.ts` (у запроса больше нет поля `origin`)
- Delete: `electron/lib/anixapp-watch-progress.js`

**Interfaces:**
- Produces (CommonJS, `electron/lib/watch-progress-store.js`):
  - `createWatchProgressStore(filePath: string): WatchProgressStore`
  - `store.get(profileId: number | null, query: { release_id: number, episode?: number }): { ok: true, items: WatchProgress[] } | { ok: false, status: number, error: string }`. Items отсортированы по `updated_at` от новых к старым.
  - `store.put(profileId: number | null, body: WatchProgress): { ok: true } | { ok: false, status: number, error: string }`. Перезаписывает запись (профиль, релиз, `episode_position`) и ставит `updated_at = new Date().toISOString()`.
  - `WatchProgress` — тот же тип, что в `src/services/watch-progress.ts` (`release_id`, `episode_position`, `position_sec`, `duration_sec`, `source_id`, `source_name`, `dubber_id`, `dubber_name`, `updated_at?`).
- Produces (IPC): `anix:watchProgress` принимает `{ method: 'GET' | 'PUT', query?: { release_id, episode? }, body?: WatchProgress }`, профиль берётся из `config.loadConfig().profileId`. Файл: `path.join(app.getPath('userData'), 'watch-progress.json')`, в dev-мосте — `path.join(userDataPath, 'watch-progress.json')`.
- Renderer: `fetchWatchProgress`, `saveWatchProgress`, `isResumable`, `isWatchFinished` в `src/services/watch-progress.ts` сохраняют свои сигнатуры. Потребители (`HomeContinueWatching`, `WatchModal`, `watch-continue.ts`, `_useWatchResume.svelte.ts`) не меняются.

- [ ] **Step 1: Написать падающие тесты** (`node:test` + `node:assert/strict`, каждый тест во временной папке `fs.mkdtempSync`)

```js
// put → get: запись видна, updated_at — ISO-строка, items по релизу новые сверху
// p(ep) = { release_id: 42, episode_position: ep, position_sec: 300, duration_sec: 1400,
//           source_id: 1, source_name: 'Kodik', dubber_id: 7, dubber_name: 'AniLibria' }
test('put then get returns items newest first', …)        // put p(1), потом p(2) → items[0].episode_position === 2, items.length === 2
test('get with episode filters to that episode', …)       // get({release_id:42, episode:1}) → items.length === 1
test('put same episode overwrites', …)                    // put p(1) дважды с position_sec 300 и 900 → одна запись, position_sec === 900
test('profiles are isolated', …)                          // put(1, p(1)); get(2, …) → { ok: true, items: [] }
test('no profile → 401', …)                               // put(null, p(1)) → { ok: false, status: 401 }; get(null, …) → status 401
test('invalid body → 400 and nothing written', …)         // release_id 0, position_sec NaN, duration_sec -1 → status 400; файл не создан
test('new store instance reads persisted data', …)        // put в store A; createWatchProgressStore(тот же путь).get → запись есть
test('corrupted file → empty, next put repairs', …)       // writeFileSync(file, '{not json'); get → { ok: true, items: [] }; put → JSON.parse(файл) не бросает
test('missing directory is created on put', …)            // путь в несуществующей вложенной папке; put → ok, файл существует
```

- [ ] **Step 2: Убедиться, что тесты падают**

Run: `node --test electron/lib/__tests__/watch-progress-store.test.js`
Expected: FAIL, `Cannot find module '../watch-progress-store'`.

- [ ] **Step 3: Реализовать `createWatchProgressStore` в `electron/lib/watch-progress-store.js`**

Формат файла: `{ "version": 1, "profiles": { "<profileId>": { "<releaseId>": { "<episode_position>": WatchProgress } } } }`. Чтение ленивое (один раз), битый или отсутствующий файл = пустые данные. Запись синхронная и атомарная: `fs.mkdirSync(dir, { recursive: true })`, `writeFileSync(file + '.tmp')`, `renameSync`. Валидация: `release_id` — целое > 0, `episode_position` — конечное ≥ 0, `position_sec` и `duration_sec` — конечные ≥ 0.

- [ ] **Step 4: Тесты проходят**

Run: `node --test electron/lib/__tests__/watch-progress-store.test.js`
Expected: PASS, 9 тестов.

- [ ] **Step 5: Подключить стор к IPC и рендереру, удалить `anixapp-watch-progress.js`**

В `src/services/watch-progress.ts` функция `send(method, extra)` зовёт `window.anixApi?.client?.watchProgress?.({ method, ...extra })` напрямую, без `whenAnixbackEndpointReady`.

- [ ] **Step 6: Проверка — сборка, все тесты и смоук**

Run: `npx svelte-check --tsconfig ./tsconfig.json`, `npx vite build`, `node --test electron/lib/__tests__/`
Smoke (dev-режим, владелец вошёл в аккаунт): посмотреть серию около минуты, закрыть плеер, открыть тайтл снова. Expected: предлагается продолжить с сохранённого места, в «Продолжить просмотр» есть прогресс-бар, файл `watch-progress.json` создан.

- [ ] **Step 7: Commit** — `"feat: хранить позиции просмотра локально вместо сервера автора"`

---

### Task 6: Отрезать остальной сервер автора

**Files:**
- Delete: `src/services/app-presence.ts`, `electron/lib/anixapp-presence.js`, `src/services/catalog-search.ts`, `hidden-releases.ts`, `release-media.ts`, `stream-resolve.ts`, `electron/lib/stream-resolve-remote.js`, `electron/lib/anixart-proxy-auth.js`, `src/native/api-failover.ts` (если остался после задачи 2), `src/services/anixback-endpoint.ts`, `src/constants/anixbackEndpoints.ts`, `src/views/Settings/pages/DeveloperAnixbackSection.svelte`
- Modify (presence): `src/App.svelte`, каналы `anix:appPresence` в `electron/preload.js`, `electron/ipc/auth.js`, `electron/anix-bridge-core.js`, типы
- Modify (поиск): `src/views/Search.svelte`, `src/views/Popular.svelte`, `src/components/collections/CollectionReleaseSearch.svelte` — только поиск и списки Anixart (их запасной путь уже есть в этих файлах). Режим «по статистике AnixApp» в Popular удаляется.
- Modify: `src/components/ReleaseCardUiV2.svelte` (без отметки «скрыт»), `src/components/WatchModal.svelte` и `src/views/Release/page.svelte` (без кадров серий)
- Modify (видео): `electron/services/media.js` — обработчик `anix:getDirectVideoLink` возвращает `getDirectVideoLink(url)` (локальный резолвер для всех хостов), то же для обновления ссылки при загрузке (около строки 69); `electron/anix-bridge-core.js` без `resolveViaAnixback`
- Modify (прокси): `electron/main.js` (вызов `installAnixartProxyFetchAuth`), `electron/lib/constants.js` и `src/constants/apiEndpoints.ts` (`BACKUP_API_PROXY`), `electron/lib/backup-proxy.js` (без перехода на прокси автора, переключение между зеркалами Anixart остаётся), `electron/cdn-proxy.js` (без `fetchCdnAssetViaRelay`, только прямой CDN), `electron/lib/config-store.js`, `electron/lib/endpoint-geo.js`, `src/utils/endpointCountry.ts` (запись `api.anixapp.com`), `src/components/uikit-v2/UiV2EndpointSelect.svelte` (вариант с прокси)
- Modify (endpoint): `src/App.svelte` (`initAnixbackEndpoint`), `src/views/Settings/pages/DeveloperPage.svelte`, `electron/preload.js` и `src/types/electron.d.ts` (`getAnixbackEndpoint`, `setAnixbackEndpoint`, `fetchReleaseGeoBypass`) и их ipc-обработчики, `src/utils/notification-format.ts`, `src/stores/device-notifications.ts` (картинка-образец — локальный `public/logo/256x256.png`), `vite/anix-web-bridge-plugin.mjs` (прокси `/__anixback`), `vite.config.mts`, `.env.example` (оставить только `VITE_GIPHY_API_KEY` и `FIREBASE_API_KEY`)
- Modify: `src/views/Login.svelte` — удалить QR через `tv.anixapp.com`, QR через Anixart (`anixartQrLoginSvg`) оставить; `src/views/Watch/_utils.ts` (TV-ветка `api.anixapp.com/tv/media`); `electron/session-diagnostics.js`, `electron/anix-legacy-endpoints.js`, `src/native/legacy-endpoints.ts` (упоминания прокси)

**Interfaces:**
- Consumes: задача 5 (позиции уже локальные).
- Produces: `anix:getDirectVideoLink(embedUrl)` имеет ту же форму ответа (`directUrl`, `quality`, `qualityMap`, `downloadHeaders`, `skip`, `error`), но считается только локально.

- [ ] **Step 1: Удалить файлы из списка Delete и вычистить точки подключения**
- [ ] **Step 2: Проверка — следов нет**

Run: `rg -n "anixapp\.com|anixback|8787|ANIXBACK|BACKUP_API_PROXY|proxy-key|ProxyAppKey|appPresence|catalog-search|hidden-releases|release-media|stream-resolve|resolveViaAnixback" src electron vite scripts vite.config.mts .env.example`
Expected: пустой вывод.

- [ ] **Step 3: Probe источников (Review Focus 1)**

Run: `node scripts/probe-release-playback.mjs 17419`, затем то же для 2–3 релизов, у которых есть Sibnet, Collaps или AniLibria (id выбрать на странице тайтла в dev-режиме по списку источников).
Expected: для каждого источника выводится прямая ссылка (не `null`). Если какой-то источник раньше работал только через сервер автора и теперь не резолвится, это фиксируется в отчёте задачи как известное ограничение, а не прячется.

- [ ] **Step 4: Проверка — сборка, тесты, смоук**

Run: `npx svelte-check --tsconfig ./tsconfig.json`, `npx vite build`, `node --test electron/lib/__tests__/`
Smoke: поиск находит тайтл, постеры грузятся, серия играет минимум из двух разных источников.

- [ ] **Step 5: Сетевая проверка.** В dev-режиме пройти главная → поиск → тайтл → плеер, затем `read_network_requests` с фильтром `anixapp`. Expected: ни одного запроса.
- [ ] **Step 6: Commit** — `"chore: убрать все обращения к серверу автора"`

---

### Task 7: Обновления через GitHub `sunsettix/yumi` и константы бренда

**Files:**
- Create: `electron/lib/brand.js`, `src/constants/brand.ts`
- Modify: `electron/services/updater.js`, `src/services/update-checker.ts`, `src/views/Settings/pages/UpdatePage.svelte`, `src/components/TitleBar.svelte`, `src/views/Login.svelte`, `src/types/electron.d.ts`

**Interfaces:**
- Produces `electron/lib/brand.js`:

```js
module.exports = {
  APP_NAME: 'Yumi',
  APP_ID: 'io.github.sunsettix.yumi',
  GITHUB_REPO: 'sunsettix/yumi',
  GITHUB_URL: 'https://github.com/sunsettix/yumi',
  ORIGINAL_URL: 'https://github.com/Maks1mio/anixapp',
  DISCORD_CLIENT_ID: '', // заполняет владелец после создания приложения в Discord Developer Portal
};
```

- Produces `src/constants/brand.ts`: `APP_NAME = 'Yumi'`, `GITHUB_URL`, `GITHUB_ISSUES_URL = GITHUB_URL + '/issues'`, `ORIGINAL_URL`, `ORIGINAL_AUTHOR = 'Maks1mio'`, `LICENSE_NAME = 'PolyForm Noncommercial 1.0.0'`.
- `update-checker.ts` экспортирует только `UpdateInfo`, `AppReleaseInfo`, `UpdateChannel = 'stable'`, `checkForUpdate`, `listStableReleases`, `listChannelReleases` (только stable).

- [ ] **Step 1: Создать константы бренда**
- [ ] **Step 2: В `updater.js` все пути `/repos/Anixapp-Community/anixapp…` заменить на `` `/repos/${GITHUB_REPO}…` ``, запасной `html_url` — на `${GITHUB_URL}/releases`, flatpak-фолбэк `com.anixapp.client` — на `APP_ID`**
- [ ] **Step 3: Удалить бета-канал** (`listBetaReleases`, `isBetaChannelSupported`, `uploadBetaBuild`, `deleteBetaBuild`, `isFounderProfile`, `BetaApiRow`) и переключатель канала в `UpdatePage.svelte`
- [ ] **Step 4: Проверка — следов нет**

Run: `rg -n "Anixapp-Community|app-updates/beta|isFounderProfile|listBetaReleases" src electron`
Expected: пустой вывод.

- [ ] **Step 5: Проверка Review Focus 4.** Пока репозитория `sunsettix/yumi` нет, в dev-режиме открыть «Настройки → Обновления» и нажать «Проверить». Expected: «Обновлений нет» (или нейтральный текст), без тоста с ошибкой и без красного баннера в заголовке окна. Если ошибка показывается, обработку 404 и 403 в `updater.js` и `UpdatePage.svelte` довести до тихого «нет обновлений».
- [ ] **Step 6: Сборка и тесты** (как в задаче 2, шаг 4)
- [ ] **Step 7: Commit** — `"feat: обновления из GitHub sunsettix/yumi, без бета-канала"`

---

### Task 8: Вход только по логину и паролю, сборка без секретов, Discord по своему ID

**Files:**
- Delete: `electron/lib/oauth-login.js`, `electron/oauth-device-label-preload.js`, `src/components/OAuthBrandIcon.svelte`, `src/assets/oauth/`, `scripts/inject-oauth-env.js`
- Create: `scripts/inject-env.js`
- Modify: `electron/preload.js`, `electron/ipc/auth.js`, `electron/anix-bridge-core.js`, `src/types/api.d.ts` (`signInWithVk`, `signInWithGoogle`, `OAuthSignInResult`, `OAuthSignUpResult`, `OAuthBindResult` и все OAuth-каналы: `rg -n "oauth|OAuth|signInWith" electron src`), `src/views/Login.svelte` (кнопки соцсетей), UI привязки соцсетей в профиле (если есть: `rg -n "OAuthBind|bindVk|bindGoogle" src`), `electron/lib/deep-link.js` и `electron/main.js` (не регистрировать схемы `anixart` и `vk…`), `package.json` (`build.protocols` удалить; во всех `build*`-скриптах `inject-oauth-env.js` → `inject-env.js`), `.gitignore` (`electron/lib/oauth-env.generated.js` → `electron/lib/env.generated.js`), `electron/lib/anixart-firebase.js` (читать `./env.generated`), `electron/services/fcm-push.js`, `electron/discord-rpc.js`, страница настроек Discord

**Interfaces:**
- Produces: `scripts/inject-env.js` всегда завершается с кодом 0 и пишет `electron/lib/env.generated.js` с содержимым `module.exports = { FIREBASE_API_KEY: '<из env или пусто>' };`.
- Produces: `fcm-push.js` при пустом ключе не стартует и один раз пишет в лог `fcm disabled: no FIREBASE_API_KEY`.
- Produces: `discord-rpc.js` берёт `CLIENT_ID` из `brand.DISCORD_CLIENT_ID`. При пустой строке не подключается к Discord, а переключатель в настройках выключен с подсказкой: «Статус в Discord появится, когда в electron/lib/brand.js будет указан DISCORD_CLIENT_ID (см. README)».

- [ ] **Step 1: Удалить OAuth целиком** (файлы, каналы, типы, кнопки, deep link, `build.protocols`)
- [ ] **Step 2: Написать `scripts/inject-env.js`, переключить скрипты сборки, `.gitignore` и `anixart-firebase.js`**
- [ ] **Step 3: Проверка скрипта без секретов**

Run: `Remove-Item Env:FIREBASE_API_KEY -ErrorAction SilentlyContinue; node scripts/inject-env.js; $LASTEXITCODE; Get-Content electron/lib/env.generated.js`
Expected: `0`, файл содержит `FIREBASE_API_KEY: ""`.

- [ ] **Step 4: Пуши и Discord по правилам из Interfaces**
- [ ] **Step 5: Проверка — следов нет**

Run: `rg -n "oauth|OAuth|signInWithVk|signInWithGoogle|1483170633197027571|inject-oauth-env|oauth-env" src electron scripts package.json .gitignore`
Expected: пустой вывод.

- [ ] **Step 6: Сборка и тесты** (как в задаче 2, шаг 4)
- [ ] **Step 7: Вход — проверяет владелец.** В dev-режиме владелец входит по логину и паролю. Expected: вход успешен, главная загружается, кнопок Google/VK нет, QR через Anixart доступен.
- [ ] **Step 8: Commit** — `"chore: вход только по логину и паролю, сборка без секретов, Discord по своему ID"`

---

### Task 9: Брендинг Yumi

**Files:**
- Create: `public/logo/yumi-mark.svg`, `scripts/render-icon.js`
- Replace: `public/logo/512x512.png`, `256x256.png`, `100x100.png`, `icon-mac.png`, `trayTemplate.png`, `trayTemplate@2x.png`, `icon.ico`
- Delete: `public/logo/AnixAppMark.svg`, `LogoTv1.svg`, `LogoTv2.svg`, `brand.svg` (сначала `rg -l "AnixAppMark|LogoTv|brand.svg" src electron *.html`, ссылки перевести на `yumi-mark.svg`)
- Modify: `package.json`, `index.html`, `player.html`, `upscale-tool.html`, `notification-banner.html`, `notification-sound.html` (`<title>Yumi</title>`), `src/views/Settings/pages/AboutPage.svelte`, `src/components/SettingsModal.svelte`, `src/components/DesktopPlayerChooser.svelte`, `electron/services/media.js` (папка загрузок по умолчанию `Videos/Yumi`), `electron/anix-bridge-core.js` (папка dev-моста `~/.yumi/`), `README.md`, `.github/workflows/release.yml`; все видимые пользователю строки «AnixApp» в `src/` и `electron/` (`rg -n "AnixApp" src electron`)

**Interfaces:**
- Consumes: `electron/lib/brand.js` и `src/constants/brand.ts` из задачи 7.
- `package.json`: `"name": "yumi"`, `"desktopName": "yumi.desktop"`, `"version": "0.1.0"`, `"description": "Yumi — клиент для просмотра аниме на базе Anixart API"`, `"repository": "github:sunsettix/yumi"`, `"author": "sunsettix"`, `"license": "PolyForm-Noncommercial-1.0.0"`; `build.appId = "io.github.sunsettix.yumi"`, `build.productName = "Yumi"`, `build.linux.maintainer = "sunsettix"`, `build.linux.executableName = "yumi"`.

- [ ] **Step 1: Иконка.** Нарисовать `yumi-mark.svg`: тёмная скруглённая плашка `#0b0a0c`, янтарный (`#f2b84b`) знак, читаемый в 16 px. `scripts/render-icon.js` рендерит SVG в PNG нужных размеров через офскрин-окно Electron (`webContents.capturePage`). Запуск: `npx electron scripts/render-icon.js`, затем `npm run build:icon` для `icon.ico`.
- [ ] **Step 2: `package.json`, заголовки html, видимые строки, папки по умолчанию**
- [ ] **Step 3: «О программе» и ссылки.** Ссылки на GitHub ведут на `GITHUB_URL`, «сообщить о проблеме» — на `GITHUB_ISSUES_URL`. Ссылки на Telegram, Discord и сайт оригинала удалены. В «О программе» строка «Основано на AnixApp от Maks1mio · PolyForm Noncommercial 1.0.0» со ссылкой на `ORIGINAL_URL`.
- [ ] **Step 4: README.md (по-русски).** Что такое Yumi; возможности; чего нет по сравнению с оригиналом (платное, реклама, ИИ, совместный просмотр, телефон и TV, сервер автора); сборка (`npx --yes yarn@1.22.22 install`, `npx yarn@1.22.22 build:win`); по желанию `DISCORD_CLIENT_ID` в `electron/lib/brand.js` и `FIREBASE_API_KEY` в `.env`; раздел «Лицензия и авторство» с дословной строкой `Required Notice: Copyright Maks1mio (https://github.com/Maks1mio/anixapp)` и ссылкой на LICENSE.
- [ ] **Step 5: CI.** В `.github/workflows/release.yml` остаются только сборка Windows и публикация релиза по тегу `v*`; из env убраны все секреты, кроме `GH_TOKEN: ${{ secrets.GITHUB_TOKEN }}`.
- [ ] **Step 6: Проверка — следов бренда оригинала нет**

Run: `rg -n "AnixApp|Anixapp-Community|t\.me/anixapp|discord\.gg/qdFMFxzU9A|com\.anixapp" src electron *.html package.json .github`
Expected: только строка про оригинал в `AboutPage.svelte`.

- [ ] **Step 7: Сборка установщика**

Run: `npx --yes yarn@1.22.22 build:win`
Expected: в `release/` есть `Yumi Setup 0.1.0.exe`, сборка прошла без `.env`.

- [ ] **Step 8: Первый запуск (Review Focus 5).** Установить собранный `.exe` (или `npx yarn@1.22.22 electron:dev`), запустить. Expected: окно «Yumi» с новой иконкой, данные в `%APPDATA%\Yumi`, экран входа без ошибок в логах (`%APPDATA%\Yumi\logs`).
- [ ] **Step 9: Commit** — `"feat: брендинг Yumi — название, иконка, README, CI"`

---

### Task 10: Итоговая проверка этапа 0

**Files:**
- Modify: `docs/superpowers/baseline-stage0.md` (добавить раздел «После»)

- [ ] **Step 1: Прогнать все проверки разом**

Run: `npx svelte-check --tsconfig ./tsconfig.json`, `npx --yes yarn@1.22.22 lint`, `npx vite build`, `node --test electron/lib/__tests__/`
Expected: svelte-check и lint не хуже базовой линии, сборка и тесты проходят. Числа записать в «После».

- [ ] **Step 2: Сводный поиск по критериям spec §6**

Run: `rg -n -i "anixapp\.com|anixback|anix\+|views/Agent|fluo|ads-api|vpnSponsor|isMobileMode|isTvMode|@capacitor|oauth" src electron vite scripts package.json *.html`
Expected: пустой вывод.

- [ ] **Step 3: Сквозной смоук (владелец, на установленной сборке).** Вход → главная → поиск → тайтл → серия (два разных источника) → закладка → загрузка серии → воспроизведение с диска → Anime4K включается. Expected: всё работает. Найденное записать в «После» как баги для исправления перед этапом 1.
- [ ] **Step 4: Commit** — `"docs: итоги этапа 0"`

---

**Что дальше:** после этапа 0 пишется отдельный план этапа 1 (дизайн-система «Кинозал», каркас окна, главная, страница тайтла, плеер, удаление старых тем), потом этапа 2 (остальные экраны).
