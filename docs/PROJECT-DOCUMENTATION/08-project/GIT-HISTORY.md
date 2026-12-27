# История версий

## Состояние репозитория

- Ветка: `main`.
- HEAD: `c232047` («Game UI»), синхронизирован с `origin/main`.
- Всего коммитов: 9.
- Рабочее дерево на момент аудита: изменения документации не зафиксированы (отчёты
  этапов и `docs/PROJECT-DOCUMENTATION/` добавлены в рабочей копии).

## История (от старых к новым)

| Хеш | Сообщение |
|---|---|
| `2adf0f4` | first commit |
| `fa08d55` | Fix audio hum, inventory UID removal and state merge; extend smoke tests (tag: `pre-visual-qa`) |
| `3cf594e` | Stabilize RPG, restore workshop visuals and complete browser QA |
| `bb27f22` | Fix interface layout, create screen selectors and workshop scaling (ветка `backup/pre-redesign-2026-12-12`) |
| `19d2ffa` | Add real-time lightsaber combat arena with physics, AI, abilities and tutorial |
| `43ae32e` | Stage 1A/1B: global visual redesign + docs/global-redesign |
| `26dc8db` | Stage 2: workshop systems — orders, quality, upgrades, supplier, reputation, dismantling (sub-stages 2.1–2.7) |
| `78deb0d` | Finalize global UI and UX polish |
| `c232047` | Game UI (HEAD) |

## Ветки и теги

- `backup/pre-redesign-2026-12-12` — резервная копия до редизайна (на `bb27f22`).
- `pre-visual-qa` (tag) — на `fa08d55`.

## Этапы разработки (по отчётам)

- Стадии 1A/1B — глобальный редизайн.
- Стадии 2.1–2.7 — системы мастерской (заказы, качество, улучшения, поставщик,
  репутация, разборка).
- Стадии 3–9 — мир, подземелья, корабль, сюжет, мини-игры, выживание, испытания,
  кодекс, советы, стойки, боевые системы.
- Финальная шлифовка UI/UX — отчёт `FINAL-POLISH-REPORT.md`.

## Примечание

- `git status` в рабочей копии может выполняться долго из-за большого количества
  ассетов; на время аудита это не блокировало работу.
- Коммит `78deb0d` («Finalize global UI and UX polish») упоминается в
  `FINAL-POLISH-REPORT.md`; в истории это предок HEAD (`c232047`).
