'use strict';
/* Этап 6: кодекс и журнал — записи открываются по мере исследования.
   Хранение: state.codex.records[id] = { at, kind }. */
(function () {
  const SW = window.SW;
  const U = SW.util;

  const codex = SW.game.codex = {};

  function data() { return SW.game.data; }

  codex.has = function (id) {
    const d = data();
    return !!(d && d.codex.records[id]);
  };

  /* Добавляет запись, если её ещё нет. Возвращает true при первом открытии.
     Второй аргумент: строка (kind) или объект { kind, title }. */
  codex.add = function (id, kindOrMeta, title) {
    const d = data();
    if (!d || !id) return false;
    if (d.codex.records[id]) return false;
    let kind = kindOrMeta;
    let recTitle = title;
    if (kindOrMeta && typeof kindOrMeta === 'object') {
      kind = kindOrMeta.kind || 'lore';
      recTitle = kindOrMeta.title || id;
    }
    d.codex.records[id] = { at: U.now(), kind: kind || 'lore', title: recTitle || id };
    SW.game.changed('codex');
    return true;
  };

  codex.list = function (kind) {
    const d = data();
    if (!d) return [];
    return Object.keys(d.codex.records).map(function (id) {
      const rec = d.codex.records[id];
      return { id: id, kind: rec.kind, at: rec.at, title: rec.title || id };
    }).filter(function (row) {
      return !kind || kind === 'all' || row.kind === kind;
    }).sort(function (a, b) {
      return String(a.at).localeCompare(String(b.at));
    });
  };

  codex.count = function () {
    const d = data();
    return d ? Object.keys(d.codex.records).length : 0;
  };

  /* Автозаполнение из уже существующих систем: места, враги, артефакты. */
  codex.sync = function () {
    const d = data();
    if (!d) return;
    /* Планеты и локации, которые игрок посетил. */
    SW.data.world.planets.forEach(function (planet) {
      if (d.galaxy.visited.indexOf(planet.id) > -1) {
        codex.add('planet:' + planet.id, 'planet', planet.name);
      }
    });
    /* Посещённые места (исследованные локации). */
    const explored = (d.exploration && d.exploration.locations) || {};
    Object.keys(explored).forEach(function (locId) {
      const loc = SW.data.world.location(locId);
      if (loc) codex.add('place:' + locId, 'place', loc.name);
    });
    /* Враги, побеждённые в бою (коллекция трофеев). */
    Object.keys((d.collections && d.collections.enemies) || {}).forEach(function (enemyId) {
      const enemy = SW.data.world.enemy(enemyId);
      codex.add('enemy:' + enemyId, 'enemy', enemy ? enemy.name : enemyId);
    });
    /* Предметы-артефакты из коллекции. */
    Object.keys((d.collections && d.collections.items) || {}).forEach(function (itemId) {
      const item = SW.data.item(itemId);
      if (item && (item.rarity === 'epic' || item.rarity === 'legendary')) {
        codex.add('artifact:' + itemId, 'artifact', item.name);
      }
    });
    /* Спутники. */
    ((d.story && d.story.companions) || []).forEach(function (id) {
      const comp = SW.data.story.companion(id);
      codex.add('companion:' + id, 'companion', comp ? comp.name : id);
    });
    /* Концовка. */
    if (d.story && d.story.ending) {
      const ending = SW.data.story.endings[d.story.ending];
      codex.add('ending:' + d.story.ending, 'ending', ending ? ending.name : d.story.ending);
    }
  };
})();