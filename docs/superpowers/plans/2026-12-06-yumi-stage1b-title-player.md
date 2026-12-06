# Yumi, этап 1б: «Кинозал» — страница тайтла, плеер, чипы и тосты

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Страница тайтла и плеер переходят на язык «Кинозала». У тайтла герой на весь экран, выбор озвучки и список серий прямо на странице. У плеера новая оболочка с боковой панелью «Серии и озвучки». Дизайн-система получает чипы и новые тосты, постер «перелетает» на страницу тайтла.

**Architecture:**
- Данные страницы тайтла и плеера уже собраны: страница тайтла грузит `release.info`, а плеер отдаёт оболочке всё через `PlayerChromeProps`. Поэтому логика остаётся на месте (`Release/page.svelte`, `Watch/page.svelte`), а разметка и стили пишутся заново.
- Новое без DOM живёт в чистых модулях `src/lib/kinozal/*.ts` с тестами на `node --test`: выбор фона, подпись кнопки, плитки серий, диапазоны, переход, подписи и группы плеера, очередь тостов.
- Серии на странице тайтла грузит сервис `src/services/release-episodes.ts`, а состоянием управляет контроллер на рунах `src/views/Release/_useReleaseEpisodes.svelte.ts` (по образцу `Watch/_usePlayer.svelte.ts`).
- Переход постер → тайтл сделан через View Transitions API Chromium: общий `view-transition-name` у нажатого постера и постера в герое тайтла.

**Tech Stack:** Electron 45, Svelte 5 (runes), TypeScript, Vite 8, SCSS, View Transitions API.

**Spec:** `docs/superpowers/specs/2026-12-05-yumi-design.md`, §5.4 «Страница тайтла», «Плеер», §6 «Этап 1». Основа из этапа 1а: `docs/superpowers/plans/2026-12-06-yumi-stage1a-kinozal-home.md` (токены `--kz-*`, компоненты `src/components/kz/*`).

**Что не входит:** окно выбора серий `WatchModal` (остаётся как «Все источники», перерисовка — этап 2), внутренности комментариев `CommentsSection` (общие с коллекциями и лентой, этап 2), остальные экраны.

## Global Constraints

- LICENSE не меняется. Строка `Required Notice: Copyright Maks1mio (https://github.com/Maks1mio/anixapp)` остаётся в LICENSE и README.
- Ни одного запроса к `*.anixapp.com`. Токен Anixart не уходит никуда, кроме API Anixart.
- Коммиты от `sunsettix <sunsettix@users.noreply.github.com>`. Никаких `Co-Authored-By: Claude` и строк «Generated with Claude Code».
- Пакеты — yarn v1 (`npx --yes yarn@1.22.22 …`). Новых зависимостей этот этап не требует.
- Внутренние имена не переименовываются (`window.anixApi`, `anix:*`, `anixapp.*`). Новые ключи localStorage — с префиксом `yumi.`.
- Модули `src/lib/kinozal/*.ts` импортируют друг друга с расширением `.ts`. Извне они берут только типы (`import type`) и единственный чистый модуль `src/utils/episode-display.ts` (у него нет своих импортов), тоже с `.ts`.
- Токены и правила «Кинозала» из этапа 1а: фон `--kz-bg`, поверхности `--kz-surface-1/2/3`, стекло `blur(var(--kz-blur))`, текст `--kz-text / -2 / -3`, акцент `--kz-accent`, шрифт `--kz-font`, скругления 12/14/16, боковой отступ `--kz-gutter`, прогресс — полоса 3 px цвета акцента.
- Страница тайтла (spec §5.4): на фоне баннер, кадр или постер на весь экран с градиентами. Поверх название, оригинальное название, метаданные, оценка, статус закладки, кнопка «Смотреть серию N» и выбор озвучки. Ниже: серии, скриншоты, видео, связанные, похожие, коллекции, друзья, комментарии.
- Плеер (spec §5.4): видео на весь экран. Управление прячется примерно через 2,5 с бездействия. Снизу прогресс с отметками опенинга и эндинга, время, громкость, кнопки серий. Сверху название и серия. Панель «Серии и озвучки» выезжает по кнопке. «Пропустить опенинг» и «Следующая серия» в стиле основной кнопки. Все функции плеера сохраняются.
- Движение быстрое и прерываемое. При `prefers-reduced-motion` нет перелёта, сдвигов и масштабирования, остаётся только прозрачность.
- Не хуже текущего состояния: svelte-check ≤ 217 ошибок, ESLint ≤ 44, Stylelint ≤ 24, все тесты проходят, `npx vite build` проходит.
- Проверка только на Windows. Тестовые запуски Electron — только с `ANIXAPP_DEV_PREV=1`: у владельца установлена своя Yumi, её и `%APPDATA%\Yumi` не трогать.

## Review Focus

1. **Крайние случаи списка серий.**
   - Длинный сериал (1000+ серий) раскрывается диапазонами по 100, сразу открыт диапазон с серией, которую пора смотреть.
   - У фильма одна серия «Фильм» без номера: кнопка — «Смотреть», плитка — «Фильм».
   - Анонс без серий: кнопка неактивна и показывает дату выхода.
   - Без озвучек: раздел серий говорит «Серий пока нет» и не ломает страницу.
   - Тесты: `episodeRanges`, `episodeTiles`, `watchCta` (задачи 2–3).
