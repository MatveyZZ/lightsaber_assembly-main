'use strict';
/* Этап 3: корабль — улучшения, их числовые эффекты и события в пути.
   Эффекты подключаются в существующие расчёты (derived, world.travel). */
(function () {
  const SW = window.SW;
  const U = SW.util;

  const ship = SW.game.ship = {};

  function data() { return SW.game.data; }

  ship.TABLE = SW.data.explore.shipUpgrades;

  ship.entry = function (id) { return SW.data.explore.shipUpgrade(id); };

  ship.level = function (id) {
    const d = data();
    if (!d || !d.ship) return 0;
    return U.int(d.ship.upgrades[id], 0, 3);
  };

  ship.cost = function (id) {
    const entry = ship.entry(id);
    if (!entry) return null;
    const level = ship.level(id);
    if (level >= 3) return null;
    const step = entry.levels[level];
    return {
      level: level + 1,
      credits: step.cost,
      mats: step.mats.map(function (m) {
        return { id: m[0], qty: m[1], name: (SW.data.item(m[0]) || {}).name || m[0] };
      })
    };
  };

  ship.canBuy = function (id) {
    const d = data();
    if (!d) return { ok: false, reason: 'Нет персонажа.' };
    const price = ship.cost(id);
    if (!price) return { ok: false, reason: 'Достигнут максимальный уровень.' };
    if (d.player.credits < price.credits) return { ok: false, reason: 'Недостаточно кредитов: нужно ' + price.credits + '.' };
    for (let i = 0; i < price.mats.length; i++) {
      const mat = price.mats[i];
      if (!SW.game.inventory.has(mat.id, mat.qty)) {
        return { ok: false, reason: 'Не хватает: ' + mat.name + ' ×' + mat.qty };
      }
    }
    return { ok: true, price: price };
  };

  ship.buy = function (id) {
    const check = ship.canBuy(id);
    if (!check.ok) return check;
    const d = data();
    const entry = ship.entry(id);
    check.price.mats.forEach(function (mat) {
      SW.game.inventory.remove(mat.id, mat.qty, { silent: true });
    });
    SW.game.addCredits(-check.price.credits, 'Корабль: ' + entry.name);
    d.ship.upgrades[id] = ship.level(id) + 1;
    SW.game.changed('ship-upgrade');
    SW.ui.toast(entry.name + ': уровень ' + d.ship.upgrades[id], 'success', 2800);
    SW.events.emit('ship:upgrade', { id: id, level: d.ship.upgrades[id] });
    return { ok: true, id: id, level: d.ship.upgrades[id] };
  };

  /* ---------- Численные эффекты улучшений ---------- */

  /* Скидка на перелёт: 0 / 0.20 / 0.35 / 0.50. */
  ship.travelDiscount = function () {
    const level = ship.level('engine');
    return [0, 0.2, 0.35, 0.5][level] || 0;
  };

  /* Защита в бою от щитов: 0 / 0.05 / 0.10 / 0.15. */
  ship.shieldBonus = function () {
    const level = ship.level('shields');
    return [0, 0.05, 0.1, 0.15][level] || 0;
  };

  /* Урон в бою от орудий корабля: 0 / 0.05 / 0.10 / 0.15. */
  ship.weaponBonus = function () {
    const level = ship.level('weapon');
    return [0, 0.05, 0.1, 0.15][level] || 0;
  };

  /* Бонус добычи из грузового отсека: 0 / 0.25 / 0.50 / 0.75. */
  ship.cargoBonus = function () {
    const level = ship.level('cargo');
    return [0, 0.25, 0.5, 0.75][level] || 0;
  };

  /* Шанс событий в пути от навигации: 0 / 0.15 / 0.30 / 0.50 (к базовым 0.35). */
  ship.navBonus = function () {
    const level = ship.level('nav');
    return [0, 0.15, 0.3, 0.5][level] || 0;
  };

  /* ---------- Путешествия: события в пути ----------
     Вызывается из world.travel после успешного перелёта.
     Защита от повторов при перезагрузке: journey.lastEventDay. */

  function logJourney(text) {
    const d = data();
    if (!d) return;
    d.journey.log.unshift({ day: d.calendar.day, text: text });
    d.journey.log = d.journey.log.slice(0, 20);
  }
  ship.logJourney = logJourney;

  /* Возвращает описание события или null. Бой возвращается как encounter. */
  ship.travelEvent = function () {
    const d = data();
    if (!d) return null;
    /* Событие не чаще одного раза в игровой день. */
    if (d.journey.lastEventDay === d.calendar.day) return null;

    const baseChance = 0.35;
    const chance = Math.min(0.85, baseChance + ship.navBonus() + (SW.game.story ? SW.game.story.eventBonus() : 0));
    if (!U.chance(chance)) return null;

    d.journey.lastEventDay = d.calendar.day;
    const event = U.weighted(SW.data.explore.travelEvents.map(function (e) { return [e, e.weight]; }));
    if (!event) return null;

    const result = { event: event, outcomes: [], encounter: null };
    const effect = event.effect || {};

    if (effect.credits) {
      const amount = U.rand(effect.credits[0], effect.credits[1]);
      SW.game.addCredits(amount, 'Путешествие: ' + event.id);
      result.outcomes.push('Кредиты: +' + amount);
    }
    if (effect.items) {
      effect.items.forEach(function (pair) {
        const qty = Math.max(1, Math.round(pair[1] * (1 + ship.cargoBonus())));
        SW.game.inventory.add(pair[0], qty, { silent: true });
        const item = SW.data.item(pair[0]);
        result.outcomes.push('Найдено: ' + (item ? item.name : pair[0]) + ' ×' + qty);
      });
    }
    if (effect.xp) {
      SW.game.addXp(effect.xp);
      result.outcomes.push('Опыт: +' + effect.xp);
    }
    if (effect.energy && d) {
      d.vitals.energy = U.clamp(d.vitals.energy + effect.energy, 0, SW.game.derived.player().energyMax);
      result.outcomes.push(effect.energy > 0 ? 'Энергия: +' + effect.energy : 'Энергия: ' + effect.energy);
    }
    if (effect.battle) {
      result.encounter = effect.battle;
    }

    logJourney(event.text);
    SW.game.changed('journey');
    return result;
  };

  /* Журнал путешествий для экрана корабля. */
  ship.journal = function () {
    const d = data();
    return d ? d.journey.log.slice() : [];
  };

  ship.summary = function () {
    const d = data();
    return ship.TABLE.map(function (entry) {
      const level = ship.level(entry.id);
      return {
        id: entry.id,
        name: entry.name,
        icon: entry.icon,
        desc: entry.desc,
        level: level,
        max: 3,
        effect: level ? entry.levels[level - 1].label : 'нет улучшения',
        next: level < 3 ? entry.levels[level].label : null,
        cost: ship.cost(entry.id),
        canBuy: ship.canBuy(entry.id)
      };
    });
  };
})();