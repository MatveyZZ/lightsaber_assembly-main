'use strict';
/* Galaxy map and planet travel. */
(function () {
  const SW = window.SW;
  const U = SW.util;
  const UI = SW.ui;
  const S = SW.screens;

  SW.router.add('galaxy', {
    name: 'galaxy', title: 'Галактика', className: 'app game-app fixed-scene', shell: true,
    view: function () {
      const d = SW.game.data;
      if (!d) return S.frame('galaxy-screen', S.lockedPanel('Нет персонажа', 'Создайте персонажа, чтобы открыть карту галактики.', 'create'));
      const planets = SW.data.world.planets;

      return '<div class="screen galaxy-screen"><div class="screen-body">' +
        '<header class="screen-head"><span class="eyebrow">Карта галактики</span><h1>Маршруты и миры</h1>' +
        '<p>Перелёт стоит кредитов. Опасные миры открываются по мере роста уровня и выполнения заданий.</p></header>' +
        '<div class="galaxy-map">' + planets.map(function (planet, index) {
          const state = SW.game.derived.planetAvailable(planet);
          const current = d.galaxy.current === planet.id;
          const visited = d.galaxy.visited.indexOf(planet.id) > -1;
          return '<article class="planet-card ' + (current ? 'current' : '') + ' ' + (!state.ok ? 'locked' : '') + '" style="--i:' + index + '">' +
            '<div class="planet-art"><img src="' + U.esc(planet.icon) + '" alt=""><span class="danger-badge">☠ ' + planet.danger + '</span>' +
            (current ? '<span class="here">Вы здесь</span>' : '') + '</div>' +
            '<div class="planet-body"><span class="eyebrow">' + U.esc(planet.system) + '</span><h3>' + U.esc(planet.name) + '</h3>' +
            '<p>' + U.esc(planet.desc) + '</p>' +
            '<div class="tag-row">' + planet.resources.map(function (id) {
              const item = SW.data.item(id);
              return '<span class="tag">' + U.esc(item ? item.name : id) + '</span>';
            }).join('') + '</div>' +
            '<div class="planet-foot">' +
            (state.ok
              ? (current ? '<span class="muted">Текущая планета</span>' : '<button class="metal primary" data-act="travel" data-id="' + planet.id + '">Перелететь</button>')
              : '<span class="lock-reason">' + UI.icon('lock') + U.esc(state.reason) + '</span>') +
            '<button class="mini-btn" data-act="details" data-id="' + planet.id + '">Подробнее</button>' +
            '</div></div></article>';
        }).join('') + '</div></div></div>';
    },
    enter: function () { S.watchGame(); },
    leave: function () { S.unwatchGame(); },
    actions: {
      travel: function (el) {
        const result = SW.game.world.travel(el.dataset.id);
        if (!result.ok) { SW.ui.toast(result.reason, 'danger', 3200); return; }
        SW.router.navigate('planet/' + el.dataset.id);
      },
      details: function (el) {
        const planet = SW.data.world.planet(el.dataset.id);
        if (!planet) return;
        const locations = SW.data.world.planetLocations(planet.id);
        const npcs = SW.data.world.npcs.filter(function (n) { return n.planet === planet.id; });
        SW.ui.dialog({
          title: U.esc(planet.name),
          body: '<p>' + U.esc(planet.desc) + '</p>' +
            '<div class="dialog-tags">' + planet.resources.map(function (id) {
              const item = SW.data.item(id);
              return '<span class="tag">' + U.esc(item ? item.name : id) + '</span>';
            }).join('') + '</div>' +
            '<h3>Локации</h3><ul class="plain-list">' + locations.map(function (l) { return '<li>' + U.esc(l.name) + ' · опасность ' + l.danger + '</li>'; }).join('') + '</ul>' +
            '<h3>NPC</h3><ul class="plain-list">' + (npcs.length ? npcs.map(function (n) { return '<li>' + U.esc(n.name) + ' — ' + U.esc(n.role) + '</li>'; }).join('') : '<li>Никого не встречено</li>') + '</ul>',
          actions: [{ label: 'Закрыть' }]
        });
      }
    }
  });
})();
