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
        appearance: { portrait: 'assets/game/portraits/portrait-human-1.webp', color: 190 },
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
      orders: { offers: [], active: {}, history: [], clients: {}, offersDay: 0, supply: { day: 0, items: [] } },
      workshopUp: { levels: {}, rep: 0, delivered: 0, declined: 0, expired: 0 },
      calendar: { day: 1 },
      /* Этап 3: аддитивные секции мира и исследования. Старые сохранения
         их не содержат — заполняются нормализаторами при загрузке. */
      poi: {},
      dungeons: {},
      ship: { upgrades: { engine: 0, shields: 0, nav: 0, cargo: 0, weapon: 0 }, trips: 0 },
      journey: { lastEventDay: 0, log: [] },
      /* Этапы 4–7: аддитивные секции сюжета, кодекса, активностей. */
      story: { act: 1, side: 0, choices: {}, companion: null, companions: [], ending: null, blueprints: 0 },
      codex: { records: {} },
      minigames: { best: {}, plays: 0, day: 0, count: 0 },
      survival: { best: 0, runs: 0 },
      challenges: { done: {} },
      guide: { seen: {} },
      flags: {},
      ledger: []
    };
  }

  /* Нормализация аддитивных секций этапа 2 (STAGE-2-PLAN §10.3).
     Молча чинит типы и отбрасывает мусор: без тостов, ledger и revision. */
  const ORDER_STATES = ['offer', 'active', 'done', 'expired', 'declined'];

  function normalizeOrders(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    /* offersDay — день последней генерации предложений (аддитивно, этап 2.4). */
    const out = { offers: [], active: {}, history: [], clients: {}, offersDay: Math.max(0, U.int(src.offersDay, 0, 999999)), supply: { day: 0, items: [] } };

    const validOrder = function (entry) {
      if (!entry || typeof entry !== 'object') return false;
      if (typeof entry.id !== 'string' || !entry.id) return false;
      if (typeof entry.clientId !== 'string' || !entry.clientId) return false;
      return ORDER_STATES.indexOf(entry.state) > -1;
    };

    if (Array.isArray(src.offers)) out.offers = src.offers.filter(validOrder).slice(0, 8);
    if (Array.isArray(src.history)) out.history = src.history.filter(validOrder).slice(0, 30);
    /* Ассортимент поставщика (аддитивно, этап 2.5): только существующие предметы. */
    const supply = src.supply && typeof src.supply === 'object' && !Array.isArray(src.supply) ? src.supply : {};
    out.supply.day = Math.max(0, U.int(supply.day, 0, 999999));
    if (Array.isArray(supply.items)) {
      out.supply.items = supply.items.filter(function (id) { return typeof id === 'string' && !!SW.data.item(id); }).slice(0, 8);
    }
    [src.active, src.clients].forEach(function (source, index) {
      if (!source || typeof source !== 'object' || Array.isArray(source)) return;
      const target = index === 0 ? out.active : out.clients;
      Object.keys(source).forEach(function (key) {
        if (!/^[a-z0-9-]{1,64}$/i.test(key)) return;
        target[key] = source[key];
      });
    });
    return out;
  }

  function normalizeWorkshopUp(raw) {
    const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const levels = {};
    if (src.levels && typeof src.levels === 'object' && !Array.isArray(src.levels)) {
      Object.keys(src.levels).forEach(function (key) {
        if (!/^[a-z0-9-]{1,32}$/i.test(key)) return;
        levels[key] = U.int(src.levels[key], 0, 3);
      });
    }
    return {
      levels: levels,
      rep: U.int(src.rep, 0, 100),
      delivered: Math.max(0, U.int(src.delivered, 0, 99999)),
      declined: Math.max(0, U.int(src.declined, 0, 99999)),
      expired: Math.max(0, U.int(src.expired, 0, 99999))
    };
  }

  function normalizeCalendar(raw) {
    const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    return { day: Math.max(1, U.int(src.day, 1, 999999)) };
  }

  /* ---------- Этап 3: нормализация секций мира (аддитивные, без side effects) ---------- */

  const KEY_RE = /^[a-z0-9-]{1,64}$/i;
  const SHIP_UPGRADE_KEYS = ['engine', 'shields', 'nav', 'cargo', 'weapon'];

  /* Точки интереса: poi[locationId][poiId] = { at, done, count }.
     Загрузка не выдаёт награды и не запускает исследование — только чистит данные. */
  function normalizePoi(raw) {
    const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const out = {};
    Object.keys(src).forEach(function (locId) {
      if (!KEY_RE.test(locId)) return;
      const loc = src[locId];
      if (!loc || typeof loc !== 'object' || Array.isArray(loc)) return;
      const entry = {};
      Object.keys(loc).forEach(function (poiId) {
        if (!KEY_RE.test(poiId)) return;
        const rec = loc[poiId];
        if (!rec || typeof rec !== 'object' || Array.isArray(rec)) return;
        entry[poiId] = {
          at: typeof rec.at === 'string' ? rec.at : '',
          done: !!rec.done,
          count: Math.max(0, U.int(rec.count, 0, 99999))
        };
      });
      if (Object.keys(entry).length) out[locId] = entry;
    });
    return out;
  }

  /* Подземелья: dungeons[dungeonId] = { entered, room, cleared[], completed, at }. */
  function normalizeDungeons(raw) {
    const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const out = {};
    Object.keys(src).forEach(function (key) {
      if (!KEY_RE.test(key)) return;
      const rec = src[key];
      if (!rec || typeof rec !== 'object' || Array.isArray(rec)) return;
      const cleared = Array.isArray(rec.cleared)
        ? rec.cleared.filter(function (id) { return typeof id === 'string' && id; }).slice(0, 64)
        : [];
      out[key] = {
        entered: Math.max(0, U.int(rec.entered, 0, 99999)),
        room: Math.max(0, U.int(rec.room, 0, 64)),
        cleared: cleared,
        completed: !!rec.completed,
        at: typeof rec.at === 'string' ? rec.at : ''
      };
    });
    return out;
  }

  /* Корабль: уровни улучшений 0–3 и счётчик перелётов. */
  function normalizeShip(raw) {
    const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const up = src.upgrades && typeof src.upgrades === 'object' && !Array.isArray(src.upgrades) ? src.upgrades : {};
    const upgrades = {};
    SHIP_UPGRADE_KEYS.forEach(function (key) {
      upgrades[key] = U.int(up[key], 0, 3);
    });
    return { upgrades: upgrades, trips: Math.max(0, U.int(src.trips, 0, 99999)) };
  }

  /* События путешествий: журнал ограничен 20 записями, день — целым. */
  function normalizeJourney(raw) {
    const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const log = Array.isArray(src.log)
      ? src.log.filter(function (entry) {
          return entry && typeof entry === 'object' && typeof entry.text === 'string';
        }).slice(-20).map(function (entry) {
          return { day: Math.max(0, U.int(entry.day, 0, 999999)), text: entry.text.slice(0, 200) };
        })
      : [];
    return { lastEventDay: Math.max(0, U.int(src.lastEventDay, 0, 999999)), log: log };
  }

  /* ---------- Этапы 4–7: нормализация новых секций (чистые функции) ---------- */

  /* Сюжет: act 1..5, side -100..100, choices — словарь «id выбора: true»,
     companions — список открытых спутников, ending — id концовки или null. */
  function normalizeStory(raw) {
    const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const choices = {};
    if (src.choices && typeof src.choices === 'object' && !Array.isArray(src.choices)) {
      Object.keys(src.choices).forEach(function (key) {
        if (!KEY_RE.test(key)) return;
        choices[key] = true;
      });
    }
    const companions = [];
    if (Array.isArray(src.companions)) {
      src.companions.forEach(function (id) {
        if (typeof id === 'string' && /^comp-[a-z0-9-]{1,32}$/i.test(id) && companions.indexOf(id) < 0) companions.push(id);
      });
    }
    let companion = null;
    if (typeof src.companion === 'string' && /^comp-[a-z0-9-]{1,32}$/i.test(src.companion) && companions.indexOf(src.companion) > -1) {
      companion = src.companion;
    }
    let ending = null;
    if (typeof src.ending === 'string' && /^ending-[a-z]{1,16}$/i.test(src.ending)) ending = src.ending;
    return {
      act: U.clamp(U.int(src.act, 1, 5), 1, 5),
      side: U.clamp(U.int(src.side, -100, 100), -100, 100),
      choices: choices,
      companion: companion,
      companions: companions,
      ending: ending,
      blueprints: U.clamp(U.int(src.blueprints, 0, 99), 0, 99)
    };
  }

  /* Кодекс: records[id] = { at, kind }. kind — строка из белого списка. */
  const CODEX_KINDS = ['place', 'enemy', 'artifact', 'lore', 'planet', 'poi', 'dungeon', 'companion', 'ending'];

  function normalizeCodex(raw) {
    const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const records = {};
    const source = src.records && typeof src.records === 'object' ? src.records : src;
    Object.keys(source).forEach(function (key) {
      if (!KEY_RE.test(key)) return;
      const rec = source[key];
      const kind = rec && typeof rec === 'object' ? rec.kind : null;
      records[key] = {
        at: rec && typeof rec.at === 'string' ? rec.at : '',
        kind: CODEX_KINDS.indexOf(kind) > -1 ? kind : 'lore'
      };
    });
    return { records: records };
  }

  /* Мини-игры: best[id] — лучший результат (целое), plays — счётчик. */
  function normalizeMinigames(raw) {
    const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const best = {};
    if (src.best && typeof src.best === 'object' && !Array.isArray(src.best)) {
      Object.keys(src.best).forEach(function (key) {
        if (!/^[a-z0-9-]{1,32}$/i.test(key)) return;
        best[key] = Math.max(0, U.int(src.best[key], 0, 9999999));
      });
    }
    return {
      best: best,
      plays: Math.max(0, U.int(src.plays, 0, 999999)),
      /* Дневной лимит наград мини-игр (этап 7). */
      day: Math.max(0, U.int(src.day, 0, 999999)),
      count: Math.max(0, U.int(src.count, 0, 99))
    };
  }

  function normalizeSurvival(raw) {
    const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    return {
      best: Math.max(0, U.int(src.best, 0, 99999)),
      runs: Math.max(0, U.int(src.runs, 0, 999999))
    };
  }

  function normalizeChallenges(raw) {
    const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const done = {};
    const source = src.done && typeof src.done === 'object' ? src.done : src;
    Object.keys(source).forEach(function (key) {
      if (!KEY_RE.test(key)) return;
      done[key] = true;
    });
    return { done: done };
  }

  function normalizeGuide(raw) {
    const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const seen = {};
    const source = src.seen && typeof src.seen === 'object' ? src.seen : src;
    Object.keys(source).forEach(function (key) {
      if (!/^[a-z0-9-]{1,64}$/i.test(key)) return;
      seen[key] = true;
    });
    return { seen: seen };
  }

  /* PNG→WebP: старые сохранения хранят пути к ассетам с .png. После перехода
     на WebP такие файлы удалены, поэтому путь нормализуется при загрузке. */
  function fixAssetExt(value) {
    return typeof value === 'string' && /\.png$/i.test(value) ? value.replace(/\.png$/i, '.webp') : value;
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

  /* Нормализация сохранённого состояния в актуальный формат. Чистая функция:
     не выдаёт наград, не запускает исследование, не пишет в хранилище.
     Используется и при загрузке, и при импорте файла. */
  game.normalizeState = function (saved) {
    const source = saved && typeof saved === 'object' ? saved : {};
    const base = baseGame();

    /* One level deep: unknown or missing keys fall back to defaults instead of undefined. */
    Object.keys(base).forEach(function (key) {
      const value = source[key];
      if (value === undefined || value === null) return;
      if (Array.isArray(value) || typeof value !== 'object') {
        base[key] = value;
        return;
      }
      base[key] = Object.assign(base[key], value);
    });

    base.progression.stats = Object.assign({}, BASE_STATS, (source.progression || {}).stats || {});
    base.inventory.equipped = Object.assign({ swordId: null, armorUid: null, toolUid: null }, (source.inventory || {}).equipped || {});
    base.combat.loadout = Object.assign({ swordId: null, abilityIds: [] }, (source.combat || {}).loadout || {});
    base.combat.record = Object.assign({ wins: 0, losses: 0, bossesDefeated: [] }, (source.combat || {}).record || {});

    /* Миграция путей ассетов: портрет из старого сейва может указывать на .png. */
    if (base.player && base.player.appearance) {
      base.player.appearance.portrait = fixAssetExt(base.player.appearance.portrait);
    }

    /* Аддитивные разделы этапа 2: старые сохранения их просто не содержат. */
    base.orders = normalizeOrders(source.orders);
    base.workshopUp = normalizeWorkshopUp(source.workshopUp);
    base.calendar = normalizeCalendar(source.calendar);

    /* Аддитивные разделы этапа 3 (мир и исследование). Нормализация чистая:
       не выдаёт наград, не меняет прогресс, не запускает исследование. */
    base.poi = normalizePoi(source.poi);
    base.dungeons = normalizeDungeons(source.dungeons);
    base.ship = normalizeShip(source.ship);
    base.journey = normalizeJourney(source.journey);

    /* Аддитивные разделы этапов 4–7. Также чистая нормализация. */
    base.story = normalizeStory(source.story);
    base.codex = normalizeCodex(source.codex);
    base.minigames = normalizeMinigames(source.minigames);
    base.survival = normalizeSurvival(source.survival);
    base.challenges = normalizeChallenges(source.challenges);
    base.guide = normalizeGuide(source.guide);

    return base;
  };

  game.load = function () {
    const result = SW.storage.readGame();
    if (!result.ok || !result.value || !result.value.player || !result.value.meta) {
      game.set(null);
      return result.ok ? { ok: false, missing: true } : result;
    }
    const base = game.normalizeState(result.value);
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
    /* Новый персонаж заменяет прошлый сейв, поэтому ревизия продолжается
       от дисковой: иначе последующие сохранения считались бы отставшими. */
    data.meta.revision = SW.storage.diskRevision();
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

  /* Игровой день (STAGE-2-PLAN §4.1.1). Растёт только от исследования,
     перелёта, отдыха и крафта (вызовы game.day.next() в world.js и crafting.js). */
  game.day = {
    current: function () {
      return game.data ? game.data.calendar.day : 1;
    },
    next: function () {
      if (!game.data) return 1;
      game.data.calendar.day = Math.min(999999, game.data.calendar.day + 1);
      game.changed('day');
      SW.events.emit('calendar:day', { day: game.data.calendar.day });
      return game.data.calendar.day;
    }
  };

  /* Нормализаторы доступны модулям этапа 2 и тестам миграции. */
  game.normalize = {
    orders: normalizeOrders,
    workshopUp: normalizeWorkshopUp,
    calendar: normalizeCalendar,
    quality: SW.storage.qualityFields,
    /* Этап 3: нормализаторы мира доступны тестам миграции. */
    poi: normalizePoi,
    dungeons: normalizeDungeons,
    ship: normalizeShip,
    journey: normalizeJourney,
    /* Этапы 4–7: нормализаторы новых секций. */
    story: normalizeStory,
    codex: normalizeCodex,
    minigames: normalizeMinigames,
    survival: normalizeSurvival,
    challenges: normalizeChallenges,
    guide: normalizeGuide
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
    const slots = SW.game.derived.modSlots(SW.workshop.save.find(swordId));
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

  /* Снятие модификации (§4.11, [решение D11]): аддитивная функция рядом с
     addMod(); установка модов не изменяется. Мод возвращается в инвентарь,
     слот освобождается; без места в инвентаре снятие блокируется. */
  game.removeMod = function (swordId, index) {
    if (!game.data) return { ok: false, reason: 'Нет персонажа.' };
    if (!SW.workshop.save.find(swordId)) return { ok: false, reason: 'Меч не найден.' };
    const list = game.data.mods[swordId];
    if (!Array.isArray(list) || !list.length) return { ok: false, reason: 'Модификации не установлены.' };
    const i = Number(index);
    if (!isFinite(i) || i < 0 || i >= list.length) return { ok: false, reason: 'Слот не найден.' };
    const modId = list[i];
    if (!SW.data.item(modId)) return { ok: false, reason: 'Модификация не найдена.' };
    if (!SW.game.inventory.add(modId, 1, { silent: true })) {
      return { ok: false, reason: 'В инвентаре нет места для модификации.' };
    }
    list.splice(i, 1);
    if (!list.length) delete game.data.mods[swordId];
    SW.events.emit('sword:mod-remove', { swordId: swordId, modId: modId });
    game.changed('remove-mod');
    return { ok: true, modId: modId };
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
