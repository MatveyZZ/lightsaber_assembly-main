# Экономика и поставщик

Модули: `js/game/economy.js`, `js/game/orders.js` (`supply`).

## Кредиты

- `player.credits` — единственная валюта.
- `addCredits(amount, reason)` — начисление/списание с записью в `ledger`
  (`{ at, amount, reason }`, до 60 записей).
- Источник: продажи, награды, исследование, подземелья, мини-игры, выживание, испытания.
- Расход: покупки, перелёты, отдых, крафт, улучшения мастерской и корабля.

## Цены

- `economy.price(itemId, kind)`:
  - `kind === 'sell'` → `max(1, round(price * 0.5))`;
  - иначе для `material`/`crystal` → `round(price * supplyMult())` (склад мастерской).
- `economy.shopStock(npcId)` — ассортимент NPC:
  - базовая цена `price(item) * discount`;
  - скидка по репутации фракции: `>= 40` → ×0.9, `>= 10` → ×0.95, иначе ×1.

## Покупка и продажа

- `economy.buy(itemId, qty, options)` — проверка кредитов и места; `options.price`
  фиксирует цену (поставщик), `options.reason` — причина в `ledger`.
- `economy.sell(uid, qty)` — продажа предмета; `key` нельзя продать; цена 50%.
- `economy.sellSword(swordId)` — продажа меча:
  - нельзя продать последний меч;
  - `base = 40 + damage * 3 + crit * 100`;
  - `total = round(base * tier.priceMult * showcaseMult)`.
- `economy.repairSwordCost(sword)` — `20 + (sword.hue % 7)` (заглушка ремонта).

## Поставщик мастерской

- Ассортимент: 3 позиции в игровой день (`SUPPLY_RULES.perDay = 3`), обновляется при
  смене дня (`supply.refresh()` идемпотентна).
- Пулы: `SUPPLY` — `base` (доступно всегда), `rare` (репутация ≥ 20), `costly` (репутация ≥ 50).
- Одна базовая позиция входит всегда; остальные — из доступного по репутации пула без
  повторов.
- Скидка (`supply.discount()`):
  - репутация: `+5%` с 40, `+10%` с 70;
  - склад (`storage`): `+5/10/15%`;
  - суммарно не более `maxDiscount = 25%`.
- `supply.price(itemId)` — `max(1, round(item.price * (1 − total)))`.
- `supply.buy(itemId, qty)` — покупка только сегодняшней позиции через `economy.buy`.
- `supply.summary()` — сводка для экрана: день, позиции, скидка, пулы.

## Журнал (`economy.transactions()`)

`ledger` — последние транзакции для экрана профиля/кошелька.
