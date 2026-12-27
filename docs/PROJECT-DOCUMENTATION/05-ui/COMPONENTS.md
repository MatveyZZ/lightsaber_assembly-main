# Компоненты интерфейса

Реализация: `js/core/ui.js`, `css/game.css`, `css/design-system.css`.

## HUD (`#hud`)

- Портрет персонажа, имя, уровень, полоса опыта.
- HP и энергия (полосы с числами).
- Кредиты, игровой день.
- Активный спутник/статус (если есть).
- Скрывается на экранах с `shell: false`.

## Док (`#dock`)

12 пунктов (`NAV`), группы: Игра, Мастерская, Персонаж, Прогресс, Система.
Основные пункты (`primary`) показываются на мобильных, остальные — в меню «Ещё»
(`dockSheet`).

| id | label | nav | primary |
|---|---|---|---|
| `home` | Хаб | `home` | да |
| `galaxy` | Галактика | `galaxy` | да |
| `planet` | Планета | `planet/<текущая>` | нет |
| `workshop` | Мастерская | `catalog` | да |
| `craft` | Крафт | `craft` | нет |
| `inventory` | Инвентарь | `inventory` | да |
| `profile` | Персонаж | `profile` | нет |
| `skills` | Навыки | `skills` | да |
| `quests` | Задания | `quests` | да |
| `achievements` | Достижения | `achievements` | нет |
| `collections` | Коллекции | `collections` | нет |
| `settings` | Настройки | `settings` | нет |

Без персонажа пункты, кроме `home` и `settings`, заблокированы (`data-locked`).

## Тосты (`#toasts`)

- `SW.ui.toast(message, kind, ms)`.
- Виды: `success`, `danger`, `reward`, иначе нейтральный.
- Автоскрытие, `aria-live="polite"`.

## Диалоги (`#dialog`)

- `SW.ui.dialog({ title, body, actions, ... })` — модальное окно на `<dialog>`.
- `dialog.close()`, `dialog.isOpen()`, `dialog.error(text)`.
- `SW.ui.confirm(...)` — подтверждение.
- Кнопки с `data-dlg="index"`.

## UI-хелперы

| Функция | Назначение |
|---|---|
| `icon(name, cls)` | SVG-иконка 12×12 из `ICONS` |
| `assetIcon(n, label, action, extra)` | PNG-иконка `asset-NNN.png` |
| `metal()`, `bar()`, `panel()`, `chip()` | Декоративные элементы |
| `lockNote(text)` | Заглушка заблокированного раздела |
| `rarity(rarity)`, `rarityName(rarity)` | Бейдж редкости |
| `portrait(player)` | Портрет персонажа |
| `enemySprite(id)` | Спрайт врага |
| `planetIcon(id)` | Иконка планеты |
| `locationArt(loc)` | Арт локации |
| `itemIcon(item)` | Иконка предмета |

## Навигационные атрибуты

| Атрибут | Действие |
|---|---|
| `data-act="name"` | `currentDef.actions[name]` — функция `(el, event)` |
| `data-nav="path"` | `router.navigate(path)` |
| `data-ui="back"` | `ui.back()` |
| `data-ui="dock-more"` | `ui.dockSheet()` |
| `data-dlg="index"` | Кнопка диалога |

## Формы

- `onInput(event)` / `onChange(event)` экрана обрабатывают поля.
- Все значения экранируются перед вставкой в HTML.
