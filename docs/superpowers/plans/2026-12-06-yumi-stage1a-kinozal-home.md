# Yumi, этап 1а: «Кинозал» — дизайн-система, окно и главная

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Приложение получает визуальный язык «Кинозал»: одну тёмную палитру с выбором акцента, шрифт Inter Tight, новое окно с верхним меню вместо боковых панелей и новую главную с героем на весь экран и рядами.

**Architecture:** Токены «Кинозала» живут в CSS-переменных `--kz-*`. Старые `--color-*` (а через них и UI Kit V2) получают значения из той же палитры, поэтому старые экраны сразу темнеют и берут акцент. Логика без DOM (меню, герой, форматирование, акценты) — чистые модули `src/lib/kinozal/*.ts` с тестами на `node --test` (Node 24 сам снимает типы). Компоненты — `src/components/kz/Kz*.svelte`. TitleBar переписывается на месте: логика (обновления, связь, бан, звук уведомлений, кнопки окна) сохраняется, меняются разметка и стили.

**Tech Stack:** Electron 45, Svelte 5 (runes), TypeScript, Vite 8, SCSS, `@fontsource-variable/inter-tight` (OFL).

**Spec:** `docs/superpowers/specs/2026-12-05-yumi-design.md`, §5.4 и §6 «Этап 1». Визуальный ориентир — макет A «Кинозал»: `../.superpowers/brainstorm/1652-1796474131/content/visual-style.html` (блок `.A`).

**Что не входит в эту часть (этап 1б):** страница тайтла, плеер, чипы и новые тосты, shared-element переход постер → тайтл.

## Global Constraints

- LICENSE не меняется. Строка `Required Notice: Copyright Maks1mio (https://github.com/Maks1mio/anixapp)` остаётся в LICENSE и README.
- Ни одного запроса к `*.anixapp.com`. Токен Anixart не уходит никуда, кроме API Anixart.
- Коммиты от `sunsettix <sunsettix@users.noreply.github.com>`. Никаких `Co-Authored-By: Claude` и строк «Generated with Claude Code».
- Пакеты — yarn v1: `npx --yes yarn@1.22.22 …`. Новые зависимости только через `yarn add`.
- Внутренние имена не переименовываем (`window.anixApi`, каналы `anix:*`, существующие ключи `anixapp.*`). Новые ключи localStorage — с префиксом `yumi.`.
- Шрифты лежат в сборке, ничего не загружается из интернета при запуске.
- Токены из spec §5.4: фон `#060608`; поверхности — белый 4–10 %; стекло — `backdrop-filter: blur(20px)`; текст `#f4f1ea`, вторичный — 62–70 %, третичный — 40–45 %; акцент по умолчанию `#f2b84b`, выбор из 6; Inter Tight, заголовки 700–800 с трекингом до −0.045em, текст 400–500; скругления 12–16 px, у круглых кнопок 50 %; постеры 2:3, кадры 16:9; прогресс — полоса 3 px цвета акцента.
- Каркас: верхняя панель ≈ 76 px поверх контента, прозрачная над героем, стеклянная при прокрутке. Слева логотип, по центру «Главная · Каталог · Расписание · Закладки · Лента», активный пункт отмечен точкой акцента. Справа поиск (`Ctrl K`), загрузки (только при активных, с кольцом прогресса), уведомления, аватар с меню, кнопки окна.
- Движение быстрое и прерываемое. При `prefers-reduced-motion` нет автопрокрутки, видео и сдвигов.
- Остальные экраны могут оставаться старыми, но каждый нынешний маршрут должен открываться.
- Не хуже текущего состояния: svelte-check ≤ 220 ошибок, ESLint ≤ 44 ошибки, Stylelint ≤ 24, все тесты проходят, `npx vite build` проходит.
- Проверяется только Windows. Смоук — в браузерном dev-режиме (`yumi-web-dev`) и на сборке Electron.

## Review Focus