2. **Гость без входа.** Серии грузятся и запускаются. Закладка, избранное и колокольчик просят войти (`requireAuth`), «Продолжить» нет. Смоук — задачи 4 и 10.
3. **Ссылки в описании и примечании** (сырой HTML из API) открываются только через `requestOpenExternal`, без перехода фрейма. Смоук — задача 4.
4. **Перелёт постера в разных положениях.**
   - Переход с постера на странице тайтла на другой тайтл (связанные, похожие): на странице никогда нет двух одинаковых `view-transition-name`.
   - Работают «Назад» и уменьшение движения.
   - Если API нет, срабатывает обычный переход.
   - Тест `shouldAnimateTransition` — задача 6, смоук — задачи 6 и 10.
5. **Плеер в особых режимах.**
   - Локальный файл: в панели только скачанные серии и озвучки, вкладки «Источник» нет.
   - Веб-плеер источника (iframe, Kodik): своей оболочки нет, как и сейчас.
   - Пока открыта панель или настройки, управление не прячется.
   - Тесты `panelTabs`, `panelEpisodes` — задача 7, смоук — задача 10.

---

### Task 1: Чипы, раздел и новые тосты

**Files:**
- Create: `src/components/kz/KzChip.svelte`, `src/components/kz/KzSection.svelte`, `src/lib/kinozal/toast.ts`, `tests/ui/toast.test.ts`
- Modify: `src/stores/toast.ts`, `src/components/Toast.svelte`

**Interfaces:**
- Produces: `KzChip` — props `label: string`, `selected?: boolean`, `count?: number | string`, `icon?: string` (SVG из `components/icons`), `dot?: string` (CSS-цвет точки), `disabled?: boolean`, `onclick?: (e: MouseEvent) => void`.
  - Разметка: `<button aria-pressed={selected}>`, высота 34 px, скругление 999 px, фон `--kz-surface-2`.
  - Выбранный чип: фон `rgb(var(--kz-accent-rgb) / 16%)`, текст и рамка цвета акцента.
- Produces: `KzSection` — props `title: string`, `subtitle?: string`, `href?: string` (ссылка «Все»), `id?: string`, `actions?: Snippet`, `children: Snippet`. Отступы — `--kz-gutter`, типографика заголовка как у `KzRow`.
- Produces: `src/lib/kinozal/toast.ts`
  - `type ToastType = 'ok' | 'err' | 'info'`
  - `interface ToastItem { id: number; message: string; type: ToastType; leaving?: boolean }`
  - `TOAST_MAX = 3`, `TOAST_EXIT_MS = 180`
  - `pushToast(list: ToastItem[], item: ToastItem, max = TOAST_MAX): ToastItem[]` — добавляет в конец и оставляет последние `max`
  - `markLeaving(list: ToastItem[], id: number): ToastItem[]`
  - `removeToast(list: ToastItem[], id: number): ToastItem[]`
- Produces: `stores/toast.ts` с прежним API — `toasts`, `showToast(message, type = 'ok', duration = 3000)` (268 вызовов не меняются), `type Toast = ToastItem`. Через `duration` тост помечается `leaving`, ещё через `TOAST_EXIT_MS` удаляется.

- [ ] **Step 1: Тесты** — `tests/ui/toast.test.ts`:
  - четыре `pushToast` подряд при `max = 3` оставляют id `[2, 3, 4]`;
  - `markLeaving(list, 3)` ставит `leaving: true` только у id 3 и не меняет исходный массив;
  - `removeToast(list, 2)` убирает только id 2.
- [ ] **Step 2: Запуск.** Run: `npm test` — Expected: FAIL, модуль `toast.ts` не найден.
- [ ] **Step 3: `toast.ts`, стор, `Toast.svelte`, `KzChip`, `KzSection`.**
  - Тост: стеклянная плашка `rgb(16 16 20 / 82%)`, `blur(var(--kz-blur))`, рамка `--kz-border`, скругление 14 px, снизу по центру с отступом 28 px.
  - Значок в круге: `ok` — акцент, `err` — `#ff6b5b`, `info` — `--kz-text-2`. Текст `--kz-text`, 14 px / 500.
  - Появление: снизу на 10 px и из прозрачности за 220 мс. Уход (`leaving`): прозрачность и −6 px за 180 мс. При уменьшении движения — только прозрачность.
- [ ] **Step 4: Проверка.**
  - Run: `npm test` — Expected: все тесты проходят (220 + 3).
  - Run: `npx vite build` — Expected: проходит.
- [ ] **Step 5: Commit** — `"feat(kinozal): чипы, раздел и новые тосты"`

---

### Task 2: Логика страницы тайтла

**Files:**
- Create: `src/lib/kinozal/release.ts`, `tests/ui/release.test.ts`

