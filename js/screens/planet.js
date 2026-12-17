'use strict';
/* Planet view: locations, exploration, NPCs, rest and boss encounters. */
(function () {
  const SW = window.SW;
  const U = SW.util;
  const UI = SW.ui;
  const S = SW.screens;

  function planetView(planetId) {
    const d = SW.game.data;
    if (!d) return S.frame('planet-screen', S.lockedPanel('Нет персонажа', 'Создайте персонажа, чтобы исследовать планеты.', 'create'));
    const planet = SW.data.world.planet(planetId || d.galaxy.current);
    if (!planet) return S.frame('planet-screen', S.lockedPanel('Маршрут неизвестен', 'Такой планеты нет на карте.', 'galaxy'));

    const state = SW.game.derived.planetAvailable(planet);
    if (!state.ok) {
      return S.frame('planet-screen', S.lockedPanel('Маршрут закрыт', state.reason + '. Выполняйте задания и повышайте уровень.', 'galaxy'));
    }

    const here = d.galaxy.current === planet.id;
    const locations = SW.data.world.planetLocations(planet.id);
    const npcs = SW.data.world.npcs.filter(function (n) { return n.planet === planet.id; });
    const boss = SW.game.world.bossFor(planet.id);
    const p = SW.game.derived.player();
    const active = SW.game.quests.activeList().filter(function (row) { return row.quest.giver && SW.data.world.npc(row.quest.giver) && SW.data.world.npc(row.quest.giver).planet === planet.id; });

    return '<div class="screen planet-screen"><div class="screen-body">' +
      S.planetHeader(planet) +
      '<div class="planet-toolbar">' +
      (here ? '' : '<button class="metal primary" data-act="travel" data-id="' + planet.id + '">Перелететь (' + (10 + planet.danger * 5) + ' кр.)</button>') +
      '<button class="metal" data-act="rest">' + UI.icon('heart') + 'Отдохнуть (15 кр.)</button>' +
      '<button class="metal" data-nav="galaxy">' + UI.icon('galaxy') + 'Карта</button>' +
      (boss && here ? '<button class="metal danger" data-act="boss" data-id="' + boss.id + '">' + UI.icon('skull') + 'Босс: ' + U.esc(boss.name) + '</button>' : '') +
      '<span class="toolbar-note">' + UI.icon('energy') + 'Энергия: ' + p.energy + ' / ' + p.energyMax + '</span>' +
      '</div>' +

      '<section class="planet-section"><h2>Локации</h2><div class="loc-grid">' + locations.map(function (loc) {
        const record = SW.game.world.explored(loc.id);
        return '<article class="loc-card">' +
          '<div class="loc-art"><img src="' + U.esc(loc.art) + '" alt="" loading="lazy"><span class="danger-badge">☠ ' + loc.danger + '</span></div>' +
          '<div class="loc-body"><span class="eyebrow">' + U.esc(loc.type) + '</span><h3>' + U.esc(loc.name) + '</h3><p>' + U.esc(loc.desc) + '</p>' +
          '<div class="tag-row">' + loc.resources.map(function (id) {
            const item = SW.data.item(id);
            return '<span class="tag">' + U.esc(item ? item.name : id) + '</span>';
          }).join('') + '</div>' +
          '<div class="loc-foot"><span class="muted">' + (record ? 'Посещений: ' + record.visits + (record.secretFound ? ' · тайник найден' : '') : 'Не исследовано') + '</span>' +
          '<button class="metal primary" data-act="explore" data-id="' + loc.id + '" ' + (here ? '' : 'disabled') + '>Исследовать (10 энергии)</button></div>' +
          '</div></article>';
      }).join('') + '</div></section>' +

      '<div class="planet-columns">' +
      '<section class="gpanel"><h2 class="gpanel-title">Персонажи</h2>' + (npcs.length ? '<div class="npc-list">' + npcs.map(function (npc) {
        return '<button class="npc-card" data-nav="dialogue/' + npc.id + '" ' + (here ? '' : 'disabled') + '>' +
          '<img src="' + U.esc(npc.portrait) + '" alt=""><span><b>' + U.esc(npc.name) + '</b><small>' + U.esc(npc.role) + '</small></span>' + UI.icon('talk') + '</button>';
      }).join('') + '</div>' : '<p class="muted">Здесь пока никого нет.</p>') + '</section>' +

      '<section class="gpanel"><h2 class="gpanel-title">Задания в регионе</h2>' + (active.length ? '<div class="quest-mini-list">' + active.map(function (row) {
        return '<button class="quest-mini" data-nav="quests"><b>' + U.esc(row.quest.name) + '</b><small>' + U.esc(row.quest.stages[row.active.stage].text) + '</small></button>';
      }).join('') + '</div>' : '<p class="muted">Нет активных заданий на этой планете. Поговорите с NPC.</p>') + '</section>' +
      '</div></div></div>';
  }

  const def = {
    name: 'planet', title: 'Планета', className: 'app game-app fixed-scene', shell: true,
    view: function (ctx) { return planetView(ctx.params.planetId); },
    enter: function () { S.watchGame(); },
    leave: function () { S.unwatchGame(); },
    actions: {
      travel: function (el) {
        const result = SW.game.world.travel(el.dataset.id);
        if (!result.ok) { SW.ui.toast(result.reason, 'danger', 3200); return; }
        SW.router.navigate('planet/' + el.dataset.id);
      },
      rest: function () {
        const result = SW.game.world.rest();
        if (!result.ok) { SW.ui.toast(result.reason, 'danger', 3200); return; }
        SW.ui.toast('Вы отдохнули. Здоровье и энергия восстановлены.', 'success', 3000);
        SW.router.rerender();
      },
      explore: function (el) {
        const result = SW.game.world.explore(el.dataset.id);
        if (!result.ok) { SW.ui.toast(result.reason, 'danger', 3600); return; }
        const loc = result.location;
        const outcomes = result.outcomes.map(function (o) {
          return '<li class="outcome ' + o.type + '">' + U.esc(o.text) + '</li>';
        }).join('');
        SW.ui.dialog({
          title: 'Исследование: ' + U.esc(loc.name),
          art: S.locationBg(loc),
          body: '<ul class="outcome-list">' + outcomes + '</ul>' +
            (result.encounter ? '<p class="warning-line">' + UI.icon('skull') + 'Из тени выходит противник!</p>' : '<p class="muted">Пока тихо. Можно продолжить путь.</p>'),
          actions: result.encounter
            ? [{ label: 'В бой', cls: 'primary', onClick: function () { SW.router.navigate('battle/' + result.encounter); } }, { label: 'Отступить' }]
            : [{ label: 'Продолжить' }]
        });
      },
      boss: function (el) {
        const enemy = SW.data.world.enemy(el.dataset.id);
        if (!enemy) return;
        SW.ui.confirm('Бой с боссом', 'Начать бой с «' + U.esc(enemy.name) + '»? Поражение стоит 10% кредитов.', function () {
          SW.router.navigate('battle/' + enemy.id);
        }, 'В бой', true);
      }
    }
  };

  SW.router.add('planet', def);
  SW.router.add('planet/:planetId', Object.assign({}, def, { name: 'planet-id' }));
})();
