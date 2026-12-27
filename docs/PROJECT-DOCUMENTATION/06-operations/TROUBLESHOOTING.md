# Диагностика проблем

## Приложение не запускается / чёрный экран

1. Откройте DevTools → Console — есть ли ошибки загрузки скриптов.
2. Проверьте, что `index.html` открыт из корня проекта и все 68 `<script defer>` доступны.
3. Проверьте `SW.version` в консоли.
4. Убедитесь, что браузер поддерживает `<dialog>` и Web Audio.

## Не сохраняется прогресс

1. `SW.storage.available()` → `true`.
2. `SW.storage.diagnostics()` — наличие ключей `saber-workshop.game.v1`, `sword-workshop.v2`.
3. Проверьте, не открыт ли `file://` с другим путём (сохранения привязаны к origin/пути).
4. Ошибка `quota` — очистите место в `localStorage` или удалите старые резервные копии.
5. Приватный режим браузера может блокировать `localStorage`.

## Сохранение повреждено

- При загрузке создаётся копия `*.corrupt.<timestamp>`.
- Восстановите вручную из `*.backup` / `*.before-import` / `*.before-five-parts`:
  DevTools → Application → Local Storage → скопировать значение в основной ключ.
- Или используйте импорт сохранения на экране `settings`.

## Пропал звук

- Звук включается после первого действия пользователя.
- Проверьте `SW.audio.settings` и громкости на экране `settings`.
- Проверьте, не скрыта ли вкладка (аудио приостанавливается).
- `SW.audio.suspend()` / `resume()`.

## Не грузятся изображения

- `python tools/check_assets.py`.
- Проверьте пути в `css/game.css` (`--sw-art`) и `js/data/*`.
- Убедитесь, что файлы лежат в `assets/`.

## Ошибки в бою

- Проверьте консоль (`pageerror`).
- Убедитесь, что экипирован меч (`derived.equippedSword()`).
- Проверьте `SW.game.derived.combatStats()`.
- Для подземелий — `explore.getPendingDungeon()`.

## Экран не обновляется

- `SW.game.changed('debug')` или `SW.router.rerender()`.
- Проверьте подписку экрана на `game:changed`.

## Тесты падают

- Запускайте из корня проекта.
- Для browser-QA установите Playwright в `tools/browser-qa/`.
- Проверьте, что порт `4173` свободен (или задайте `QA_BASE`).

## Сброс

- Экран `settings` → сброс сохранений.
- Или удалите ключи `saber-workshop.*` и `sword-workshop.*` в DevTools.