**Interfaces:**
- Produces: `src/lib/kinozal/release.ts`
  - `releaseKicker(raw: Record<string, unknown>): string | null`
    - статус 2 или имя «выходит» → `'Выходит · 7 из 12 эп'` (без серий — `'Выходит'`);
    - статус 3 или «анонс» → `'Анонс'`;
    - иначе имя категории (`'ТВ-сериал'`), без неё имя статуса, иначе `null`.
  - `releaseBackdropSource(raw): { kind: 'shot' | 'poster'; path: string } | null` — первый непустой `screenshot_images[]` / `screenshots[]`, иначе постер (`poster` строкой, `poster.original.url`, `poster.medium.url`, `image`). URL строит страница (`buildScreenshotUrl` / `buildPosterUrl`).
  - `interface EpisodeTile { position: number; number: number | null; label: string; title: string | null; watched: boolean; progress: number | null }`
  - `episodeTiles(episodes: { position: number; name?: string | null; is_watched?: boolean }[], progress: { episode_position: number; position_sec: number; duration_sec: number }[]): EpisodeTile[]`
    - номер берётся из `episodeListDisplayNumbers` (`utils/episode-display.ts`);
    - `label`: `'7 серия'`, а у серии без номера (`isUnnumberedEpisodeName`) — её имя;
    - `title`: имя серии, если это не просто номер;
    - `progress` — доля из `progressFraction`, только если она строго между 0 и 1.
  - `nextEpisodeTile(tiles: EpisodeTile[], continuePosition: number | null): EpisodeTile | null` — плитка продолжения, иначе первая непросмотренная, иначе первая (пересмотр), без плиток `null`.
  - `watchCta(o: { canPlay: boolean; episodeNumber: number | null; airedText: string }): { label: string; disabled: boolean }`
    - можно смотреть, номер есть → `'Смотреть серию 7'`;
    - можно смотреть, номера нет → `'Смотреть'`;
    - нельзя → `'Выйдет 12 янв. 2027 г.'` или `'Скоро'`, `disabled: true`.
  - `pickDubberId(dubbers: { id: number }[], prefs: { continueDubberId?: number | null; lastDubberId?: number | null }): number | null` — озвучка продолжения, если она есть в списке, иначе последняя выбранная, иначе первая (список уже отсортирован: закреплённые первыми).
  - `episodeRanges(count: number, size = 100): { start: number; end: number; label: string }[]` — индексы `[start, end)`. Например, 250 → `1–100`, `101–200`, `201–250`; при `count ≤ size` — пустой массив (диапазоны не нужны).

- [ ] **Step 1: Тесты** — `tests/ui/release.test.ts`, по одному `test` на правило выше. Обязательные случаи:
  - `releaseKicker({ status: { id: 2 }, episodes_released: 7, episodes_total: 12 }) === 'Выходит · 7 из 12 эп'`
  - `releaseBackdropSource({ screenshot_images: ['', 'a.jpg'], poster: 'p.jpg' })` равно `{ kind: 'shot', path: 'a.jpg' }`, без кадров — `{ kind: 'poster', path: 'p.jpg' }`
  - список с позиций 0 (Sibnet) нумеруется с 1
  - `[{ position: 1, name: 'Фильм' }]` → `number: null`, `label: 'Фильм'`
  - прогресс 600 из 1200 с → `progress: 0.5`; прогресс 1200 из 1200 → `null`
  - `nextEpisodeTile`: продолжение важнее непросмотренной; все просмотрены → первая
  - `watchCta({ canPlay: false, episodeNumber: null, airedText: '' })` равно `{ label: 'Скоро', disabled: true }`
  - `pickDubberId([{ id: 5 }, { id: 9 }], { continueDubberId: 7, lastDubberId: 9 }) === 9`
  - `episodeRanges(1100)` — 11 диапазонов, последний `{ start: 1000, end: 1100, label: '1001–1100' }`
- [ ] **Step 2: Запуск.** Run: `npm test` — Expected: FAIL, модуль `release.ts` не найден.
- [ ] **Step 3: Реализация `release.ts`.**
- [ ] **Step 4: Проверка.** Run: `npm test` — Expected: все тесты проходят.
- [ ] **Step 5: Commit** — `"feat(kinozal): логика страницы тайтла"`

---

### Task 3: Серии на странице тайтла — сервис, контроллер, раздел

**Files:**
- Create: `src/services/release-episodes.ts`, `src/views/Release/_useReleaseEpisodes.svelte.ts`, `src/views/Release/components/ReleaseEpisodes.svelte`

**Interfaces:**
- Consumes: `episodeTiles`, `nextEpisodeTile`, `pickDubberId`, `episodeRanges` (задача 2), `KzChip`, `KzSection` (задача 1), `KzMenu`, `KzButton`, `KzSkeleton` (этап 1а).
- Produces: `src/services/release-episodes.ts`
  - `interface ReleaseDubber { id: number; name: string; pinned: boolean; isSub: boolean; episodeCount: number | null }`
  - `interface ReleaseSource { id: number; name: string }`
  - `loadReleaseDubbers(releaseId: number): Promise<ReleaseDubber[]>`
    - источник: `anixApi.release.getDubbers` → `types`;
    - отсев `isDubberBlacklisted`, затем `sortDubbersPinnedFirst`;
    - субтитры: `type === 1`, `is_sub === true` или «субтитр» в имени.
  - `loadDubberEpisodes(releaseId: number, dubberId: number, preferredSourceId?: number): Promise<{ source: ReleaseSource | null; episodes: EpisodeRow[] }>`
    - источник: `listPlayableDubberSources`, предпочтительный или первый;
    - серии: `release.getEpisodes`;
    - остаются серии с `url` или из пользовательского источника (`isCustomSourceId`), по возрастанию `position`.
  - `playReleaseEpisode(p: { releaseId: number; title: string; dubber: ReleaseDubber; source: ReleaseSource; position: number; resume?: boolean }): Promise<void>`
    - `getMobilePlayerPrefs()`: при `ask` или `kind === 'external'` → `openWatchModal(releaseId, title, { dubberId, sourceId, episode: position })`, окно серий само спросит плеер и соберёт плейлист;
    - иначе `launchWithKind(kind, params)`;
    - при `started` — `history.markWatched(releaseId, sourceId, position)`, как в `WatchModal`;
    - при `message` — `showToast(message, 'err')`.
