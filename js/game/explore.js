'use strict';
/* Этап 3: движок исследования — точки интереса, подземелья, погода и время
   суток. Все награды одноразовые в пределах лимитов (poi.count, cleared[],
   completed). Загрузка сохранения наград не выдаёт. */
(function () {
  const SW = window.SW;
  const U = SW.util;

  const explore = SW.game.explore = {};

  function data() { return SW.game.data; }

  /* ---------- Детерминированный ГПСЧ (как в combat/ai.js) ---------- */

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  explore.mulberry32 = mulberry32;

  /* ---------- Погода и время суток ----------
     Погода детерминирована игровым днём; время суток — реальными часами.
     Только модификаторы исследования, календарь этапа 2 не меняется. */

  function planetHash(planetId) {
    let h = 0;
    String(planetId || '').split('').forEach(function (c) { h = (h * 31 + c.charCodeAt(0)) | 0; });
    return Math.abs(h);
  }

  explore.weather = function (planetId, day) {
    const table = SW.data.explore.planetWeather[planetId] || ['clear'];
    const d = Math.max(1, U.int(day == null ? (data() ? data().calendar.day : 1) : day, 1, 999999));
    const id = table[(d + planetHash(planetId)) % table.length];
    return Object.assign({ id: id }, SW.data.explore.weatherTypes[id] || SW.data.explore.weatherTypes.clear);
  };

  explore.timePhase = function (date) {
    const hour = date ? date.getHours() : new Date().getHours();
    const list = SW.data.explore.timePhases;
    for (let i = 0; i < list.length; i++) {
      if (hour >= list[i].from && hour < list[i].to) return list[i];
    }
    return list[2];
  };

  /* Суммарные модификаторы исследования для текущей планеты. */
  explore.envMods = function () {
    const d = data();
    if (!d) return { loot: 0, encounter: 0, energy: 0, weather: null, phase: null };
    const weather = explore.weather(d.galaxy.current);
    const phase = explore.timePhase();
    return {
      loot: (weather.loot || 0) + (phase.loot || 0),
      encounter: (weather.encounter || 0) + (phase.encounter || 0),
      energy: (weather.energy || 0) + (phase.energy || 0),
      weather: weather,
      phase: phase
    };
  };

  /* ---------- Точки интереса ---------- */

  explore.poiList = function (locationId) {
    return SW.data.explore.poiForLocation(locationId);
  };

  explore.poiState = function (locationId, poiId) {
    const d = data();
    if (!d) return null;
    const loc = d.poi[locationId];
    return loc && loc[poiId] ? loc[poiId] : null;
  };

  explore.poiAvailable = function (locationId, poiId) {
    const def = SW.data.explore.poiForLocation(locationId).filter(function (p) { return p.id === poiId; })[0];
    if (!def) return { ok: false, reason: 'Точка не найдена.' };
    const d = data();
    if (!d) return { ok: false, reason: 'Нет персонажа.' };
    if (d.galaxy.current !== SW.data.world.location(locationId).planet) {
      return { ok: false, reason: 'Вы не на этой планете.' };
    }
    const state = explore.poiState(locationId, poiId);
    const max = def.max == null ? 1 : def.max;
    if (state && state.count >= max) return { ok: false, reason: 'Здесь больше ничего нет.', exhausted: true };
    const cost = def.energy || 5;
    if (d.vitals.energy < cost) return { ok: false, reason: 'Не хватает энергии (' + cost + ').' };
    return { ok: true, def: def, cost: cost };
  };

  /* Взаимодействие с POI: трата энергии, награда по таблице, счётчик.
     Повторные посещения не дают наград сверх лимита max. */
  explore.interactPoi = function (locationId, poiId) {
    const check = explore.poiAvailable(locationId, poiId);
    if (!check.ok) return check;
    const d = data();
    const def = check.def;
    const rng = Math.random;

    d.vitals.energy -= check.cost;
    const loc = d.poi[locationId] = d.poi[locationId] || {};
    const state = loc[poiId] = loc[poiId] || { at: '', done: false, count: 0 };
    state.count++;
    state.at = U.now();
    state.done = true;

    const outcomes = [];
    const cargoBonus = 1 + SW.game.ship.cargoBonus();
    const env = explore.envMods();

    (def.reward.items || []).forEach(function (pair) {
      let qty = Math.max(1, Math.round(pair[1] * cargoBonus * (1 + Math.max(0, env.loot))));
      if (rng() < Math.max(0, env.loot) && qty < pair[1] + 2) qty++;
      SW.game.inventory.add(pair[0], qty, { silent: true });
      const item = SW.data.item(pair[0]);
      outcomes.push({ type: 'item', text: 'Найдено: ' + (item ? item.name : pair[0]) + ' ×' + qty });
    });
    if (def.reward.credits) {
      const range = def.reward.credits;
      const credits = Math.round(U.rand(range[0], range[1]) * (1 + SW.game.derived.skillEffect('credits')));
      SW.game.addCredits(credits, 'POI: ' + def.name);
      outcomes.push({ type: 'credits', text: 'Кредиты: +' + credits });
    }
    const xp = 10 + (SW.data.world.location(locationId) || {}).danger * 5;
    SW.game.addXp(xp);
    outcomes.push({ type: 'xp', text: 'Опыт: +' + xp });

    /* Кодекс: первая точка интереса локации попадает в записи. */
    SW.game.codex.add('poi:' + poiId, 'poi', def.name);

    SW.game.quests.progress('poi', poiId, 1);
    SW.game.changed('poi');
    SW.game.progress.checkAchievements();
    return { ok: true, def: def, outcomes: outcomes, state: state };
  };

  /* ---------- Подземелья ---------- */

  const roomCache = {};

  function weightedKind(rng, weights) {
    const entries = Object.keys(weights).map(function (k) { return [k, weights[k]]; });
    return U.weighted(entries) || 'combat';
  }

  /* Детерминированная генерация комнат по seed подземелья.
     Первая комната — вход, последняя — выход. */
  function generateRooms(dungeon) {
    if (roomCache[dungeon.id]) return roomCache[dungeon.id];
    const rng = mulberry32(dungeon.seed);
    const type = SW.data.explore.dungeonTypes[dungeon.type] || SW.data.explore.dungeonTypes.ruins;
    const weights = Object.assign({}, type.roomWeights);
    delete weights.exit;
    const rooms = [];
    for (let i = 0; i < dungeon.rooms; i++) {
      if (i === dungeon.rooms - 1) {
        rooms.push({ index: i, kind: 'exit' });
        continue;
      }
      const kind = weightedKind(rng, weights);
      const room = { index: i, kind: kind };
      if (kind === 'combat') {
        room.enemy = dungeon.enemies[Math.floor(rng() * dungeon.enemies.length)] || dungeon.enemies[0];
      } else if (kind === 'loot') {
        const picks = 1 + Math.floor(rng() * 2);
        room.items = [];
        for (let j = 0; j < picks; j++) {
          const rare = rng() < 0.12 + dungeon.danger * 0.02;
          const table = rare ? SW.data.explore.roomLootRare : SW.data.explore.roomLoot;
          const entry = table[Math.floor(rng() * table.length)];
          room.items.push({ id: entry.id, qty: entry.min + Math.floor(rng() * (entry.max - entry.min + 1)) });
        }
        room.credits = 10 + dungeon.danger * 8 + Math.floor(rng() * 20);
      } else if (kind === 'trap') {
        room.damage = 4 + dungeon.danger * 2;
        room.energyLoss = 3 + Math.floor(rng() * 5);
      } else if (kind === 'event') {
        room.event = Math.floor(rng() * SW.data.explore.roomEvents.length);
      } else if (kind === 'terminal') {
        room.items = [{ id: SW.data.explore.roomLoot[Math.floor(rng() * SW.data.explore.roomLoot.length)].id, qty: 1 }];
        room.credits = 15 + dungeon.danger * 10;
      } else if (kind === 'rest') {
        room.heal = 15 + dungeon.danger * 3;
      }
      rooms.push(room);
    }
    roomCache[dungeon.id] = rooms;
    return rooms;
  }
  explore.generateRooms = generateRooms;

  explore.dungeonState = function (dungeonId) {
    const d = data();
    if (!d) return null;
    return d.dungeons[dungeonId] || null;
  };

  explore.dungeonAvailable = function (dungeonId) {
    const dungeon = SW.data.explore.dungeon(dungeonId);
    if (!dungeon) return { ok: false, reason: 'Подземелье не найдено.' };
    const d = data();
    if (!d) return { ok: false, reason: 'Нет персонажа.' };
    if (d.galaxy.current !== dungeon.planet) return { ok: false, reason: 'Вы не на этой планете.' };
    if (d.progression.level < dungeon.level) return { ok: false, reason: 'Нужен уровень ' + dungeon.level + '.' };
    const state = explore.dungeonState(dungeonId);
    if (state && state.completed) return { ok: false, reason: 'Подземелье уже пройдено.', completed: true };
    const cost = 10;
    if (d.vitals.energy < cost) return { ok: false, reason: 'Не хватает энергии (' + cost + ').' };
    return { ok: true, dungeon: dungeon, cost: cost, state: state };
  };

  /* Вход/продолжение: тратит энергию, возвращает текущую комнату. */
  explore.enterDungeon = function (dungeonId) {
    const check = explore.dungeonAvailable(dungeonId);
    if (!check.ok) return check;
    const d = data();
    d.vitals.energy -= check.cost;
    let state = d.dungeons[dungeonId];
    if (!state) {
      state = d.dungeons[dungeonId] = { entered: 0, room: 0, cleared: [], completed: false, at: '' };
    }
    state.entered++;
    state.at = U.now();
    SW.game.codex.add('dungeon:' + dungeonId, 'dungeon', check.dungeon.name);
    SW.game.changed('dungeon-enter');
    return { ok: true, dungeon: check.dungeon, state: state, room: generateRooms(check.dungeon)[Math.min(state.room, check.dungeon.rooms - 1)] };
  };

  explore.currentRoom = function (dungeonId) {
    const dungeon = SW.data.explore.dungeon(dungeonId);
    const state = explore.dungeonState(dungeonId);
    if (!dungeon || !state) return null;
    return generateRooms(dungeon)[Math.min(state.room, dungeon.rooms - 1)] || null;
  };

  /* Разрешение не-боевой комнаты: награда один раз (cleared), затем переход.
     Возвращает { ok, room, outcomes, finished }. */
  explore.resolveRoom = function (dungeonId) {
    const dungeon = SW.data.explore.dungeon(dungeonId);
    const state = explore.dungeonState(dungeonId);
    if (!dungeon || !state || state.completed) return { ok: false, reason: 'Подземелье недоступно.' };
    const rooms = generateRooms(dungeon);
    const room = rooms[Math.min(state.room, rooms.length - 1)];
    if (!room) return { ok: false, reason: 'Комната не найдена.' };
    if (state.cleared.indexOf(String(room.index)) > -1) {
      /* Комната уже зачищена — просто переходим дальше. */
      state.room = Math.min(rooms.length - 1, state.room + 1);
      SW.game.changed('dungeon-room');
      return { ok: true, room: room, outcomes: [], advanced: true };
    }

    const d = data();
    const outcomes = [];
    const cargoBonus = 1 + SW.game.ship.cargoBonus();

    if (room.kind === 'combat') {
      /* Бой начинается экраном; зачистка — по событию combat:end. */
      return { ok: true, room: room, combat: true, enemy: room.enemy };
    }

    if (room.kind === 'trap') {
      const dodge = SW.game.derived.player();
      const escaped = Math.random() < dodge.dodge + 0.15;
      if (escaped) {
        outcomes.push({ type: 'info', text: 'Ловушка сработала, но вы уклонились.' });
      } else {
        d.vitals.hp = Math.max(1, d.vitals.hp - room.damage);
        d.vitals.energy = Math.max(0, d.vitals.energy - room.energyLoss);
        outcomes.push({ type: 'bad', text: 'Ловушка: -' + room.damage + ' HP, -' + room.energyLoss + ' энергии.' });
      }
    } else if (room.kind === 'loot' || room.kind === 'terminal') {
      (room.items || []).forEach(function (pair) {
        const qty = Math.max(1, Math.round(pair.qty * cargoBonus));
        SW.game.inventory.add(pair.id, qty, { silent: true });
        const item = SW.data.item(pair.id);
        outcomes.push({ type: 'item', text: 'Найдено: ' + (item ? item.name : pair.id) + ' ×' + qty });
      });
      if (room.credits) {
        SW.game.addCredits(room.credits, 'Подземелье: ' + dungeon.name);
        outcomes.push({ type: 'credits', text: 'Кредиты: +' + room.credits });
      }
      if (room.kind === 'terminal') outcomes.push({ type: 'info', text: 'Терминал взломан.' });
    } else if (room.kind === 'event') {
      const event = SW.data.explore.roomEvents[room.event % SW.data.explore.roomEvents.length];
      outcomes.push({ type: 'info', text: event.text });
      if (event.reward.credits) {
        const credits = U.rand(event.reward.credits[0], event.reward.credits[1]);
        SW.game.addCredits(credits, 'Событие подземелья');
        outcomes.push({ type: 'credits', text: 'Кредиты: +' + credits });
      }
      if (event.reward.items) {
        event.reward.items.forEach(function (pair) {
          SW.game.inventory.add(pair[0], pair[1], { silent: true });
          const item = SW.data.item(pair[0]);
          outcomes.push({ type: 'item', text: 'Найдено: ' + (item ? item.name : pair[0]) + ' ×' + pair[1] });
        });
      }
      if (event.reward.xp) {
        SW.game.addXp(event.reward.xp);
        outcomes.push({ type: 'xp', text: 'Опыт: +' + event.reward.xp });
      }
    } else if (room.kind === 'rest') {
      SW.game.heal(room.heal, Math.round(room.heal / 2));
      outcomes.push({ type: 'good', text: 'Передышка: +' + room.heal + ' HP.' });
    }

    state.cleared.push(String(room.index));
    state.room = Math.min(rooms.length - 1, state.room + 1);
    SW.game.changed('dungeon-room');

    /* Последняя комната — выход: финальная награда один раз (completed). */
    const atExit = state.room >= rooms.length - 1 && state.cleared.indexOf(String(rooms.length - 1)) > -1;
    if (atExit && !state.completed) {
      state.completed = true;
      const reward = dungeon.reward || {};
      (reward.items || []).forEach(function (pair) {
        SW.game.inventory.add(pair[0], pair[1], { silent: true, toast: true });
      });
      if (reward.credits) SW.game.addCredits(reward.credits, 'Подземелье пройдено: ' + dungeon.name);
      if (reward.xp) SW.game.addXp(reward.xp);
      SW.game.quests.progress('dungeon', dungeonId, 1);
      outcomes.push({ type: 'reward', text: 'Подземелье пройдено! Финальная награда получена.' });
      SW.events.emit('dungeon:completed', { id: dungeonId });
    }

    SW.game.progress.checkAchievements();
    return { ok: true, room: room, outcomes: outcomes, finished: state.completed };
  };

  /* Зачистка боевой комнаты после победы (вызывается экраном подземелья). */
  explore.clearCombatRoom = function (dungeonId, enemyId) {
    const dungeon = SW.data.explore.dungeon(dungeonId);
    const state = explore.dungeonState(dungeonId);
    if (!dungeon || !state || state.completed) return false;
    const rooms = generateRooms(dungeon);
    const room = rooms[Math.min(state.room, rooms.length - 1)];
    if (!room || room.kind !== 'combat') return false;
    if (state.cleared.indexOf(String(room.index)) > -1) return false;
    state.cleared.push(String(room.index));
    state.room = Math.min(rooms.length - 1, state.room + 1);
    SW.game.quests.progress('dungeon-room', dungeonId, 1);
    SW.game.changed('dungeon-room');

    if (state.room >= rooms.length - 1 && state.cleared.indexOf(String(rooms.length - 1)) > -1 && !state.completed) {
      state.completed = true;
      const reward = dungeon.reward || {};
      (reward.items || []).forEach(function (pair) {
        SW.game.inventory.add(pair[0], pair[1], { silent: true, toast: true });
      });
      if (reward.credits) SW.game.addCredits(reward.credits, 'Подземелье пройдено: ' + dungeon.name);
      if (reward.xp) SW.game.addXp(reward.xp);
      SW.game.quests.progress('dungeon', dungeonId, 1);
      SW.events.emit('dungeon:completed', { id: dungeonId });
      SW.ui.toast('Подземелье пройдено: ' + dungeon.name, 'reward', 4200);
    }
    SW.game.save.schedule();
    void enemyId;
    return true;
  };

  /* Отступление/смерть в подземелье: прогресс комнат сохраняется,
     возврат к текущей комнате возможен при следующем входе. */
  explore.abandonDungeon = function () {
    const d = data();
    if (!d) return;
    void d;
  };

  /* Сводка для экрана: статус всех подземелий игры. */
  explore.dungeonSummary = function () {
    const d = data();
    return SW.data.explore.dungeons.map(function (dungeon) {
      const state = explore.dungeonState(dungeon.id);
      return {
        dungeon: dungeon,
        state: state,
        cleared: state ? state.cleared.length : 0,
        completed: !!(state && state.completed)
      };
    });
  };

  /* Ожидание боя из комнаты подземелья: экран боя зачищает комнату
     по результ и возвращает игрока в подземелье. */
  let pendingDungeon = null;

  explore.setPendingDungeon = function (dungeonId, enemyId) {
    pendingDungeon = { dungeonId: dungeonId, enemyId: enemyId };
  };

  explore.getPendingDungeon = function () { return pendingDungeon; };

  explore.clearPendingDungeon = function () { pendingDungeon = null; };
})();