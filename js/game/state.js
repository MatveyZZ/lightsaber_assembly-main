'use strict';
/* Game state: creation, defaults, mutations and persistence hooks. */
(function () {
  const SW = window.SW;
  const U = SW.util;

  const BASE_STATS = { strength: 5, agility: 5, endurance: 5, intellect: 5, focus: 5, saber: 5 };

  function xpToNext(level) {
    return 100 + (level - 1) * 75;
  }

  function baseGame() {
    return {
      schemaVersion: 1,
      meta: { createdAt: U.now(), updatedAt: U.now(), revision: 0 },
      player: {
        id: U.uid('player'),
        name: 'Странник',
        race: 'human',
        spec: 'guardian',
        appearance: { portrait: 'assets/game/portraits/portrait-human-1.png', color: 190 },
        credits: 120
      },
      progression: {
        xp: 0,
        level: 1,
        statPoints: 0,
        skillPoints: 0,
        stats: Object.assign({}, BASE_STATS),
        skills: {},
        abilities: []
      },
      vitals: { hp: 100, energy: 50 },
      inventory: { capacity: 32, items: [], equipped: { swordId: null, armorUid: null, toolUid: null } },
      mods: {},
      crafting: { known: ['r-alloy', 'r-power-cell', 'r-medkit'], crafted: 0 },
      quests: { active: {}, completed: {}, failed: {} },
      npcs: { met: {}, flags: {} },
      galaxy: { current: 'tython', unlocked: ['tython'], visited: [] },
      exploration: { locations: {} },
      combat: { loadout: { swordId: null, abilityIds: [] }, record: { wins: 0, losses: 0, bossesDefeated: [] } },
      achievements: { unlocked: {}, progress: {} },
      collections: { swords: {}, parts: {}, crystals: {}, items: {}, enemies: {}, planets: {}, locations: {} },
      reputation: { order: 0, syndicate: 0, dominion: 0 },
      flags: {},
      ledger: []
    };
  }

  const game = SW.game = {
    state: { data: null },
    data: null,
    listeners: []
  };

  Object.defineProperty(game, 'active', {
    get: function () { return !!game.data; }
  });

  game.xpToNext = xpToNext;
  game.baseStats = BASE_STATS;
  game.defaultState = baseGame;

  game.subscribe = function (fn) {
    game.listeners.push(fn);
    return function () {
      game.listeners = game.listeners.filter(function (h) { return h !== fn; });
    };
  };

  game.changed = function (reason) {
    if (SW.game.save) SW.game.save.schedule();
    game.listeners.forEach(function (fn) {
      try { fn(game.data, reason); } catch (e) { console.error('[SW game]', e); }
    });
  };

  game.set = function (data) {
    game.data = data;
    game.state.data = data;
  };

  game.load = function () {
    const result = SW.storage.readGame();
    if (!result.ok || !result.value || !result.value.player || !result.value.meta) {
      game.set(null);
      return result.ok ? { ok: false, missing: true } : result;
    }
    const base = baseGame();
    const saved = result.value;

    /* One level deep: unknown or missing keys fall back to defaults instead of undefined. */
    Object.keys(base).forEach(function (key) {
      const value = saved[key];
      if (value === undefined || value === null) return;
      if (Array.isArray(value) || typeof value !== 'object') {
        base[key] = value;
        return;
      }
      base[key] = Object.assign(base[key], value);
    });

    base.progression.stats = Object.assign({}, BASE_STATS, (saved.progression || {}).stats || {});
    base.inventory.equipped = Object.assign({ swordId: null, armorUid: null, toolUid: null }, (saved.inventory || {}).equipped || {});
    base.combat.loadout = Object.assign({ swordId: null, abilityIds: [] }, (saved.combat || {}).loadout || {});
    base.combat.record = Object.assign({ wins: 0, losses: 0, bossesDefeated: [] }, (saved.combat || {}).record || {});

    game.set(base);
    return { ok: true, data: base };
  };

  game.create = function (options) {
    options = options || {};
    const data = baseGame();
    const race = SW.data.world.races.filter(function (r) { return r.id === options.race; })[0] || SW.data.world.races[0];
    const spec = SW.data.world.specs.filter(function (s) { return s.id === options.spec; })[0] || SW.data.world.specs[0];

    data.player.name = String(options.name || 'Странник').trim().slice(0, 20) || 'Странник';
    data.player.race = race.id;
    data.player.spec = spec.id;
    data.player.appearance = {
      portrait: options.portrait || race.portraits[0],
      color: U.int(options.color, 0, 360)
    };

    Object.keys(race.stats || {}).forEach(function (key) {
      data.progression.stats[key] = (data.progression.stats[key] || 0) + race.stats[key];
    });
    Object.keys(spec.stats || {}).forEach(function (key) {
      data.progression.stats[key] = (data.progression.stats[key] || 0) + spec.stats[key];
    });

    data.progression.abilities = [];
    if (spec.id === 'guardian') data.progression.abilities.push('power-strike');
    if (spec.id === 'sentinel') data.progression.abilities.push('quick-strike');
    if (spec.id === 'consular') data.progression.abilities.push('force-push');

    data.flags.craftUnlocked = false;
    data.galaxy.visited = ['tython'];

    game.set(data);

    /* Starter kit. */
    SW.game.inventory.add('medkit', 2, { silent: true });
    SW.game.inventory.add('scrap', 4, { silent: true });
    SW.game.inventory.add('fiber', 3, { silent: true });
    SW.game.inventory.add('chem', 2, { silent: true });
    SW.game.inventory.add('crystal-shard', 1, { silent: true });
    SW.game.inventory.add('durasteel', 2, { silent: true });

    /* Starter sword so combat is possible before the player builds one. */
    const starter = SW.workshop.save.createStarter();
    if (starter) {
      data.inventory.equipped.swordId = starter.id;
      data.combat.loadout.swordId = starter.id;
    }

    const derived = SW.game.derived.player();
    data.vitals.hp = derived.hpMax;
    data.vitals.energy = derived.energyMax;

    SW.game.collections.syncWorkshop();
    SW.game.save.saveNow('create');
    game.changed('create');
    return data;
  };

  game.reset = function () {
    /* A live battle references the old state; drop it before clearing data. */
    if (SW.combat && SW.combat.state) SW.combat.state = null;
    if (SW.combat && SW.combat.realtime && SW.combat.realtime.isRunning()) SW.combat.realtime.stop('reset');
    if (SW.audio && SW.audio.humActive && SW.audio.humActive()) SW.audio.hum(false);
    game.set(null);
    SW.storage.remove(SW.config.gameKey);
    game.changed('reset');
  };

  /* ---------- generic helpers ---------- */

  game.has = function () { return !!game.data; };

  game.flag = function (name, value) {
    if (!game.data) return false;
    if (value === undefined) return !!game.data.flags[name];
    game.data.flags[name] = value;
    game.changed('flag:' + name);
    return value;
  };

  game.rep = function (factionId, delta) {
    if (!game.data) return 0;
    const current = Number(game.data.reputation[factionId]) || 0;
    if (delta == null) return current;
    game.data.reputation[factionId] = U.clamp(current + delta, -100, 100);
    game.changed('rep:' + factionId);
    return game.data.reputation[factionId];
  };

  game.repLevel = function (value) {
    if (value >= 75) return 'Союзник';
    if (value >= 40) return 'Друг';
    if (value >= 10) return 'Знакомый';
    if (value > -10) return 'Нейтральный';
    if (value > -40) return 'Настороженный';
    return 'Враг';
  };

  game.addCredits = function (amount, reason) {
    if (!game.data) return false;
    const value = Math.round(Number(amount) || 0);
    if (!value) return true;
    if (game.data.player.credits + value < 0) return false;
    game.data.player.credits += value;
    if (reason) {
      game.data.ledger.unshift({ at: U.now(), amount: value, reason: reason });
      game.data.ledger = game.data.ledger.slice(0, 60);
    }
    game.changed('credits');
    return true;
  };

  game.addXp = function (amount) {
    if (!game.data) return;
    const p = game.data.progression;
    const raceXp = SW.game.derived.raceBonus('xp');
    p.xp += Math.max(0, Math.round((amount || 0) * (1 + raceXp)));
    let leveled = 0;
    while (p.xp >= xpToNext(p.level)) {
      p.xp -= xpToNext(p.level);
      p.level++;
      p.statPoints += 2;
      p.skillPoints += 1;
      leveled++;
    }
    if (leveled) {
      const d = SW.game.derived.player();
      game.data.vitals.hp = d.hpMax;
      game.data.vitals.energy = d.energyMax;
      SW.ui.toast('Новый уровень: ' + p.level + '! +2 очка характеристик, +1 очко навыков', 'reward', 4200);
      SW.events.emit('player:levelup', { level: p.level });
    }
    game.changed('xp');
    SW.game.progress.checkAchievements();
  };

  game.addStat = function (stat, points) {
    if (!game.data) return false;
    const p = game.data.progression;
    const spend = Math.max(1, points || 1);
    if (p.statPoints < spend) return false;
    if (!(stat in p.stats)) return false;
    p.statPoints -= spend;
    p.stats[stat] += spend;
    game.changed('stat');
    return true;
  };

  game.heal = function (hp, energy) {
    if (!game.data) return;
    const d = SW.game.derived.player();
    game.data.vitals.hp = U.clamp(game.data.vitals.hp + (hp || 0), 0, d.hpMax);
    game.data.vitals.energy = U.clamp(game.data.vitals.energy + (energy || 0), 0, d.energyMax);
    game.changed('heal');
  };

  game.restore = function () {
    if (!game.data) return;
    const d = SW.game.derived.player();
    game.data.vitals.hp = d.hpMax;
    game.data.vitals.energy = d.energyMax;
    game.changed('rest');
  };

  game.unlockPlanet = function (planetId) {
    if (!game.data) return false;
    if (game.data.galaxy.unlocked.indexOf(planetId) > -1) return false;
    game.data.galaxy.unlocked.push(planetId);
    SW.ui.toast('Открыт новый маршрут: ' + (SW.data.world.planet(planetId) || {}).name, 'success', 3600);
    game.changed('unlock-planet');
    return true;
  };

  game.unlockRecipe = function (recipeId) {
    if (!game.data) return false;
    if (game.data.crafting.known.indexOf(recipeId) > -1) return false;
    game.data.crafting.known.push(recipeId);
    SW.ui.toast('Открыт рецепт: ' + ((SW.data.recipe(recipeId) || {}).name || recipeId), 'reward', 3200);
    game.changed('unlock-recipe');
    return true;
  };

  game.modsFor = function (swordId) {
    if (!game.data) return [];
    return (game.data.mods && game.data.mods[swordId]) || [];
  };

  game.addMod = function (swordId, modId) {
    if (!game.data) return false;
    const item = SW.data.item(modId);
    if (!item || item.cat !== 'mod') return false;
    if (!SW.game.inventory.has(modId, 1)) return false;
    const list = game.data.mods[swordId] = game.data.mods[swordId] || [];
    const slots = SW.game.derived.modSlots();
    if (list.length >= slots) {
      SW.ui.toast('Нет свободных слотов модификаций. Развивайте навык «Шедевр».', 'danger', 3200);
      return false;
    }
    if (!SW.game.inventory.remove(modId, 1, { silent: true })) return false;
    list.push(modId);
    SW.events.emit('sword:mod', { swordId: swordId, modId: modId });
    SW.game.quests.progress('mod', null, 1);
    game.changed('add-mod');
    return true;
  };

  game.visitPlanet = function (planetId) {
    if (!game.data) return;
    game.data.galaxy.current = planetId;
    if (game.data.galaxy.visited.indexOf(planetId) < 0) game.data.galaxy.visited.push(planetId);
    if (!game.data.collections.planets[planetId]) {
      game.data.collections.planets[planetId] = { at: U.now() };
    }
    SW.game.quests.progress('travel', planetId, 1);
    game.changed('travel');
    SW.game.progress.checkAchievements();
  };

  game.recordBattle = function (won, enemyId, isBoss) {
    if (!game.data) return;
    const rec = game.data.combat.record;
    if (won) {
      rec.wins++;
      if (isBoss && rec.bossesDefeated.indexOf(enemyId) < 0) rec.bossesDefeated.push(enemyId);
      if (!game.data.collections.enemies[enemyId]) game.data.collections.enemies[enemyId] = { at: U.now() };
    } else {
      rec.losses++;
    }
    game.changed('battle');
    SW.game.progress.checkAchievements();
  };
})();