- Produces: `useReleaseEpisodes(getId: () => number, getContinue: () => ContinueTarget | null)`
  - состояние на рунах: `dubbers`, `dubberId`, `source`, `episodes`, `tiles`, `next: EpisodeTile | null`, `status: 'loading' | 'ready' | 'empty' | 'error'`;
  - методы: `selectDubber(id)`, `retry()`, `play(tile?: EpisodeTile)` (без аргумента — `next`; если это цель продолжения, то с `resume: true`), `refreshProgress()`;
  - `lastDubberId` берётся из `getWatchModalState(id)?.selectedDubberId`;
  - цель продолжения учитывается, только если выбрана её озвучка: тогда в `loadDubberEpisodes` уходит её `sourceId`, а в `nextEpisodeTile` — её серия;
  - если цель продолжения пришла позже озвучек, а пользователь ещё не выбирал озвучку сам, контроллер переключается на озвучку продолжения;
  - прогресс: `fetchWatchProgress(id)` по выбранной озвучке;
  - при `player:windowClosed` через 800 мс перечитывает прогресс и отметки «просмотрено».
- Produces: `ReleaseEpisodes.svelte` — props `ctl: ReturnType<typeof useReleaseEpisodes>`, `title: string`, `onOpenAll: () => void`
  - `KzSection` «Серии», подзаголовок `«12 серий · AniLibria · Kodik»`, в `actions` — `KzButton glass md` «Все источники» (`onOpenAll` → `openWatchModal`);
  - ряд чипов озвучек: первые 6, остальные в `KzMenu` за чипом «Ещё N»;
  - при `tiles.length > 100` — ряд чипов диапазонов, сразу открыт диапазон с `next`;
  - сетка `repeat(auto-fill, minmax(150px, 1fr))`, плитка: номер 28 px / 700, имя одной строкой `--kz-text-3`, у просмотренной галочка и приглушение, полоса прогресса 3 px, у `next` кольцо акцента;
  - состояния: скелетоны, «Серий пока нет», ошибка с «Повторить».

- [ ] **Step 1: Сервис и контроллер.** Типы `WatchLaunchParams` / `ContinueTarget` берутся из `utils/watch-nav`, `services/watch-continue`.
- [ ] **Step 2: Раздел `ReleaseEpisodes`** и временное подключение в `Release/page.svelte` сразу под шапкой. Старую шапку не трогать: она уходит в задаче 4.
- [ ] **Step 3: Смоук** (браузерный dev-режим `yumi-web-dev`, гость):
  - тайтл-онгоинг: серии грузятся, озвучка переключается, плитка открывает плеер или окно серий;
  - фильм — одна плитка «Фильм»;
  - тайтл на 1000+ серий — диапазоны;
  - анонс — «Серий пока нет».
  - Expected: в консоли нет ошибок, запросов к `anixapp` нет.
- [ ] **Step 4: Проверки.** Run: `npm test`, `npx vite build`, svelte-check (`rm -rf .svelte-check` перед запуском) — Expected: тесты проходят, сборка проходит, ошибок типов ≤ 217.
- [ ] **Step 5: Commit** — `"feat(kinozal): серии и выбор озвучки на странице тайтла"`

---

### Task 4: Герой страницы тайтла

**Files:**
- Create: `src/views/Release/components/ReleaseHero.svelte`
- Modify: `src/views/Release/page.svelte`, `src/layout/Layout.svelte` (`isHeroPage`)
- Delete: `src/views/Release/components/ReleaseHead.svelte` и его правила `release-page__head*`, `__title*`, `__actions*`, `__play*`, `__poster*`, `__desc*`, `__note*`, `__meta-info*` в `src/styles/views.scss`. Каждое правило перед удалением проверяется поиском по `src`.

**Interfaces:**
- Consumes: `releaseKicker`, `releaseBackdropSource`, `watchCta` (задача 2), `heroMeta` (`lib/kinozal/hero.ts`), `useReleaseEpisodes` (задача 3), `KzButton`, `KzIconButton`, `KzMenu`, `KzSkeleton`.
- Produces: `ReleaseHero.svelte`, props:
  - `title`, `titleOriginal`, `titleAlt: string`, `releaseId: number`;
  - `posterUrl: string`, `posterAnimation?: string`, `backdrop: { src: string; kind: 'shot' | 'poster' } | null`;
  - `kicker: string | null`, `meta: HeroMeta | null`, `descHtml`, `descClean`, `noteHtml: string`, `isViewBlocked: boolean`;
  - `cta: { label: string; disabled: boolean }`, `onWatch: () => void`;
  - `dubbers: ReleaseDubber[]`, `dubberId: number | null`, `onPickDubber: (id: number) => void`;
  - `status: ListStatusId | null`, `onSetStatus: (s: ListStatusId | null) => void`;
  - `isFavorite: boolean`, `favoritesCount: number`, `onToggleFavorite: () => void`;
  - `showNotify`, `notifyEnabled: boolean`, `onOpenNotify: () => void`;
  - `airDate?: Snippet`;
  - `pending?: boolean` — данных ещё нет: показываются постер и название, вместо остального скелетоны.
