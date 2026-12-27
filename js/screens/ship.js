'use strict';
/* Этап 3: экран корабля — интерьер с зонами (кабина, навигация, двигатель,
   щиты, оружие, грузовой отсек), улучшения и журнал путешествий.
   Зоны имеют фиксированные места и реальные функции (этап 7.4). */
(function () {
  const SW = window.SW;
  const U = SW.util;
  const UI = SW.ui;
  const S = SW.screens;

  let activeTab = 'systems';

  function systemPanel(entry, row) {
    const cost = row.cost;
    return '<article class="ship-system-card" data-system="' + entry.id + '">' +
      '<div class="ship-system-head">' +
      '<div class="ship-system-icon">' + UI.icon(entry.icon) + '</div>' +
      '<div class="ship-system-info">' +
      '<b class="ship-system-name">' + U.esc(entry.name) + '</b>' +
      '<div class="ship-system-level">' +
      '<span class="ship-level-pips">' + '◆'.repeat(row.level) + '◇'.repeat(3 - row.level) + '</span>' +
      '<span class="ship-level-text">Уровень ' + row.level + '/3</span>' +
      '</div>' +
      '</div>' +
      '</div>' +
      
      '<p class="ship-system-desc">' + U.esc(entry.desc) + '</p>' +
      
      '<div class="ship-system-effect">' +
      '<div class="ship-effect-current">' +
      '<span class="ship-effect-label">Сейчас</span>' +
      '<span class="ship-effect-value">' + U.esc(row.effect) + '</span>' +
      '</div>' +
      (row.next ? 
        '<div class="ship-effect-next">' +
        '<span class="ship-effect-label">Следующий уровень</span>' +
        '<span class="ship-effect-value">' + U.esc(row.next) + '</span>' +
        '</div>' :
        '<div class="ship-effect-max">' + UI.icon('check') + 'Максимальный уровень</div>') +
      '</div>' +
      
      (cost ? 
        '<div class="ship-system-cost">' +
        '<div class="ship-cost-credits">' + UI.icon('coin') + '<b>' + U.fmt(cost.credits) + '</b></div>' +
        '<div class="ship-cost-materials">' +
        cost.mats.map(function (m) {
          const have = SW.game.inventory.has(m.id, m.qty);
          return '<span class="ship-mat ' + (have ? 'ok' : 'lack') + '">' +
            UI.icon(have ? 'check' : 'close') +
            U.esc(m.name) + ' <b>' + Math.min(SW.game.inventory.count(m.id), m.qty) + '/' + m.qty + '</b></span>';
        }).join('') +
        '</div>' +
        '<button class="metal primary" data-act="upgrade" data-id="' + entry.id + '" ' + 
        (row.canBuy.ok ? '' : 'disabled title="' + U.esc(row.canBuy.reason) + '"') + '>Улучшить</button>' +
        '</div>' :
        '<div class="ship-system-maxed">' + UI.icon('check') + ' Система улучшена до предела</div>') +
      '</article>';
  }

  function shipView() {
    const d = SW.game.data;
    if (!d) return S.frame('ship-screen', S.lockedPanel('Нет персонажа', 'Создайте персонажа, чтобы увидеть корабль.', 'create'));

    const rows = SW.game.ship.summary();
    const journal = SW.game.ship.journal();
    const planet = SW.data.world.planet(d.galaxy.current);
    const trips = d.ship.trips;

    /* Вкладки корабля */
    const tabs = [
      { id: 'systems', label: 'Системы', icon: 'gear' },
      { id: 'travel', label: 'Путешествия', icon: 'compass' },
      { id: 'journal', label: 'Журнал', icon: 'scroll' }
    ];

    /* Вкладка: Системы */
    function renderSystems() {
      return '<div class="ship-tab-content">' +
        '<section class="ship-cockpit">' +
        '<div class="ship-cockpit-view" aria-hidden="true">' +
        '<span class="ship-cockpit-star"></span>' +
        '<span class="ship-cockpit-star s2"></span>' +
        '<span class="ship-cockpit-star s3"></span>' +
        '</div>' +
        '<div class="ship-cockpit-content">' +
        '<div class="ship-cockpit-info">' +
        UI.icon('user') +
        '<div>' +
        '<b>Кабина пилота</b>' +
        '<p>Панели горят циановым. Отсюда видны все системы — и маршрут до следующей планеты.</p>' +
        '</div>' +
        '</div>' +
        '<div class="ship-cockpit-actions">' +
        '<button class="metal primary" data-nav="galaxy">' + UI.icon('galaxy') + 'К навигационной карте</button>' +
        '<button class="metal" data-nav="planet/' + d.galaxy.current + '">' + UI.icon('planet') + 'На планету</button>' +
        '</div>' +
        '</div>' +
        '</section>' +

        '<section class="ship-systems-grid">' +
        rows.map(function (row) {
          const entry = SW.data.explore.shipUpgrade(row.id);
          return systemPanel(entry, row);
        }).join('') +
        '</section>' +
        '</div>';
    }

    /* Вкладка: Путешествия */
    function renderTravel() {
      const planets = SW.data.world.planets.filter(function (p) {
        const state = SW.game.derived.planetAvailable(p);
        return state.ok;
      });

      return '<div class="ship-tab-content">' +
        '<section class="ship-travel-header">' +
        '<h2 class="ship-section-title">' + UI.icon('compass') + 'Быстрое путешествие</h2>' +
        '<p>Выберите планету для перелёта. Стоимость зависит от расстояния и уровня двигателя.</p>' +
        '</section>' +

        '<div class="ship-travel-grid">' +
        planets.map(function (p) {
          const current = d.galaxy.current === p.id;
          const visited = d.galaxy.visited.indexOf(p.id) > -1;
          const travelCost = Math.max(1, Math.round((10 + p.danger * 5) * (1 - SW.game.ship.travelDiscount())));
          
          return '<div class="ship-travel-card ' + (current ? 'current' : '') + '">' +
            '<div class="ship-travel-icon">' +
            '<img src="' + U.esc(p.icon) + '" alt="" loading="lazy">' +
            (current ? '<span class="ship-travel-badge">Вы здесь</span>' : '') +
            '</div>' +
            '<div class="ship-travel-info">' +
            '<span class="ship-travel-system">' + U.esc(p.system) + '</span>' +
            '<b class="ship-travel-name">' + U.esc(p.name) + '</b>' +
            '<small class="ship-travel-danger">☠ Опасность ' + p.danger + '</small>' +
            '</div>' +
            (current ? 
              '<button class="metal" disabled>Текущая</button>' :
              '<button class="metal primary" data-act="travel-to" data-id="' + p.id + '">' +
              UI.icon('coin') + travelCost + ' кр.</button>') +
            '</div>';
        }).join('') +
        '</div>' +

        '<section class="ship-travel-stats">' +
        '<div class="ship-stat-card">' +
        '<span class="ship-stat-label">Перелётов совершено</span>' +
        '<b class="ship-stat-value">' + trips + '</b>' +
        '</div>' +
        '<div class="ship-stat-card">' +
        '<span class="ship-stat-label">Планет посещено</span>' +
        '<b class="ship-stat-value">' + d.galaxy.visited.length + '</b></div>' +
        '<div class="ship-stat-card">' +
        '<span class="ship-stat-label">Скидка на перелёт</span>' +
        '<b class="ship-stat-value">' + Math.round(SW.game.ship.travelDiscount() * 100) + '%</b>' +
        '</div>' +
        '</section>' +
        '</div>';
    }

    /* Вкладка: Журнал */
    function renderJournal() {
      return '<div class="ship-tab-content">' +
        '<section class="ship-journal">' +
        '<h2 class="ship-section-title">' + UI.icon('scroll') + 'Журнал путешествий</h2>' +
        (journal.length ? 
          '<div class="ship-journal-list">' +
          journal.map(function (row) {
            return '<div class="ship-journal-entry">' +
              '<span class="ship-journal-day">День ' + row.day + '</span>' +
              '<span class="ship-journal-text">' + U.esc(row.text) + '</span>' +
              '</div>';
          }).join('') +
          '</div>' :
          '<p class="muted">Пока тихо. Совершите перелёт — навигация иногда ловит аномалии и сигналы.</p>') +
        '</section>' +
        '</div>';
    }

    /* Выбор содержимого вкладки */
    let tabContent = '';
    if (activeTab === 'systems') tabContent = renderSystems();
    else if (activeTab === 'travel') tabContent = renderTravel();
    else if (activeTab === 'journal') tabContent = renderJournal();

    return '<div class="screen ship-screen"><div class="screen-body">' +
      '<header class="ship-header">' +
      '<div class="ship-header-main">' +
      '<span class="eyebrow">Ваш корабль</span>' +
      '<h1>' + UI.icon('compass') + ' Мостик</h1>' +
      '</div>' +
      '<div class="ship-header-stats">' +
      '<span class="ship-header-stat">' + UI.icon('planet') + U.esc(planet ? planet.name : '—') + '</span>' +
      '<span class="ship-header-stat">' + UI.icon('compass') + 'Перелётов: ' + trips + '</span>' +
      '<span class="ship-header-stat">' + UI.icon('coin') + U.fmt(d.player.credits) + '</span>' +
      '</div>' +
      '</header>' +

      '<nav class="ship-tabs" role="tablist">' +
      tabs.map(function (tab) {
        return '<button class="ship-tab ' + (activeTab === tab.id ? 'active' : '') + '" ' +
          'role="tab" aria-selected="' + (activeTab === tab.id) + '" data-act="tab" data-id="' + tab.id + '">' +
          UI.icon(tab.icon) + '<span>' + tab.label + '</span></button>';
      }).join('') +
      '</nav>' +

      tabContent +
      '</div></div>';
  }

  const def = {
    name: 'ship', title: 'Корабль', className: 'app game-app fixed-scene', shell: true,
    view: function () { return shipView(); },
    enter: function () { S.watchGame(); },
    leave: function () { S.unwatchGame(); },
    actions: {
      tab: function (el) {
        activeTab = el.dataset.id;
        SW.router.rerender();
      },
      upgrade: function (el) {
        const result = SW.game.ship.buy(el.dataset.id);
        if (!result.ok) { SW.ui.toast(result.reason, 'danger', 3200); return; }
        SW.router.rerender();
      },
      'travel-to': function (el) {
        const result = SW.game.world.travel(el.dataset.id);
        if (!result.ok) { SW.ui.toast(result.reason, 'danger', 3200); return; }
        SW.router.navigate('planet/' + el.dataset.id);
      }
    }
  };

  SW.router.add('ship', def);
})();