# Форматы сохранений

Реализация: `js/core/storage.js`. Все данные — в `localStorage` (JSON).

## Ключи

| Ключ | Назначение |
|---|---|
| `sword-workshop.v2` | Мастерская: мечи, черновик, аудио, `partsVersion` |
| `sword-workshop.v2.before-five-parts` | Резервная копия до расширения каталога деталей |
| `saber-workshop.game.v1` | Состояние игры |
| `saber-workshop.prefs` | Настройки интерфейса (`reducedMotion`, `bigUi`) |
| `<ключ>.backup` | Резервная копия (`backup(key)`) |
| `<ключ>.before-import` | Резервная копия перед импортом |
| `<ключ>.corrupt.<timestamp>` | Копия повреждённых данных |

## `sword-workshop.v2`

```json
{
  "swords": [
    {
      "id": "sword-...",
      "name": "Клинок",
      "handle": 0,
      "emitter": 0,
      "crystal": 0,
      "hue": 120,
      "quality": 0,
      "qualityRoll": 0,
      "origin": "built"
    }
  ],
  "draft": { "id": null, "name": "...", "handle": 0, "emitter": 0, "crystal": 0, "hue": 120, "dirty": true },
  "audio": { "music": 70, "sound": 70, "lastMusic": 70, "lastSound": 70 },
  "partsVersion": 3
}
```

- `handle` 0..4, `emitter` 0..4, `crystal` 0..6, `hue` 0..360.
- `quality` 0..4 (ступень), `qualityRoll` 0..9 (бросок), `origin` ≤ 16 символов
  (по умолчанию `built`).
- Имя меча ≤ 40 символов; `normalizeSword` обрезает.
- `draft.id` — `null` для нового черновика; `draft.dirty` — признак несохранённых изменений.

## `saber-workshop.game.v1`

Полная структура — в [`../03-systems/STATE-AND-PERSISTENCE.md`](../03-systems/STATE-AND-PERSISTENCE.md).
При записи `writeGame` обновляет `meta.updatedAt` и увеличивает `meta.revision`.

## `saber-workshop.prefs`

```json
{ "reducedMotion": false, "bigUi": false }
```

## Резервные копии и повреждённые данные

- `backup(key, tag)` — копирует сырое значение в `key.<tag>` (по умолчанию `.backup`).
- `preserveCorrupt(key, raw)` — сохраняет повреждённые данные в `key.corrupt.<timestamp>`
  и выводит `console.warn`.
- `diagnostics()` — список ключей `sword-workshop*`, `saber-workshop*`, `sword-settings*`
  с типом (`workshop`, `game`, `backup`, `corrupt`, `other`) и размером в байтах.

## Экспорт / импорт

`exportAll()` →

```json
{
  "app": "saber-workshop",
  "version": "2.0.0",
  "exportedAt": "ISO-дата",
  "workshop": { "...": "sword-workshop.v2" },
  "game": { "...": "saber-workshop.game.v1" }
}
```

`importAll(text)`:
- проверяет `payload.app === 'saber-workshop'`;
- проверяет `workshop.swords` (массив) и `game.player`/`game.meta`;
- создаёт резервные копии `*.before-import`;
- записывает мастерскую и игру;
- возвращает `{ ok }` или `{ ok: false, reason }`.

## Обработка ошибок

- `read` возвращает `{ ok: false, missing: true }` или `{ ok: false, corrupt: true, raw }`.
- `write` возвращает `{ ok: false, reason: 'quota' | 'error' | 'serialize' }`.
- При `QuotaExceededError` предыдущее сохранение не повреждается.

## Ограничения

- Данные не синхронизируются между браузерами/устройствами.
- Очистка данных браузера удаляет прогресс.
- Для файлового запуска (`file://`) используйте тот же путь к `index.html`.