- Produces: постер в герое — элемент с атрибутом `data-kz-release-poster` (цель перелёта в задаче 6).
- Rule: `isHeroPage` в Layout — `/` или `/^\/release\/\d+$/`. Панель над героем прозрачная, при прокрутке стеклянная, как на главной.

- [ ] **Step 1: `ReleaseHero`.**
  - Размер и фон:
    - высота `clamp(600px, 84vh, 880px)`;
    - фон-кадр `object-fit: cover`;
    - фон-постер `blur(28px) saturate(1.2)` и `scale(1.15)`;
    - градиенты как у `KzHero`: слева тёмный, снизу в `--kz-bg`.
  - Блок снизу слева: постер 2:3 шириной `clamp(180px, 14vw, 240px)`, скругление 16, тень. Клик по постеру открывает лайтбокс (`openImageLightbox`). Ниже 1100 px ширины постер скрывается.
  - Текстовая колонка:
    - метка с точкой акцента;
    - `h1` `clamp(40px, 4.6vw, 72px)` / 800 / −0.045em, не больше двух строк;
    - оригинальное название `--kz-text-2`;
    - строка мета `★ 8.4 · 2024 · 12 эп · Драма · Фэнтези` и плашка возраста;
    - описание в 3 строки с кнопкой «Подробнее» / «Свернуть»;
    - примечание или предупреждение о блокировке в РФ, компактно.
  - Действия:
    - `KzButton primary lg` с `cta`;
    - `KzButton glass lg` с именем озвучки → `KzMenu` со списком озвучек, если их больше одной;
    - кнопка статуса: «В закладки» или название статуса с цветной точкой (цвета из старой шапки: смотрю `#6fa873`, в планах `#a76fac`, просмотрено `#6974ac`, отложено `#d29742`, брошено `#c24e4d`) → `KzMenu` из `LIST_STATUSES` и «Убрать из списка»;
    - `KzIconButton`: избранное (`iconFlag`, число рядом), колокольчик (если `showNotify`);
    - `TitleInfoTrigger` (другие названия).
  - Клики по ссылкам в описании и примечании перехватываются и уходят в `requestOpenExternal`, как в старой шапке.
- [ ] **Step 2: `page.svelte`.**
  - Логика загрузки, избранного, статуса, уведомлений, `continueTarget`, истории и Discord остаётся.
  - Шапка заменяется на `ReleaseHero`. `onWatch` → `ctl.play()`, а пока серии не загрузились — `openWatchModal(id, title, continueTarget)`.
  - `pending`-герой показывается вместо «Загрузка…».
  - Удалить ставшие ненужными `playBtnText`, `playBtnDisabled`, `episodeAddedText`, `selectOptions`, `backdropImages`.
  - `isHeroPage` в Layout.
- [ ] **Step 3: Смоук** (`yumi-web-dev`, гость):
  - онгоинг, вышедший тайтл, анонс, тайтл без кадров;
  - окна 900×600, 1440×900, 2560×1440;
  - статус, избранное и колокольчик просят войти;
  - ссылка в описании открывает подтверждение, а не переход.
  - Expected: текст не вылезает, панель над героем прозрачная.
- [ ] **Step 4: Проверки** — тесты, сборка, svelte-check ≤ 217, `npx stylelint …` ≤ 24.
- [ ] **Step 5: Commit** — `"feat(kinozal): герой страницы тайтла"`

---

### Task 5: Разделы страницы тайтла

**Files:**
- Modify: `src/views/Release/page.svelte`, `src/views/Release/components/{ReleaseRating,ReleaseVideos,ReleaseFriends,ReleaseCollectionLinks,ReleaseAirCalendar,ReleaseComments}.svelte`
- Delete: `ReleaseScreenshots.svelte`, `ReleaseRelated.svelte`, `ReleaseRecommendations.svelte` (заменены рядами), их экспорт в `components/index.ts` и оставшиеся `release-page__*` в `src/styles/views.scss`

**Interfaces:**
- Consumes: `KzSection` (задача 1), `KzRow`, `KzPoster`, `KzFrame` (этап 1а), `openImageLightboxGallery`.
- Rule: стили каждого перерисованного компонента — в его `<style>` на токенах `--kz-*`, без правил в `views.scss`.

- [ ] **Step 1: Порядок разделов под героем.**
  1. Серии (`ReleaseEpisodes`).
  2. «О тайтле»: слева строки `metaInfoRows` (страна и сезон, серии, категория, студия и авторы, первоисточник, жанры — ссылки в поиск, календарь выхода), справа `ReleaseRating`. Уже 1100 px — в одну колонку.
  3. «Кадры»: `KzRow` из `KzFrame`, клик открывает галерею.
  4. «Видео»: `ReleaseVideos`.
  5. «Связанные»: `KzRow` из `KzPoster`, «Все» → `/release/${related.id}/related?from=${id}`.
  6. «Похожие»: `KzRow` из `KzPoster`.
  7. «Коллекции»: `ReleaseCollectionLinks`.
  8. «Друзья»: `ReleaseFriends`.
  9. «Комментарии»: `KzSection id="comments"` вокруг `ReleaseComments`, внутренности не меняются.
