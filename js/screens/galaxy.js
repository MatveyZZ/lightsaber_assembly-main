'use strict';
/* Galaxy map and planet travel. */
(function () {
  const SW = window.SW;
  const U = SW.util;
  const UI = SW.ui;
  const S = SW.screens;

  let selectedPlanet = null;

  SW.router.add('galaxy', {
    name: 'galaxy', title: 'Галактика', className: 'app game-app fixed-scene', shell: true,
    view: function () {
      const d = SW.game.data;
      if (!d) return S.frame('galaxy-screen', S.lockedPanel('Нет персонажа', 'Создайте персонажа, чтобы открыть карту галактики.', 'create'));
      
      const planets = SW.data.world.planets;
      const currentPlanetId = d.galaxy.current;

      /* Панель выбранной планеты */
      function renderPlanetPanel() {
        if (!selectedPlanet) {
          return '<aside class="galaxy-panel">' +
            '<div class="galaxy-panel-empty">' +
            UI.icon('galaxy') +
            '<p>Выберите планету на карте</p>' +
            '<small>Узнайте о локациях, NPC и ресурсах</small>' +
            '</div>' +
            '</aside>';
        }

        const planet = SW.data.world.planet(selectedPlanet);
        if (!planet) return '';

        const state = SW.game.derived.planetAvailable(planet);
        const current = d.galaxy.current === planet.id;
        const visited = d.galaxy.visited.indexOf(planet.id) > -1;
        const locations = SW.data.world.planetLocations(planet.id);
        const npcs = SW.data.world.npcs.filter(function (n) { return n.planet === planet.id; });

        return '<aside class="galaxy-panel">' +
          '<header class="galaxy-panel-header">' +
          '<div class="galaxy-panel-icon"><img src="' + U.esc(planet.icon) + '" alt=""></div>' +
          '<div class="galaxy-panel-title">' +
          '<span class="eyebrow">' + U.esc(planet.system) + '</span>' +
          '<h2>' + U.esc(planet.name) + '</h2>' +
          '</div>' +
          (current ? '<span class="galaxy-panel-badge">Вы здесь</span>' : '') +
          '</header>' +

          '<div class="galaxy-panel-content">' +
          '<p class="galaxy-panel-desc">' + U.esc(planet.desc) + '</p>' +

          '<div class="galaxy-panel-section">' +
          '<h3 class="galaxy-panel-section-title">' + UI.icon('skull') + 'Опасность</h3>' +
          '<div class="galaxy-panel-danger">' +
          '<span class="galaxy-danger-level">☠ ' + planet.danger + '</span>' +
          '</div>' +
          '</div>' +

          '<div class="galaxy-panel-section">' +
          '<h3 class="galaxy-panel-section-title">' + UI.icon('bag') + 'Ресурсы</h3>' +
          '<div class="galaxy-panel-resources">' +
          planet.resources.map(function (id) {
            const item = SW.data.item(id);
            return '<span class="galaxy-resource-tag">' + U.esc(item ? item.name : id) + '</span>';
          }).join('') +
          '</div>' +
          '</div>' +

          '<div class="galaxy-panel-section">' +
          '<h3 class="galaxy-panel-section-title">' + UI.icon('map') + 'Локации (' + locations.length + ')</h3>' +
          '<div class="galaxy-panel-locations">' +
          locations.map(function (loc) {
            return '<div class="galaxy-location">' +
              '<img src="' + U.esc(loc.art) + '" alt="" loading="lazy">' +
              '<div class="galaxy-location-info">' +
              '<b>' + U.esc(loc.name) + '</b>' +
              '<small>' + U.esc(loc.type) + ' · опасность ' + loc.danger + '</small>' +
              '</div>' +
              '</div>';
          }).join('') +
          '</div>' +
          '</div>' +

          '<div class="galaxy-panel-section">' +
          '<h3 class="galaxy-panel-section-title">' + UI.icon('talk') + 'NPC (' + npcs.length + ')</h3>' +
          (npcs.length ? 
            '<div class="galaxy-panel-npcs">' +
            npcs.map(function (npc) {
              return '<div class="galaxy-npc">' +
                '<img src="' + U.esc(npc.portrait) + '" alt="" loading="lazy">' +
                '<div class="galaxy-npc-info">' +
                '<b>' + U.esc(npc.name) + '</b>' +
                '<small>' + U.esc(npc.role) + '</small>' +
                '</div>' +
                '</div>';
            }).join('') +
            '</div>' :
            '<p class="muted">Никого не встречено</p>') +
          '</div>' +
          '</div>' +

          '<footer class="galaxy-panel-footer">' +
          (state.ok ? 
            (current ? 
              '<button class="metal" disabled>Текущая планета</button>' :
              '<button class="metal primary" data-act="travel" data-id="' + planet.id + '">Перелететь</button>') +
            '<button class="metal" data-act="close-panel">Закрыть</button>'
            :
            '<div class="galaxy-panel-locked">' +
            UI.icon('lock') + '<span>' + U.esc(state.reason) + '</span>' +
            '</div>' +
            '<button class="metal" data-act="close-panel">Закрыть</button>') +
          '</footer>' +
          '</aside>';
      }

      /* Карта галактики */
      return '<div class="screen galaxy-screen"><div class="screen-body">' +
        '<header class="screen-head">' +
        '<span class="eyebrow">Карта галактики</span>' +
        '<h1>Маршруты и миры</h1>' +
        '<p>Перелёт стоит кредитов. Опасные миры открываются по мере роста уровня и выполнения заданий.</p>' +
        '</header>' +

        '<div class="galaxy-layout">' +
        '<div class="galaxy-map">' +
        planets.map(function (planet, index) {
          const state = SW.game.derived.planetAvailable(planet);
          const current = d.galaxy.current === planet.id;
          const visited = d.galaxy.visited.indexOf(planet.id) > -1;
          const selected = selectedPlanet === planet.id;
          
          return '<button class="galaxy-planet-card ' + 
            (current ? 'current ' : '') + 
            (!state.ok ? 'locked ' : '') + 
            (selected ? 'selected ' : '') +
            (visited ? 'visited ' : '') +
            '" data-act="select" data-id="' + planet.id + '" style="--planet-index:' + index + '">' +
            
            '<div class="galaxy-planet-art">' +
            '<img src="' + U.esc(planet.icon) + '" alt="" loading="lazy">' +
            '<span class="galaxy-planet-danger">☠ ' + planet.danger + '</span>' +
            (current ? '<span class="galaxy-planet-here">Вы здесь</span>' : '') +
            (!state.ok ? '<span class="galaxy-planet-lock">' + UI.icon('lock') + '</span>' : '') +
            '</div>' +
            
            '<div class="galaxy-planet-info">' +
            '<span class="galaxy-planet-system">' + U.esc(planet.system) + '</span>' +
            '<h3 class="galaxy-planet-name">' + U.esc(planet.name) + '</h3>' +
            '</div>' +
            
            '</button>';
        }).join('') +
        '</div>' +

        renderPlanetPanel() +
        '</div>' +

        '</div></div>';
    },
    enter: function () { 
      selectedPlanet = null;
      S.watchGame(); 
    },
    leave: function () { S.unwatchGame(); },
    actions: {
      select: function (el) {
        selectedPlanet = el.dataset.id;
        SW.router.rerender();
      },
      'close-panel': function () {
        selectedPlanet = null;
        SW.router.rerender();
      },
      travel: function (el) {
        const result = SW.game.world.travel(el.dataset.id);
        if (!result.ok) { SW.ui.toast(result.reason, 'danger', 3200); return; }
        SW.router.navigate('planet/' + el.dataset.id);
      },
      /* Оставлено для совместимости со старыми тестами */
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