1. **Баннеров нет, у баннера нет видео или видео не грузится** (гость, ошибка `discover/interesting`). Герой не пустой: показывает картинку баннера, а без баннеров — первые релизы ряда «Сейчас выходит». Тест — `pickHeroSlides` в задаче 6.
2. **Гость без входа.** Нет ряда «Продолжить просмотр» и колокольчика, меню аватара предлагает «Войти», «В закладки» просит войти. Смоук — задачи 4 и 6.
3. **Узкое (900×600, минимум окна) и широкое (2560×1440) окно.** Меню не налезает на поиск, текст героя не вылезает, ряды прокручиваются. Смоук с `resize_window` — задачи 4 и 6.
4. **После удаления боковых панелей открывается каждый маршрут:** популярное, коллекции, мои коллекции, загрузки, профиль, настройки, `/overview` (перенаправляется на главную). Тест `activeNavId` — задача 4, обход маршрутов — задачи 4 и 5.
5. **Видео и таймеры героя не работают в фоне.** Пауза, когда окно скрыто, герой ушёл из вида или включено уменьшение движения. Таймеры снимаются при уходе со страницы. Тест `heroAutoplay` — задача 6.

---

### Task 1: Основа — токены, шрифт, акценты, тесты интерфейса

**Files:**
- Create: `src/styles/kinozal/_tokens.scss`, `src/lib/kinozal/accent.ts`, `src/stores/accent.ts`, `tests/ui/accent.test.ts`
- Modify: `package.json` (зависимость, скрипт `test`), `tsconfig.json`, `src/styles/main.scss`, `src/main.ts`, `src/player-main.ts`

**Interfaces:**
- Produces: `src/lib/kinozal/accent.ts`
  - `type AccentId = 'amber' | 'sakura' | 'azure' | 'mint' | 'lilac' | 'scarlet'`
  - `ACCENTS: readonly { id: AccentId; name: string; hex: string }[]` — по порядку: Янтарь `#f2b84b`, Сакура `#f29bb8`, Лазурь `#6cb6ff`, Мята `#5fd4a8`, Сирень `#b39cff`, Алый `#ff6b5b`
  - `DEFAULT_ACCENT: AccentId = 'amber'`
  - `hexToRgbTriplet(hex: string): string` — `'#6cb6ff'` → `'108 182 255'`
  - `accentVars(id: string): Record<string, string>` — `{ '--kz-accent': hex, '--kz-accent-rgb': triplet }`, неизвестный id → янтарь
- Produces: `src/stores/accent.ts` — `accentId: Writable<AccentId>`, `setAccent(id: AccentId): void` (сохраняет в `localStorage['yumi.accent']` и применяет), `initAccent(): void` (читает и применяет к `document.documentElement`)
- Produces: CSS-переменные в `:root` (`_tokens.scss`): `--kz-bg #060608`, `--kz-surface-1/2/3` (белый 4/6/10 %), `--kz-border` (белый 10 %), `--kz-text #f4f1ea`, `--kz-text-2` (66 %), `--kz-text-3` (42 %), `--kz-accent`, `--kz-accent-rgb`, `--kz-radius-sm 12px`, `--kz-radius 14px`, `--kz-radius-lg 16px`, `--kz-blur 20px`, `--kz-topbar-h 76px`, `--kz-font: 'Inter Tight Variable', system-ui, sans-serif`, `--kz-ease: cubic-bezier(.2, .8, .2, 1)`, `--kz-dur-fast 140ms`, `--kz-dur 240ms`
- Rule: модули `src/lib/kinozal/*.ts` импортируют друг друга с расширением `.ts` (для `node --test`) и импортируют извне только типы (`import type`). В `tsconfig.json` включается `"allowImportingTsExtensions": true`.

- [ ] **Step 1: Тесты акцентов** — `tests/ui/accent.test.ts` (`import … from '../../src/lib/kinozal/accent.ts'`):
  - `ACCENTS.map(a => a.id)` равно `['amber','sakura','azure','mint','lilac','scarlet']`
  - `DEFAULT_ACCENT === 'amber'`
  - `accentVars('amber')` равно `{ '--kz-accent': '#f2b84b', '--kz-accent-rgb': '242 184 75' }`
  - `accentVars('nope')` равно `accentVars('amber')`
  - `hexToRgbTriplet('#6cb6ff') === '108 182 255'`
- [ ] **Step 2: Скрипт тестов и проверка, что тест падает**

  `package.json`: `"test": "node --test \"electron/lib/__tests__/*.test.js\" \"tests/ui/*.test.ts\""`.
  Run: `npm test` — Expected: FAIL, модуль `accent.ts` не найден.
