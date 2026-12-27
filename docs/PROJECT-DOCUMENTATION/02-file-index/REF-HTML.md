# Справочник: HTML-файлы

## `index.html` (вход в SPA)

Структура:

```html
<head>
  4 CSS: styles.css, game.css, redesign.css, design-system.css
  <title>SABER WORKSHOP</title>
  meta: charset, viewport, theme-color (#0b1020)
  68 <script defer> в фиксированном порядке
</head>
<body>
  <header id="hud" class="hud" hidden></header>
  <main id="app" class="app game-app" aria-live="polite"></main>
  <nav id="dock" class="dock" aria-label="Основная навигация" hidden></nav>
  <div id="toasts" class="toasts" aria-live="polite" aria-atomic="false"></div>
  <dialog id="dialog" aria-label="Сообщение мастерской"></dialog>
  <noscript>Для работы мастерской включите JavaScript в браузере.</noscript>
</body>
```

- Язык документа: `lang="ru"`.
- Порядок скриптов: ядро → данные → игра → мастерская → бой → экраны → `main.js`.
- Полный порядок — в [`../01-architecture/BOOT-SEQUENCE.md`](../01-architecture/BOOT-SEQUENCE.md).

## Прототипы и статические страницы в корне

| Файл | Назначение |
|---|---|
| `catalog.html` | Прототип каталога |
| `constructor-1.html` … `constructor-4.html` | Прототипы шагов конструктора |
| `preview-catalog.html`, `preview-editor.html` | Прототипы предпросмотра |
| `settings.html` | Прототип настроек |
| `pages.html` | Страница-навигация по прототипам |
| `notice-delete.html`, `notice-duplicate.html`, `notice-full.html`, `notice-success.html`, `notice-unsaved.html` | Макеты уведомлений/диалогов |

Эти файлы относятся к ранней версии интерфейса и не участвуют в hash-маршрутизации SPA
(`index.html`). Их актуальное состояние и назначение стоит уточнить перед удалением
(см. `../08-project/KNOWN-DEBT.md`).
