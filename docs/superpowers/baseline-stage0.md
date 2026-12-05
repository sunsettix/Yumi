# Базовая линия этапа 0

Снято 2026-12-05 на исходниках AnixApp 0.1.68 (коммит `bcd2280`), Node 24.16, Windows.

## До

| Проверка | Команда | Результат |
|---|---|---|
| Сборка фронтенда | `npx vite build` | проходит (3009 модулей) |
| Тесты Electron | `node --test "electron/lib/__tests__/*.test.js"` | 177 / 177 |
| Типы | `npx svelte-check --tsconfig ./tsconfig.json --tsgo` | 285 ошибок, 24 предупреждения, 71 файл с проблемами |
| ESLint | `npx eslint .` | 4126 ошибок, 1050 предупреждений (в основном `no-unused-expressions` — 3712) |
| Stylelint | `npx stylelint "src/**/*.{scss,css}" "src/**/*.svelte"` | 34 ошибки |

Замечания:
- В исходнике `svelte-check` не запускался вообще: TypeScript 7 требует рядом TypeScript 6 и флаг `--tsgo`. Добавлены `typescript@~6` и `@typescript/native` (= TypeScript 7.0.2), скрипт `check` переведён на `--tsgo`.
- `node --test electron/lib/__tests__/` с папкой в Node 24 не работает, нужен глоб `"electron/lib/__tests__/*.test.js"`.

Правило этапа 0: числа ошибок не должны расти.

## После

(заполняется в задаче 10)