- [ ] **Step 3: `accent.ts`, `stores/accent.ts`, `_tokens.scss`.** Шрифт: `npx --yes yarn@1.22.22 add @fontsource-variable/inter-tight`, импорт `@fontsource-variable/inter-tight` в `src/main.ts` и `src/player-main.ts`. `main.scss` подключает `kinozal/tokens`. `initAccent()` вызывается в `src/main.ts` до монтирования.
- [ ] **Step 4: Проверка.** Run: `npm test` — Expected: все тесты проходят (188 + 5). Run: `npx vite build` — Expected: проходит, в `dist/assets` есть `inter-tight-*.woff2`.
- [ ] **Step 5: Commit** — `"feat(kinozal): токены, шрифт Inter Tight, акценты, тесты интерфейса"`

---

### Task 2: Одна палитра — старые темы и шрифты уходят

**Files:**
- Delete: `src/services/themes.ts`, `src/theme-editor-main.ts`, `src/views/theme-editor.ts`, `theme-editor.html`, `src/styles/theme-editor.scss`, `src/styles/fonts-pc.scss`, `src/assets/fonts/` (Hirro Sans, `ibmplexsans`, `inter`, `onest`; сначала `rg` по именам шрифтов)
- Modify: `src/styles/_variables.scss`, `src/App.svelte`, `src/upscale-tool-main.ts`, `electron/windows/tools.js`, `electron/preload.js`, `src/types/electron.d.ts` (окно редактора тем), `vite.config.mts` (вход `theme-editor`), `src/views/Settings/pages/AppearancePage.svelte`, `src/views/Settings/pages/UiKitV2SettingsDemo.svelte`

**Interfaces:**
- Consumes: `ACCENTS`, `setAccent`, `accentId` из задачи 1.
- Produces: `_variables.scss` `:root`: `--color-bg: var(--kz-bg)`, `--color-surface: #111114`, `--color-surface-hover: #18181c`, `--color-border: #232328`, `--color-text: var(--kz-text)`, `--color-text-muted: #a29f97`, `--color-accent: var(--kz-accent)`, `--color-accent-hover: color-mix(in srgb, var(--kz-accent) 82%, #fff)`, `--font-sans: var(--kz-font)`. Ничто больше не пишет эти переменные из JS.
- Produces: «Настройки → Оформление» — блок «Акцент»: шесть круглых образцов с подписью, выбранный обведён. Выбор и светлая/AMOLED-тема, редактор тем и выбор шрифта удалены. Остальные настройки страницы (масштаб и прочие) остаются.

- [ ] **Step 1: Удалить темы, редактор и старые шрифты; переписать `_variables.scss` и блок оформления**
- [ ] **Step 2: Проверка — следов нет**

  Run: `rg -n "services/themes|theme-editor|applyTheme|Hirro|IBM Plex|Onest|ibmplexsans" src electron *.html vite.config.mts`
  Expected: пустой вывод.
- [ ] **Step 3: Сборка и тесты** — svelte-check (≤ 220), `npx vite build`, `npm test`.
- [ ] **Step 4: Смоук (dev).** Фон всех экранов `#060608`, шрифт Inter Tight. В «Оформлении» выбрать «Лазурь» — акцент меняется сразу и сохраняется после перезагрузки.
- [ ] **Step 5: Commit** — `"feat(kinozal): одна тёмная палитра с выбором акцента вместо тем"`

---

### Task 3: Базовые компоненты

**Files:**
- Create: `src/lib/kinozal/format.ts`, `tests/ui/format.test.ts`, `src/components/kz/KzButton.svelte`, `KzIconButton.svelte`, `KzPoster.svelte`, `KzFrame.svelte`, `KzRow.svelte`, `KzMenu.svelte`, `KzSkeleton.svelte`

**Interfaces:**
- Produces: `src/lib/kinozal/format.ts`
  - `ratingLabel(grade: number | null | undefined): string | null` — `4.893` → `'4.89'`, `0`/нет → `null`
  - `ageLabel(raw: number | string | null | undefined): string | null` — как `getAgeRateText` из `views/Release/_utils.ts`: 2 → `'6+'`, 3 → `'12+'`, 4 → `'16+'`, 5 → `'18+'`, 1 → `'0+'`, нет → `null`
  - `progressFraction(positionSec: number, durationSec: number): number` — от 0 до 1, при длительности 0 → 0
  - `episodeLeftLabel(episode: number, positionSec: number, durationSec: number): string` — `(7, 300, 1200)` → `'Серия 7 · осталось 15 мин'`, меньше минуты → `'Серия 7 · меньше минуты'`
