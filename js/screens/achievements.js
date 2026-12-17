'use strict';
/* Achievements and collections. */
(function () {
  const SW = window.SW;
  const U = SW.util;
  const UI = SW.ui;
  const S = SW.screens;

  SW.router.add('achievements', {
    name: 'achievements', title: 'Достижения', className: 'app game-app fixed-scene', shell: true,
    view: function () {
      const d = SW.game.data;
      if (!d) return S.frame('achievements-screen', S.lockedPanel('Нет персонажа', 'Создайте персонажа, чтобы открыть достижения.', 'create'));
      const list = SW.game.progress.achievementList();
      const unlocked = list.filter(function (row) { return row.unlocked; }).length;
      const m = SW.game.progress.metrics();

      return '<div class="screen achievements-screen"><div class="screen-body">' +
        '<header class="screen-head"><span class="eyebrow">Прогресс</span><h1>Достижения</h1>' +
        '<p>Открываются за клинки, победы, исследования и ремесло.</p>' +
        '<div class="tag-row"><span class="tag big">' + UI.icon('trophy') + unlocked + ' / ' + list.length + '</span></div></header>' +
        '<div class="ach-stats">' +
        ['swords:Мечей', 'wins:Побед', 'bosses:Боссов', 'planets:Планет', 'quests:Заданий', 'crafted:Крафтов', 'items:Предметов', 'enemies:Противников', 'locations:Локаций', 'crystals:Кристаллов', 'mods:Модов', 'rep:Репутация'].map(function (pair) {
          const parts = pair.split(':');
          return '<span class="ach-stat"><b>' + (m[parts[0]] || 0) + '</b><small>' + parts[1] + '</small></span>';
        }).join('') + '</div>' +
        '<div class="ach-grid">' + list.map(function (row) {
          const a = row.def;
          let progress = 0;
          if (a.cond.type === 'combo') progress = SW.game.progress.conditionMet(a) ? 1 : 0;
          else progress = Math.min(1, (m[a.cond.type] || 0) / (a.cond.value || 1));
          return '<article class="ach-card ' + (row.unlocked ? 'unlocked' : '') + '">' +
            '<div class="ach-icon">' + UI.icon(a.icon) + '</div>' +
            '<div class="ach-body"><b>' + U.esc(a.name) + '</b><small>' + U.esc(a.desc) + '</small>' +
            (row.unlocked ? '<span class="ach-date">' + new Date(row.at).toLocaleDateString('ru') + '</span>' :
              '<div class="ach-bar">' + UI.bar(Math.round(progress * 100), 100, 'ach', '') + '</div>') + '</div>' +
            '</article>';
        }).join('') + '</div></div></div>';
    }
  });

  let colTab = 'swords';
  const COLS = [
    { id: 'swords', name: 'Мечи' },
    { id: 'parts', name: 'Детали' },
    { id: 'crystals', name: 'Кристаллы' },
    { id: 'items', name: 'Предметы' },
    { id: 'enemies', name: 'Противники' },
    { id: 'planets', name: 'Планеты' },
    { id: 'locations', name: 'Локации' }
  ];

  function colBody(tab) {
    const d = SW.game.data;
    const c = d.collections;
    if (tab === 'swords') {
      return SW.workshop.save.list().map(function (sword) {
        const stats = SW.game.derived.sword(sword);
        return '<article class="col-card sword">' +
          '<div class="col-art">' + SW.workshop.model.render(sword, { mini: true }) + '</div>' +
          '<b>' + U.esc(sword.name) + '</b><small>' + U.esc(stats.effectName) + '</small>' +
          '<span class="col-stat">Урон ' + stats.damage + ' · Крит ' + Math.round(stats.crit * 100) + '%</span></article>';
      }).join('') || S.empty('Мечей пока нет', 'Создайте клинок в мастерской.');
    }
    if (tab === 'parts') {
      const parts = SW.data.parts;
      const rows = [];
      parts.handles.forEach(function (h, i) {
        rows.push({ key: 'handle:' + i, have: c.parts['handle:' + i], name: h.name, art: h.src, type: 'Рукоять' });
      });
      parts.emitters.forEach(function (e, i) {
        rows.push({ key: 'emitter:' + i, have: c.parts['emitter:' + i], name: e.name, art: e.src, type: 'Эмиттер' });
      });
      return rows.map(function (row) {
        return '<article class="col-card part ' + (row.have ? '' : 'unknown') + '">' +
          '<div class="col-art"><img src="' + U.esc(row.art) + '" alt=""></div>' +
          '<b>' + (row.have ? U.esc(row.name) : 'Неизвестно') + '</b><small>' + row.type + '</small></article>';
      }).join('');
    }
    if (tab === 'crystals') {
      const parts = SW.data.parts;
      const rows = parts.crystals.map(function (cr, i) {
        return { key: 'crystal:' + i, have: c.crystals['crystal:' + i], name: cr.name, art: cr.src };
      });
      SW.data.items.list.filter(function (item) { return item.cat === 'crystal'; }).forEach(function (item) {
        rows.push({ key: 'item:' + item.id, have: SW.game.inventory.has(item.id, 1) ? { name: item.name } : null, name: item.name, art: UI.itemIcon(item) });
      });
      return rows.map(function (row) {
        return '<article class="col-card crystal ' + (row.have ? '' : 'unknown') + '">' +
          '<div class="col-art"><img src="' + U.esc(row.art) + '" alt=""></div>' +
          '<b>' + (row.have ? U.esc(row.name) : 'Неизвестно') + '</b><small>Кристалл</small></article>';
      }).join('');
    }
    if (tab === 'items') {
      return SW.data.items.list.map(function (item) {
        const have = c.items[item.id];
        return '<article class="col-card ' + S.rarity(item.rarity) + ' ' + (have ? '' : 'unknown') + '">' +
          '<div class="col-art"><img src="' + UI.itemIcon(item) + '" alt=""></div>' +
          '<b>' + (have ? U.esc(item.name) : 'Неизвестно') + '</b><small>' + (have ? UI.rarityName(item.rarity) : 'Не найдено') + '</small></article>';
      }).join('');
    }
    if (tab === 'enemies') {
      return SW.data.world.enemies.map(function (enemy) {
        const have = c.enemies[enemy.id];
        return '<article class="col-card enemy ' + (have ? '' : 'unknown') + '">' +
          '<div class="col-art"><img src="' + UI.enemySprite(enemy.id) + '" alt=""></div>' +
          '<b>' + (have ? U.esc(enemy.name) : 'Неизвестно') + '</b><small>' + (enemy.boss ? 'Босс' : enemy.cls === 'elite' ? 'Элита' : 'Противник') + ' · ур. ' + enemy.level + '</small></article>';
      }).join('');
    }
    if (tab === 'planets') {
      return SW.data.world.planets.map(function (planet) {
        const have = c.planets[planet.id];
        return '<article class="col-card planet ' + (have ? '' : 'unknown') + '">' +
          '<div class="col-art"><img src="' + U.esc(planet.icon) + '" alt=""></div>' +
          '<b>' + (have ? U.esc(planet.name) : 'Неизвестно') + '</b><small>' + (have ? planet.type : 'Маршрут не посещён') + '</small></article>';
      }).join('');
    }
    return SW.data.world.locations.map(function (loc) {
      const have = c.locations[loc.id];
      return '<article class="col-card location ' + (have ? '' : 'unknown') + '">' +
        '<div class="col-art"><img src="' + U.esc(loc.art) + '" alt=""></div>' +
        '<b>' + (have ? U.esc(loc.name) : 'Неизвестно') + '</b><small>' + (have ? loc.type : 'Не исследовано') + '</small></article>';
    }).join('');
  }

  SW.router.add('collections', {
    name: 'collections', title: 'Коллекции', className: 'app game-app fixed-scene', shell: true,
    view: function () {
      const d = SW.game.data;
      if (!d) return S.frame('collections-screen', S.lockedPanel('Нет персонажа', 'Создайте персонажа, чтобы открыть коллекции.', 'create'));
      return '<div class="screen collections-screen"><div class="screen-body">' +
        '<header class="screen-head"><span class="eyebrow">Архив</span><h1>Коллекции</h1>' +
        '<p>Всё, что вы создали, нашли и победили.</p></header>' +
        '<div class="inv-tabs">' + COLS.map(function (tab) {
          const p = SW.game.collections.progress(tab.id);
          return '<button class="inv-tab ' + (colTab === tab.id ? 'active' : '') + '" data-act="tab" data-id="' + tab.id + '">' + tab.name + ' ' + p.have + '/' + p.total + '</button>';
        }).join('') + '</div>' +
        '<div class="col-grid">' + colBody(colTab) + '</div></div></div>';
    },
    actions: {
      tab: function (el) { colTab = el.dataset.id; SW.router.rerender(); }
    }
  });
})();