- [ ] **Step 2: Перерисовка компонентов.**
  - Логика и обращения к API те же, меняются разметка и стили.
  - `ReleaseRating`: крупная оценка, полосы голосов 1–5 цвета акцента, ваша оценка — звёзды, счётчики списков чипами.
  - `ReleaseVideos`: блоки видео — `KzRow` из `KzFrame`, у кадра значок ▶, площадки — чипы.
  - `ReleaseFriends`: аватары и статусы друзей.
  - `ReleaseCollectionLinks`: обложки коллекций — `KzFrame`.
  - `ReleaseAirCalendar`: стеклянная плашка поповера.
- [ ] **Step 3: Чистка `views.scss`.** Удалить все правила `release-page__*`, `release-view*`, `view-release`, у которых не осталось пользователей. Run: `grep -rn "release-page__" src` — Expected: совпадения только там, где класс и описан, и используется в одном компоненте.
- [ ] **Step 4: Смоук** — прокрутка тайтла сверху донизу (гость, 1440×900 и 900×600), каждая ссылка «Все», галерея кадров, видео, связанные. Expected: в консоли нет ошибок.
- [ ] **Step 5: Проверки** — тесты, сборка, svelte-check ≤ 217, ESLint ≤ 44, Stylelint ≤ 24.
- [ ] **Step 6: Commit** — `"feat(kinozal): разделы страницы тайтла"`

---

### Task 6: Перелёт постера на страницу тайтла

**Files:**
- Create: `src/lib/kinozal/transition.ts`, `tests/ui/transition.test.ts`, `src/stores/release-preview.ts`, `src/services/release-transition.ts`, `src/styles/kinozal/_transitions.scss`
- Modify: `src/components/kz/KzPoster.svelte`, `src/views/Release/page.svelte`, `src/styles/main.scss`

**Interfaces:**
- Consumes: `data-kz-release-poster` и `pending` у `ReleaseHero` (задача 4).
- Produces: `src/lib/kinozal/transition.ts`
  - `RELEASE_POSTER_VT = 'kz-release-poster'`
  - `shouldAnimateTransition(o: { supported: boolean; reducedMotion: boolean; hidden: boolean; hasSource: boolean }): boolean` — истина, только если API есть, источник есть, окно видно и уменьшение движения выключено.
- Produces: `src/stores/release-preview.ts`
  - `interface ReleasePreview { id: number; title: string; poster: string }`
  - `setReleasePreview(p: ReleasePreview): void`
  - `peekReleasePreview(id: number): ReleasePreview | null` — данные, только если id совпадает.
- Produces: `openRelease(item: ReleasePreview, source?: HTMLElement | null): void` в `services/release-transition.ts`:
  1. Сохраняет превью.
  2. Без анимации — просто `navigate`.
  3. С анимацией: даёт `source` имя `RELEASE_POSTER_VT` и вызывает `document.startViewTransition`.
  4. В колбэке: снимает имя с `source`, вызывает `navigate`, ждёт `await tick()` и даёт имя элементу `[data-kz-release-poster]`.
  5. После `finished` снимает имя и с него.
  - Правило: в любой момент имя есть максимум у одного элемента.

- [ ] **Step 1: Тест** — `tests/ui/transition.test.ts`: одна истина (всё включено) и по одному ложному случаю на каждое условие.
- [ ] **Step 2: Запуск.** Run: `npm test` — Expected: FAIL, модуль не найден.
- [ ] **Step 3: Реализация.**
  - `transition.ts`, стор, сервис.
  - `KzPoster.open()` → `openRelease({ id, title, poster }, mediaEl)`, если не передан свой `onclick`.
  - Страница тайтла при `loadState === 'loading'` рисует `ReleaseHero pending` из `peekReleasePreview(id)`.
  - `_transitions.scss`:
    - `::view-transition-group(kz-release-poster)` — 420 мс, `var(--kz-ease)`;
    - `::view-transition-old(root)` и `::view-transition-new(root)` — 220 мс;
    - при `prefers-reduced-motion: reduce` анимаций переходов нет.
- [ ] **Step 4: Проверка.**
  - Run: `npm test` — Expected: проходят.
  - Смоук (`yumi-web-dev`, панель браузера видна, снимки во время перехода):
    - главная → постер → тайтл;
    - тайтл → «Похожие» → другой тайтл;
    - «Назад».
  - Expected: постер летит на место, в консоли нет `InvalidStateError`, второй переход не ломается.
- [ ] **Step 5: Commit** — `"feat(kinozal): перелёт постера на страницу тайтла"`

---

### Task 7: Плеер — верх и панель «Серии и озвучки»

**Files:**
- Create: `src/lib/kinozal/player.ts`, `tests/ui/player.test.ts`, `src/views/Watch/components/PlayerPanel.svelte`
- Modify: `src/views/Watch/shells/PlayerChrome.svelte`, `src/styles/watch.scss`
- Delete: `src/views/Watch/components/{TopBar,EpisodesPopover,DubbingPopover,SourcesPopover}.svelte` (сначала поиск других импортов) и их правила в `watch.scss` (`top-bar`, `selects`, `popover-anchor` для серий, озвучек и источников, `Series popover`, `Dubbing popover`, `Side panels`)