- Produces компоненты (всё на `--kz-*`):
  - `KzButton` — `variant: 'primary' | 'glass' | 'round'`, `size?: 'lg' | 'md'` (54 / 40 px), `icon?: string` (svg-разметка), `label?: string`, `hint?: string` (приглушённый текст после подписи), `ariaLabel?`, `disabled?`, `onclick`. Primary — светлая (`--kz-text`) с тёмным текстом и тёплой тенью акцента, glass — стекло, round — квадрат 54×54 со скруглением.
  - `KzIconButton` — `icon`, `label` (aria и подсказка), `dot?: boolean` (точка акцента), `active?`, `onclick`; 40×40, скругление 12 px.
  - `KzPoster` — `item: ReleaseCardData`, `width?: number` (по умолчанию 150, высота по 2:3), `progress?: number | null`, `onclick?` (по умолчанию переход на `/release/{id}`). При наведении картинка увеличивается до 1.04 и проявляются рейтинг и строка «год · эпизоды».
  - `KzFrame` — `image`, `title`, `label?`, `progress?: number | null`, `emphasis?: boolean` (обводка и круглая кнопка «▶» в центре), `width?: number` (по умолчанию 286, высота по 16:9), `onclick`.
  - `KzRow` — `title`, `subtitle?`, `href?` (ссылка «Все»), `children: Snippet`. Горизонтальная прокрутка с кнопками «‹ ›» по краям, которые листают на 80 % ширины и прячутся у края.
  - `KzMenu` — `open` (bindable), `anchor: HTMLElement | null`, `items: { id: string; label: string; icon?: string; danger?: boolean; onSelect: () => void }[]`. Стеклянная панель под якорем, закрывается по Esc, клику снаружи и после выбора, стрелки ↑/↓ двигают фокус.
  - `KzSkeleton` — `width`, `height`, `radius`; мягкая пульсация, без неё при уменьшении движения.

- [ ] **Step 1: Тесты форматирования** — `tests/ui/format.test.ts` с перечисленными значениями.
- [ ] **Step 2: Run** `npm test` — Expected: FAIL, нет `format.ts`.
- [ ] **Step 3: `format.ts` и компоненты.**
- [ ] **Step 4: Проверка** — `npm test` проходит, svelte-check ≤ 220 и без ошибок в `src/components/kz`, `npx vite build`.
- [ ] **Step 5: Commit** — `"feat(kinozal): базовые компоненты — кнопки, постер, кадр, ряд, меню, скелетон"`

---

### Task 4: Новое окно — верхнее меню вместо боковых панелей

**Files:**
- Create: `src/lib/kinozal/nav.ts`, `tests/ui/nav.test.ts`
- Modify: `src/components/TitleBar.svelte` (разметка и стили), `src/styles/titlebar.scss`, `src/components/TitleBarSearchIsland.svelte` (оболочка поля), `src/layout/Layout.svelte`, `src/styles/layout.scss`, `src/components/Page.svelte`, `src/App.svelte` (стартовый маршрут `/`), `src/prefs.ts`
- Delete: `src/components/SidebarNavRail.svelte`, `SidebarNavigation.svelte`, `SidebarPins.svelte`, `src/constants/sidebar-nav.ts`, `src/stores/sidebar-pins.ts`, `src/utils/sidebar-nav-layout.ts` и их стили; из `prefs.ts` — настройки боковой навигации и закреплённых

**Interfaces:**
- Produces: `src/lib/kinozal/nav.ts`
  - `type TopNavId = 'home' | 'catalog' | 'schedule' | 'bookmarks' | 'feed'`
  - `TOP_NAV: readonly { id: TopNavId; label: string; href: string }[]` — Главная `/`, Каталог `/catalog`, Расписание `/schedule`, Закладки `/bookmarks`, Лента `/feed`
  - `activeNavId(path: string): TopNavId | null` (query отбрасывается)
