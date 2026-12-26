'use strict';
/* Travel between planets and location exploration with real rewards and risks. */
(function () {
  const SW = window.SW;
  const U = SW.util;

  const world = SW.game.world = {};

  world.currentPlanet = function () {
    const d = SW.game.data;
    return d ? SW.data.world.planet(d.galaxy.current) : null;
  };

  world.travel = function (planetId) {
    const d = SW.game.data;
    if (!d) return { ok: false, reason: 'Нет персонажа.' };
    const planet = SW.data.world.planet(planetId);
    if (!planet) return { ok: false, reason: 'Маршрут не найден.' };
    if (d.galaxy.current === planetId) return { ok: true, already: true };

    const check = SW.game.derived.planetAvailable(planet);
    if (!check.ok) return { ok: false, reason: check.reason };
    if (check.unlock) SW.game.unlockPlanet(planetId);

    const travelCost = Math.max(1, Math.round((10 + planet.danger * 5) * (1 - SW.game.ship.travelDiscount())));
    if (!SW.game.addCredits(-travelCost, 'Перелёт: ' + planet.name)) {
      return { ok: false, reason: 'Не хватает кредитов на топливо (' + travelCost + ').' };
    }
    SW.game.visitPlanet(planetId);
    /* Перелёт тратит игровой день (STAGE-2-PLAN §4.1.1). */
    SW.game.day.next();
    SW.ui.toast('Прибытие: ' + planet.name, 'success', 3000);
    /* Этап 3: событие в пути (не чаще раза в игровой день). */
    const journey = SW.game.ship.travelEvent();
    if (journey && journey.encounter) {
      return { ok: true, planet: planet, cost: travelCost, journey: journey, encounter: journey.encounter };
    }
    return { ok: true, planet: planet, cost: travelCost, journey: journey };
  };

  world.locations = function (planetId) {
    return SW.data.world.planetLocations(planetId || (SW.game.data && SW.game.data.galaxy.current));
  };

  world.explored = function (locationId) {
    const d = SW.game.data;
    return d ? d.exploration.locations[locationId] || null : null;
  };

  function rollResource(location) {
    const pool = location.resources || [];
    if (!pool.length) return null;
    return U.pick(pool);
  }

  world.explore = function (locationId, options) {
    options = options || {};
    const d = SW.game.data;
    if (!d) return { ok: false, reason: 'Нет персонажа.' };
    const location = SW.data.world.location(locationId);
    if (!location) return { ok: false, reason: 'Локация не найдена.' };
    if (d.galaxy.current !== location.planet) return { ok: false, reason: 'Вы не на этой планете.' };

    const cost = options.free ? 0 : 10;
    const p = SW.game.derived.player();
    if (d.vitals.energy < cost) return { ok: false, reason: 'Не хватает энергии. Отдохните на станции или используйте энергоячейку.' };

    const record = d.exploration.locations[locationId] = d.exploration.locations[locationId] || {
      visits: 0, firstAt: U.now(), secretFound: false
    };
    record.visits++;
    record.lastAt = U.now();
    d.vitals.energy -= cost;

    if (!d.collections.locations[locationId]) {
      d.collections.locations[locationId] = { at: U.now(), name: location.name };
    }
    /* Этап 6: кодекс — посещённые места. */
    SW.game.codex.add('place:' + locationId, 'place', location.name);

    const outcomes = [];
    const eq = SW.game.derived.equipmentBonus();
    const env = SW.game.explore.envMods();
    const exploreBonus = 1 + SW.game.derived.skillEffect('explore') + SW.game.derived.raceBonus('explore') + eq.explore * 0.01 + SW.game.story.companionBonus('explore');
    /* Этап 3: погода и время суток влияют на добычу. */
    const lootMult = 1 + Math.max(0, env.loot) + SW.game.ship.cargoBonus();

    /* Resources: 1-2 finds. */
    const finds = U.rand(1, 2);
    for (let i = 0; i < finds; i++) {
      const resourceId = rollResource(location);
      if (!resourceId) continue;
      const qty = Math.max(1, Math.round(U.rand(1, 2) * lootMult));
      SW.game.inventory.add(resourceId, qty, { silent: true });
      const item = SW.data.item(resourceId);
      outcomes.push({ type: 'item', id: resourceId, qty: qty, text: 'Найдено: ' + (item ? item.name : resourceId) + (qty > 1 ? ' ×' + qty : '') });
    }

    /* Credits. */
    const credits = Math.round((U.rand(4, 12) + location.danger * 3) * exploreBonus * (1 + SW.game.derived.skillEffect('credits')));
    if (credits > 0) {
      SW.game.addCredits(credits, 'Исследование: ' + location.name);
      outcomes.push({ type: 'credits', value: credits, text: 'Найдено кредитов: ' + credits });
    }

    /* Experience. */
    const xp = Math.round((6 + location.danger * 4) * (1 + SW.game.derived.skillEffect('xp')));
    SW.game.addXp(xp);
    outcomes.push({ type: 'xp', value: xp, text: 'Опыт: +' + xp });

    /* Secret once per location. */
    if (!record.secretFound && location.secret && (record.visits > 1 || U.chance(0.5 + SW.game.derived.skillEffect('rareFind')))) {
      record.secretFound = true;
      SW.game.inventory.add(location.secret, 1, { silent: true });
      const secret = SW.data.item(location.secret);
      outcomes.push({ type: 'secret', id: location.secret, text: 'Тайник: ' + (secret ? secret.name : location.secret) });
    }

    SW.game.quests.progress('explore', locationId, 1);
    /* Исследование тратит игровой день (STAGE-2-PLAN §4.1.1). */
    SW.game.day.next();
    SW.game.changed('explore');
    SW.game.progress.checkAchievements();

    /* Encounter chance grows with danger; погода и время суток модифицируют. */
    let encounter = null;
    const battleChance = Math.min(0.85, Math.max(0.05, 0.18 + location.danger * 0.07 + env.encounter));
    if (!options.noBattle && location.enemies.length && U.chance(battleChance)) {
      encounter = U.pick(location.enemies);
    }

    return { ok: true, location: location, outcomes: outcomes, encounter: encounter, energy: d.vitals.energy };
  };

  world.bossFor = function (planetId) {
    return SW.data.world.enemies.filter(function (e) {
      return e.boss && e.planet === planetId;
    })[0] || null;
  };

  world.randomEncounter = function (planetId) {
    const planet = SW.data.world.planet(planetId);
    if (!planet) return null;
    const pool = [];
    planet.locations.forEach(function (locId) {
      const location = SW.data.world.location(locId);
      if (!location) return;
      location.enemies.forEach(function (id) { pool.push(id); });
    });
    return pool.length ? U.pick(pool) : null;
  };

  world.rest = function () {
    const d = SW.game.data;
    if (!d) return { ok: false, reason: 'Нет персонажа.' };
    const planet = SW.data.world.planet(d.galaxy.current);
    if (!planet) return { ok: false, reason: 'Неизвестная планета.' };
    if (planet.danger > 2) return { ok: false, reason: 'Здесь слишком опасно для отдыха. Вернитесь на Цитадель.' };
    const cost = 15;
    if (!SW.game.addCredits(-cost, 'Отдых: ' + planet.name)) return { ok: false, reason: 'Нужно 15 кредитов.' };
    SW.game.restore();
    /* Отдых тратит игровой день (STAGE-2-PLAN §4.1.1). */
    SW.game.day.next();
    return { ok: true, cost: cost };
  };
})();