**Interfaces:**
- Consumes: `PlayerChromeProps` без изменений: `popoverType`, `popoverLoading`, `episodes`, `dubbers`, `sources`, `onopenSeries/Dubbing/Source`, `onselectEp/Dub/Source`, `onselectDownloadedDub`, `ontogglePinDub`, `onclosePopover`. `KzChip`, `KzButton`, `KzSkeleton`.
- Produces: `src/lib/kinozal/player.ts`
  - `PLAYER_IDLE_MS = 2500`
  - `type PanelTab = 'series' | 'dubbing' | 'source'`
  - `panelTabs(localMode: boolean): PanelTab[]` — без локального режима все три, с ним — `['series', 'dubbing']`
  - `panelEpisodes(episodes: EpisodeItem[], downloadedPositions: number[], localMode: boolean): EpisodeItem[]` — правило `baseEpisodes` из нынешнего `EpisodesPopover`: в локальном режиме только скачанные, по возрастанию
  - `groupDubbers<T extends { name: string; type?: number; is_sub?: boolean }>(list: T[]): { voice: T[]; sub: T[] }` — правило `isSub` из `DubbingPopover`
  - `playerSubtitle(o: { episodeLabel: string; dubberName: string; sourceLabel: string; filler: boolean }): string` → `'7 серия · AniLibria · Kodik'`, плюс `' · Филлер'`; пустые части и повтор озвучки в источнике пропускаются
- Produces: `PlayerPanel.svelte` — props: `tab: PanelTab | null` (открыта, если не `null`), `loading`, `localMode`, `title`, `episodes`, `currentEp`, `downloadedPositions`, `dubbers`, `currentDubberId`, `dubberName`, `lastEpisodeTypeUpdateId`, `downloadedEpisodes`, `currentDownloadedPath`, `sources`, `currentSourceId`, `ontab(tab)`, `onselectEp`, `onselectDub`, `onselectSource`, `onselectDownloadedDub`, `ontogglePinDub`, `onclose`.
- Rule: вкладка панели — это `popoverType`. Переключение вкладки вызывает `onopenSeries`, `onopenDubbing` или `onopenSource`, поэтому загрузка данных в `Watch/page.svelte` не меняется.

- [ ] **Step 1: Тесты** — `tests/ui/player.test.ts`:
  - `panelTabs(true)` равно `['series', 'dubbing']`;
  - `panelEpisodes` в локальном режиме оставляет только скачанные и сортирует;
  - `groupDubbers` относит к субтитрам `type: 1`, `is_sub: true` и имя со словом «Субтитры»;
  - `playerSubtitle` без источника и с источником, равным озвучке.
- [ ] **Step 2: Запуск.** Run: `npm test` — Expected: FAIL, модуль не найден.
- [ ] **Step 3: `player.ts`, `PlayerPanel`, новый верх в `PlayerChrome`.**
  - Верх: градиент сверху. Слева название (24 px / 700) и `playerSubtitle`. Справа `KzButton glass md` «Серии и озвучки» (`onopenSeries`).
  - Панель:
    - выезжает справа, ширина 380 px, стекло, скругление 16 слева, сдвиг за 240 мс (при уменьшении движения — прозрачность);
    - вкладки чипами;
    - «Серии»: поиск по номеру при числе серий больше 24, сетка номеров; текущая — акцент, просмотренная — галочка, скачанная — значок загрузки, филлер — подпись;
    - «Озвучки»: группы «Озвучка» и «Субтитры», закрепление, число серий, качество, точка новинки — перенести поведение из `DubbingPopover`, включая скачанные озвучки в локальном режиме;
    - «Источник»: имена и подписи доступности;
    - закрывается по `Esc`, клику мимо и повторному нажатию кнопки.
- [ ] **Step 4: Проверка** — тесты, сборка, svelte-check ≤ 217.
- [ ] **Step 5: Commit** — `"feat(kinozal): плеер — верх и панель «Серии и озвучки»"`

---

### Task 8: Плеер — таймлайн, кнопки, пропуск

**Files:**
- Modify: `src/views/Watch/components/{ControlsBar,ActionsBar,CenterPlay}.svelte`, `src/views/Watch/shells/PlayerChrome.svelte`, `src/views/Watch/page.svelte` (только `IDLE_MS`), `src/styles/watch.scss`

**Interfaces:**
- Consumes: `PLAYER_IDLE_MS` (задача 7), `KzIconButton`.
- Produces: `ActionsBar` получает новые props `hasPrevEp`, `hasNextEp: boolean`, `onprevEp`, `onnextEp: () => void` (в `PlayerChromeProps` они уже есть, но нигде не показаны).

- [ ] **Step 1: Время скрытия.** В `page.svelte` `const IDLE_MS = 3000` → `PLAYER_IDLE_MS`. Run: `grep -n "IDLE_MS" src/views/Watch/page.svelte` — Expected: только импорт и использования `PLAYER_IDLE_MS`.
- [ ] **Step 2: Таймлайн (`ControlsBar`).**
  - Дорожка 4 px, при наведении 7 px. Заполнение — акцент, буфер — белый 28 %.
  - Отрезки опенинга и эндинга (`sausages`) — светлые сегменты на дорожке, подпись при наведении.
  - Время под курсором — стеклянная плашка.
  - «Пропустить опенинг» / «эндинг» и «Следующая серия» — в стиле основной кнопки: акцентная плашка, тёмный текст, обратный отсчёт заливкой.