- Produces: `Page.svelte` — проп `underTopBar?: boolean` (по умолчанию `false` → отступ сверху `var(--kz-topbar-h)`). Layout передаёт `underTopBar` для `/`.
- Верхняя панель:
  - `position: absolute` над содержимым, высота `var(--kz-topbar-h)`, вся панель — `-webkit-app-region: drag`, интерактивные элементы — `no-drag`.
  - Стекло (`rgba(6,6,8,.72)`, blur 20 px, нижняя линия `--kz-border`), когда `#content` прокручен больше чем на 8 px; иначе прозрачная. При смене маршрута сбрасывается.
  - Слева знак `yumi-mark.svg` (28 px) и слово «Yumi» (800, трекинг −0.04em) с точкой акцента, как в макете. Рядом компактные «назад/вперёд» *(моё решение: без адресной строки иначе нечем вернуться)*.
  - По центру `TOP_NAV`, у активного пункта точка 4 px цвета акцента снизу.
  - Справа:
    - поле поиска (стекло, 260 px, подсказка `Ctrl K`), открывает существующий поиск;
    - индикатор обновления (как сейчас);
    - кнопка загрузок — только при активных загрузках, кольцо прогресса `conic-gradient`, ведёт на `/downloads`;
    - колокольчик — только при входе, точка при непрочитанных;
    - аватар с `KzMenu`:
      - со входом: «Профиль», «Коллекции» (`/collections`), «Загрузки», «Настройки», «Выйти»;
      - гостю: «Войти», «Загрузки», «Настройки»;
    - кнопки окна (как сейчас).
- Боковые панели (расписание, профиль, настройки, комментарии) остаются выезжающими панелями, как сейчас. Закреплённые в боковой панели тайтлы убираются без замены *(моё решение: их роль берут ряды главной и «Закладки»)*.

- [ ] **Step 1: Тесты меню** — `tests/ui/nav.test.ts`:
  - `/` → `home`
  - `/catalog`, `/catalog?tab=ongoing`, `/overview/popular`, `/collections`, `/collections/my`, `/filtered` → `catalog`
  - `/schedule` → `schedule`
  - `/bookmarks` → `bookmarks`
  - `/feed`, `/article/5`, `/channel/3` → `feed`
  - `/release/1`, `/downloads`, `/search` → `null`
- [ ] **Step 2: Run** `npm test` — Expected: FAIL, нет `nav.ts`.
- [ ] **Step 3: `nav.ts`, новая панель, Layout без боковых панелей, удаление их кода**
- [ ] **Step 4: Проверка — следов нет:** `rg -n "SidebarNavRail|SidebarNavigation|SidebarPins|sidebar-pins|sidebar-nav" src` — Expected: пусто. Затем `npm test`, svelte-check, `npx vite build`.
- [ ] **Step 5: Смоук (dev, 1280×800):**
  - каждый пункт меню открывает свой раздел, точка стоит на нём;
  - все пункты меню аватара работают;
  - `Ctrl K` открывает поиск;
  - на длинной странице панель при прокрутке становится стеклянной;
  - гость: нет колокольчика, в меню «Войти»;
  - `resize_window` 900×600 и 2560×1440: ничего не налезает.
- [ ] **Step 6: Commit** — `"feat(kinozal): верхнее меню вместо боковых панелей"`

---

### Task 5: Каталог забирает списки старой главной, обзор вливается в главную

**Files:**
- Move: `src/views/Home.svelte` → `src/views/Catalog.svelte` (нынешний `Catalog.svelte` с одними рекомендациями удаляется: рекомендации станут рядом главной)
- Modify: `src/App.svelte` (`/catalog` → Catalog; `/overview` → `replacePath('/')`; `/` временно показывает Catalog до задачи 6)
- Delete: `src/views/Overview.svelte`, неиспользуемые компоненты `src/components/overview/*` (сначала `rg -l` по каждому: `OverviewReleaseCarousel` нужен расписанию), `src/utils/overview-override.ts`, стили обзора, которые больше нигде не нужны

**Interfaces:**
- Produces: `/catalog?tab=<HomeTabId>` открывает нужную вкладку (`anime | donghua | latest | ongoing | announced | completed | movies | ova | my`). Неизвестное значение → вкладка по умолчанию. Ключи сохранённого состояния прежние.
- Consumes: `activeNavId('/catalog?...') === 'catalog'` из задачи 4.

- [ ] **Step 1: Переезд, параметр `tab`, перенаправление `/overview`, удаление обзора**
- [ ] **Step 2: Проверка:** svelte-check, `npx vite build`, `npm test`.
- [ ] **Step 3: Смоук (dev):**
  - `/catalog` — вкладки и бесконечная лента работают;
  - `/catalog?tab=ongoing` открывает «Онгоинги»;
  - `/overview` уводит на `/`;
  - расписание по-прежнему показывает карусели;
  - открываются популярное, коллекции, мои коллекции, загрузки, профиль, настройки.
