'use strict';
/* Развитие мастерской (STAGE-2-PLAN §7.2): 7 улучшений × 3 уровня.
   Все эффекты — численные и применяются в существующих функциях расчёта.
   Инвентарь, конструктор и архитектура боя не затрагиваются. */
(function () {
  const SW = window.SW;
  const U = SW.util;

  const upgrades = SW.game.upgrades = {};

  const TABLE = SW.data.workshop.UPGRADES;

  /* Базовый уровень мастерской: см. masterLevel(). */
  const BASE_LEVEL = 1;

  function data() { return SW.game.data; }

  function levels() {
    const d = data();
    if (!d || !d.workshopUp || !d.workshopUp.levels) return {};
    return d.workshopUp.levels;
  }

  upgrades.TABLE = TABLE;

  upgrades.entry = function (id) {
    return SW.data.workshop.upgrade(id);
  };

  upgrades.list = function () {
    return TABLE.slice();
  };

  upgrades.level = function (id) {
    const entry = upgrades.entry(id);
    if (!entry) return 0;
    return U.int(levels()[id], 0, 3);
  };

  upgrades.maxLevel = 3;

  /* Стоимость следующего уровня: кредиты и материалы. null — уровень максимальный. */
  upgrades.cost = function (id) {
    const entry = upgrades.entry(id);
    if (!entry) return null;
    const level = upgrades.level(id);
    if (level >= upgrades.maxLevel) return null;
    const step = level;
    return {
      level: level + 1,
      credits: entry.cost[step],
      mats: entry.mats.map(function (mat) {
        return { id: mat.id, qty: mat.qty[step], name: (SW.data.item(mat.id) || {}).name || mat.id };
      })
    };
  };

  /* Уровень мастерской = floor(сумма уровней / 3), но не ниже базового 1 и не выше 7.
     Базовый уровень обязателен: по §7.2.1 первая ступень требует уровень мастерской 1,
     а floor(0/3) = 0 — без базы первая покупка была бы невозможна (тупик). */
  upgrades.masterLevel = function () {
    const total = TABLE.reduce(function (sum, entry) { return sum + upgrades.level(entry.id); }, 0);
    return U.clamp(Math.floor(total / 3), BASE_LEVEL, SW.data.workshop.MASTER_MAX);
  };

  upgrades.BASE_LEVEL = BASE_LEVEL;

  upgrades.masterProgress = function () {
    const total = TABLE.reduce(function (sum, entry) { return sum + upgrades.level(entry.id); }, 0);
    const level = upgrades.masterLevel();
    return {
      level: level,
      total: total,
      max: TABLE.length * upgrades.maxLevel,
      /* Очки до следующего уровня мастерской; на максимуме — 0. */
      toNext: level >= SW.data.workshop.MASTER_MAX ? 0 : (level + 1) * 3 - total
    };
  };

  upgrades.canBuy = function (id) {
    const entry = upgrades.entry(id);
    if (!entry) return { ok: false, reason: 'Улучшение не найдено.' };
    if (!data()) return { ok: false, reason: 'Нет персонажа.' };
    const level = upgrades.level(id);
    if (level >= upgrades.maxLevel) return { ok: false, reason: 'Достигнут максимальный уровень.' };

    const price = upgrades.cost(id);
    const master = upgrades.masterLevel();
    const required = entry.req[level];
    if (master < required) {
      return { ok: false, reason: 'Нужен уровень мастерской ' + required + ' (сейчас ' + master + ').' };
    }
    if (data().player.credits < price.credits) {
      return { ok: false, reason: 'Недостаточно кредитов: нужно ' + price.credits + '.' };
    }
    for (let i = 0; i < price.mats.length; i++) {
      const mat = price.mats[i];
      if (!SW.game.inventory.has(mat.id, mat.qty)) {
        return { ok: false, reason: 'Не хватает: ' + mat.name + ' ×' + mat.qty };
      }
    }
    return { ok: true, price: price };
  };

  upgrades.buy = function (id) {
    /* canBuy() перепроверяется внутри buy(): повторный вызов не списывает дважды. */
    const check = upgrades.canBuy(id);
    if (!check.ok) return check;

    const entry = upgrades.entry(id);
    const price = check.price;

    price.mats.forEach(function (mat) {
      SW.game.inventory.remove(mat.id, mat.qty, { silent: true });
    });
    if (price.credits) SW.game.addCredits(-price.credits, 'Улучшение: ' + entry.name);

    levels()[id] = upgrades.level(id) + 1;
    SW.game.changed('upgrade');

    const level = upgrades.level(id);
    SW.ui.toast(entry.name + ': уровень ' + level, 'success', 2600);
    SW.events.emit('workshop:upgrade', { id: id, level: level });
    SW.game.progress.checkAchievements();
    return { ok: true, id: id, level: level, price: price };
  };

  /* Численный эффект текущего уровня (для расчётов в других модулях). */
  upgrades.value = function (id) {
    const entry = upgrades.entry(id);
    if (!entry) return 0;
    return entry.values[U.int(upgrades.level(id), 0, upgrades.maxLevel)] || 0;
  };

  /* Множитель цены продажи меча от витрины. */
  upgrades.sellMult = function () {
    return 1 + upgrades.value('showcase');
  };

  /* Скидка на закупку у поставщика от склада. */
  upgrades.supplyMult = function () {
    return 1 - upgrades.value('storage');
  };

  upgrades.summary = function () {
    return {
      master: upgrades.masterLevel(),
      progress: upgrades.masterProgress(),
      rep: data() ? data().workshopUp.rep : 0,
      entries: TABLE.map(function (entry) {
        const level = upgrades.level(entry.id);
        return {
          id: entry.id,
          name: entry.name,
          icon: entry.icon,
          level: level,
          max: upgrades.maxLevel,
          effect: level ? entry.effectLabel(entry.values[level]) : 'нет улучшения',
          next: level < upgrades.maxLevel ? entry.effectLabel(entry.values[level + 1]) : null,
          cost: upgrades.cost(entry.id),
          canBuy: upgrades.canBuy(entry.id)
        };
      })
    };
  };
})();