- [ ] **Step 3: Кнопки (`ActionsBar`).**
  - Слева: пауза / воспроизведение, предыдущая и следующая серия (неактивны без соседней), назад и вперёд на `seekSeconds`, «перемотка к моменту», громкость с выезжающим ползунком, время `12:34 / 23:40` (`tabular-nums`).
  - Справа: Anime4K, настройки, «картинка в картинке», полный экран.
  - Круглые кнопки — `KzIconButton`. Подсказки с горячими клавишами остаются в `label`.
- [ ] **Step 4: Смоук** (Electron, `ANIXAPP_DEV_PREV=1`, гость, HLS-источник):
  - управление прячется через ~2,5 с, при открытой панели и настройках остаётся;
  - перемотка по дорожке, отметки опенинга, кнопка пропуска;
  - соседние серии, громкость, полный экран, PiP.
  - Expected: в журнале диагностики нет новых ошибок.
- [ ] **Step 5: Проверки и commit** — тесты, сборка, svelte-check ≤ 217, Stylelint ≤ 24. Commit: `"feat(kinozal): плеер — таймлайн, кнопки и пропуск"`

---

### Task 9: Плеер — окно и окружение

**Files:**
- Modify: `src/PlayerApp.svelte`, `src/styles/player-titlebar.scss`, `src/views/Watch/components/{ResumePrompt,NextEpisodePreview,SettingsPopover,EqualizerPanel}.svelte`, `src/views/Watch/page.svelte` (только разметка блоков ошибки, загрузки, PiP и OSD), `src/styles/watch.scss`

**Interfaces:**
- Consumes: `KzButton`, токены `--kz-*`. Поведение и props компонентов не меняются.

- [ ] **Step 1: Окно плеера.** Заголовок `PlayerApp`: прозрачный градиент поверх видео, знак и слово «Yumi» как в главной панели, круглые стеклянные кнопки «поверх всех окон», «свернуть», «закрыть». Подсказки и клавиша `P` остаются.
- [ ] **Step 2: Окружение.**
  - Загрузка: постер, затемнение и тонкий индикатор акцента вместо текста.
  - Ошибка: заголовок и подсказка на токенах, `UiV2Button` → `KzButton` (`glass` «Попробовать снова», `primary` — другая озвучка или источник).
  - Восстановление и OSD — стеклянные плашки.
  - `ResumePrompt` — стеклянная карточка с `KzButton primary` «Продолжить с 12:34» и `glass` «Сначала».
  - `NextEpisodePreview` — скругление 16, отсчёт цветом акцента.
  - Заглушка PiP — типографика «Кинозала», кнопки `KzButton glass`.
  - `SettingsPopover` и `EqualizerPanel` — стеклянная поверхность и акцент, структура прежняя.
- [ ] **Step 3: Чистка `watch.scss`.** Удалить правила без пользователей: старые `btn-row`, `time-pill`, `vol-*`, `control-btn`, верхняя панель, старые поповеры. Run: для каждого удаляемого класса `grep -rn "<класс>" src` — Expected: совпадений нет.
- [ ] **Step 4: Смоук** (Electron dev-prev): предложение продолжить, превью следующей серии, PiP, настройки и эквалайзер.
  - Блок ошибки — на маршруте `/watch` с несуществующей серией в браузерном dev-режиме. Сеть у владельца не отключать.
  - Expected: всё открывается и работает, в журнале нет новых ошибок.
- [ ] **Step 5: Проверки и commit** — тесты, сборка, svelte-check ≤ 217, ESLint ≤ 44, Stylelint ≤ 24. Commit: `"feat(kinozal): окно плеера и его окружение"`

---

### Task 10: Сквозная проверка и итоги

**Files:**
- Create: `docs/superpowers/baseline-stage1b.md` (по образцу `baseline-stage1a.md`)
- Create (вне git): `release/screens/4-tajtl-geroy-1440.jpg`, `5-tajtl-serii-1440.jpg`, `6-pleer-1440.jpg`, `7-pleer-panel-1440.jpg`

- [ ] **Step 1: Все проверки.** Run: `npm test`, `npx vite build`, svelte-check, `npx eslint .`, Stylelint — Expected: в пределах Global Constraints, числа записаны в таблицу итогов.
- [ ] **Step 2: Сквозной смоук.**
  - Гость, `yumi-web-dev`: главная → постер (перелёт) → тайтл → серия → «Назад» → «Похожие» → другой тайтл.
  - Electron dev-prev: тайтл → серия в окне плеера → панель → смена озвучки → следующая серия.
  - Сеть: ни одного запроса к `anixapp`.
- [ ] **Step 3: Итоги и снимки.**
  - `baseline-stage1b.md`: что сделано, что проверено, что проверяет владелец (вход: статус, избранное, колокольчик, «Продолжить» с места, отметки «просмотрено»).
  - Снимки отправить владельцу.
- [ ] **Step 4: Commit** — `"docs: итоги этапа 1б"`