- [ ] **Step 4: Commit** — `"feat(kinozal): каталог со списками старой главной, обзор убран"`

---

### Task 6: Новая главная — герой и ряды

**Files:**
- Create: `src/lib/kinozal/hero.ts`, `tests/ui/hero.test.ts`, `src/components/kz/KzHero.svelte`, `src/services/home-feed.ts`, `src/views/Home.svelte` (новая)
- Modify: `src/App.svelte` (`/` → новая Home), `src/layout/Layout.svelte` (`underTopBar` для `/`)
- Delete: `src/components/HomeContinueWatching.svelte`, `src/components/DiscoverHero.svelte` и прочие компоненты старой главной, если после переезда в задаче 5 их использует только новая главная (сначала `rg -l`)

**Interfaces:**
- Produces: `src/lib/kinozal/hero.ts`
  - `interface HeroBannerInput { id: number; title: string; description: string; image: string; imageAnimation: string; type: number; action: string }` — по форме совпадает с `OverviewBanner`
  - `interface HeroFallbackInput { id: number; title: string; description: string; image: string }`
  - `interface HeroSlide { key: string; title: string; description: string; image: string; video: string | null; link: { kind: 'release' | 'collection' | 'external'; target: string } | null; releaseId: number | null }`
  - `bannerReleaseId(b: HeroBannerInput): number | null` — `type === 1` и целое `action > 0`
  - `pickHeroSlides(banners: HeroBannerInput[], fallback: HeroFallbackInput[], max = 6): HeroSlide[]`:
    - баннеры без картинки отбрасываются, пустое `imageAnimation` → `video: null`;
    - тип 1 → release, 2 → external, 3 → collection;
    - без баннеров — слайды из `fallback`: release, без видео;
    - не больше `max`.
  - `slideDurationMs(videoDurationSec: number | null | undefined, baseSec = 8): number` — нет видео или невалидно → `8000`; 3 с → `9000` (три проигрывания); 20 с → `20000`
  - `heroAutoplay(o: { reducedMotion: boolean; hidden: boolean; hovered: boolean; inView: boolean }): boolean` — `true`, только если не reducedMotion, не hidden, не hovered и inView
  - `heroMeta(raw: Record<string, unknown>): { rating: string | null; year: string | null; genres: string | null; age: string | null; episodes: string | null }`:
    - жанры — первые три с заглавной буквы через `' · '`;
    - эпизоды — `'10 из 12 эп'`, без общего числа — `'10 эп'`;
    - использует `ratingLabel` и `ageLabel` из `./format.ts`.
- Produces: `src/services/home-feed.ts`
  - `loadHomeFeed(): Promise<HomeFeed>`
  - `HomeFeed = { slides: HeroSlide[]; continue: ContinueItem[]; ongoing: ReleaseCardData[]; watching: ReleaseCardData[]; collections: CollectionCardData[]; announced: ReleaseCardData[]; discussing: ReleaseCardData[]; recommendations: ReleaseCardData[] }`
  - источники:
    - баннеры, `watching`, `discussing`, `collectionsWeek`, `recommendations` — из `loadOverviewData()`;
    - `ongoing`/`announced` — `release.filter(0, toIpcArgs(getHomeTabFilterArgs('ongoing' | 'announced')), true)`;
    - `continue` — только со входом: `history.all(0)`, первые 12, к каждому `fetchWatchProgress`;
  - каждый источник независим (`Promise.allSettled`), упавший ряд пуст и не показывается.
  - `ContinueItem = { card: ReleaseCardData; image: string; episode: number | null; progress: WatchProgress | null }`
- Герой (`KzHero`):
  - **Размер и фон.** Во всю ширину, высота `clamp(560px, 78vh, 820px)`. Фон — картинка слайда, у активного слайда поверх `<video muted loop playsinline>` из `video`. Ошибка видео → остаётся картинка. Градиенты как в макете A.
  - **Текст слева:**
    - метка цвета акцента — `episodes` у онгоинга, иначе «Рекомендуем»;
    - название — 800, до 72 px, `clamp`, трекинг −0.045em;
    - строка `heroMeta`: ★ рейтинг · год · жанры · знак возраста;
    - описание — до 3 строк.
  - **Кнопки:**
    - «Смотреть» — только у релиза, подсказка — номер серии из `loadContinueTarget`; открывает `openWatchModal(id, title)`;
    - «В закладки» — только у релиза: `requireAuth()`, затем `release.setListStatus(id, 2)` и тост «Добавлено в «В планах»». Если релиз уже в списке — подпись «В списке», кнопка неактивна;
    - круглая «i» ведёт по `link`.
  - **Миниатюры.** Справа внизу три следующих слайда, у активного полоса таймера 3 px цвета акцента. Клик переключает.
  - **Автопрокрутка** по `slideDurationMs` при `heroAutoplay(...)`: hidden — `document.hidden`, inView — IntersectionObserver, hovered — наведение на героя. Смена слайда — кроссфейд 600 мс, текст всплывает на 12 px. При уменьшении движения смена мгновенная, видео не запускается.
- Ряды главной (через `KzRow`, начинаются, наезжая на низ героя), порядок:
  1. «Продолжить просмотр» — `KzFrame`, кадр — скриншот или постер, `episodeLeftLabel`, первый с `emphasis`;
  2. «Сейчас выходит» → «Все» `/catalog?tab=ongoing`;
  3. «Популярное сейчас» (`watching`) → `/overview/popular`;
  4. «Коллекции недели» — `KzFrame` с обложкой коллекции → `/collections`;
  5. «Анонсы» → `/catalog?tab=announced`;
  6. «Обсуждают»;
  7. «Рекомендации».
  Пока данные грузятся — `KzSkeleton` той же геометрии.

- [ ] **Step 1: Тесты героя** — `tests/ui/hero.test.ts`:
  - `bannerReleaseId({type:1, action:'123'})` → `123`; `{type:2, action:'https://x'}` → `null`
  - `pickHeroSlides`:
    - баннер без `image` отброшен;
    - `imageAnimation:''` → `video: null`;
    - тип 3 → `link.kind 'collection'`;
    - пустые баннеры + два fallback → два слайда release;
    - восемь баннеров при `max 6` → шесть
  - `slideDurationMs(null)` → `8000`, `(3)` → `9000`, `(20)` → `20000`, `(NaN)` → `8000`
  - `heroAutoplay` — `true` только при `{reducedMotion:false, hidden:false, hovered:false, inView:true}`, любое отклонение → `false`
  - `heroMeta({grade:4.893, year:'2026', genres:'драма, тайна, медицина, история', age_rating:4, episodes_released:10, episodes_total:12})` → `{rating:'4.89', year:'2026', genres:'Драма · Тайна · Медицина', age:'16+', episodes:'10 из 12 эп'}`
- [ ] **Step 2: Run** `npm test` — Expected: FAIL, нет `hero.ts`.
- [ ] **Step 3: `hero.ts`, `home-feed.ts`, `KzHero`, новая `Home.svelte`, маршрут и `underTopBar`**
- [ ] **Step 4: Проверка** — `npm test`, svelte-check (≤ 220), ESLint (≤ 44), Stylelint (≤ 24), `npx vite build`.
- [ ] **Step 5: Смоук (dev):**
  - герой показывает видео или картинку и сам листается;
  - миниатюры переключают слайды;
  - «Смотреть» открывает окно выбора серии, «i» — тайтл;
  - ряды прокручиваются, ссылки «Все» ведут куда надо;
  - гость: нет «Продолжить», «В закладки» просит войти;
  - `resize_window` 900×600, 1440×900 и 2560×1440 — скриншоты;
  - консоль без ошибок, в сети нет `anixapp`.
- [ ] **Step 6: Commit** — `"feat(kinozal): новая главная — герой на весь экран и ряды"`

---

### Task 7: Итоговая проверка части 1а и показ владельцу

**Files:**
- Create: `docs/superpowers/baseline-stage1a.md`

- [ ] **Step 1: Все проверки разом** — svelte-check, ESLint, Stylelint, `npm test`, `npx vite build`. Числа записать в `baseline-stage1a.md`: должно быть не хуже этапа 0.
- [ ] **Step 2: Electron.** `npx yarn@1.22.22 electron:dev`: окно, перетаскивание за верхнюю панель, кнопки окна, двойной клик разворачивает окно.
- [ ] **Step 3: Показ.** Скриншоты главной (герой, ряды), каталога и меню аватара при 1440×900 — владельцу. Этап 1б (страница тайтла, плеер) начинается после его отзыва.
- [ ] **Step 4: Commit** — `"docs: итоги этапа 1а"`
