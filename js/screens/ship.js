'use strict';
/* Этап 3: экран корабля — интерьер с зонами (кабина, навигация, двигатель,
   щиты, оружие, грузовой отсек), улучшения и журнал путешествий.
   Зоны имеют фиксированные места и реальные функции (этап 7.4). */
(function () {
  const SW = window.SW;
  const U = SW.util;
  const UI = SW.ui;
  const S = SW.screens;

  function systemPanel(entry, row) {
    const cost = row.cost;
    return '<article class="ship-system" data-system="' + entry.id + '">' +
      '<div class="ship-system-head">' + UI.icon(entry.icon) + '<b>' + U.esc(entry.name) + '</b>' +
      '<span class="ship-level">' + '◆'.repeat(row.level) + '◇'.repeat(3 - row.level) + '</span></div>' +
      '<p class="muted">' + U.esc(entry.desc) + '</p>' +
      '<div class="ship-effect"><span class="tag">' + U.esc(row.effect) + '</span>' +
      (row.next ? '<span class="tag next">След.: ' + U.esc(row.next) + '</span>' : '<span class="tag max">Максимум</span>') + '</div>' +
      (cost ? '<div class="ship-cost">' +
        '<span class="price">' + UI.icon('coin') + U.fmt(cost.credits) + '</span>' +
        cost.mats.map(function (m) {
          const have = SW.game.inventory.has(m.id, m.qty);
          return '<span class="mat ' + (have ? 'ok' : 'lack') + '">' + U.esc(m.name) + ' ' + Math.min(SW.game.inventory.count(m.id), m.qty) + '/' + m.qty + '</span>';
        }).join('') +
        '<button class="metal primary" data-act="upgrade" data-id="' + entry.id + '" ' + (row.canBuy.ok ? '' : 'disabled title="' + U.esc(row.canBuy.reason) + '"') + '>Улучшить</button>' +
        '</div>' : '<div class="ship-maxed">' + UI.icon('check') + ' Система улучшена до предела</div>') +
      '</article>';
  }

  function shipView() {
    const d = SW.game.data;
    if (!d) return S.frame('ship-screen', S.lockedPanel('Нет персонажа', 'Создайте персонажа, чтобы увидеть корабль.', 'create'));

    const rows = SW.game.ship.summary();
    const journal = SW.game.ship.journal();
    const planet = SW.data.world.planet(d.galaxy.current);
    const trips = d.ship.trips;

    return '<div class="screen ship-screen"><div class="screen-body">' +
      '<header class="screen-head"><span class="eyebrow">Ваш корабль</span><h1>' + UI.icon('compass') + ' Мостик</h1>' +
      '<div class="tag-row"><span class="tag">' + UI.icon('planet') + U.esc(planet ? planet.name : '—') + '</span>' +
      '<span class="tag">Перелётов: ' + trips + '</span>' +
      '<span class="tag">' + UI.icon('coin') + U.fmt(d.player.credits) + '</span></div></header>' +

      '<section class="ship-cockpit">' +
      '<div class="cockpit-view" aria-hidden="true"><span class="cockpit-star"></span><span class="cockpit-star s2"></span><span class="cockpit-star s3"></span></div>' +
      '<p>' + UI.icon('user') + ' <b>Кабина.</b> Панели горят циановым. Отсюда видны все системы — и маршрут до следующей планеты.</p>' +
      '<div class="result-actions">' +
      '<button class="metal primary" data-nav="galaxy">' + UI.icon('galaxy') + 'К навигационной карте</button>' +
      '<button class="metal" data-nav="planet/' + d.galaxy.current + '">' + UI.icon('planet') + 'На планету</button>' +
      '</div></section>' +

      '<section class="ship-grid">' + rows.map(function (row) {
        const entry = SW.data.explore.shipUpgrade(row.id);
        return systemPanel(entry, row);
      }).join('') + '</section>' +

      '<section class="gpanel"><h2 class="gpanel-title">Журнал путешествий</h2>' +
      (journal.length ? '<ul class="journey-log">' + journal.map(function (row) {
        return '<li><span class="day">День ' + row.day + '</span>' + U.esc(row.text) + '</li>';
      }).join('') + '</ul>' : '<p class="muted">Пока тихо. Совершите перелёт — навигация иногда ловит аномалии и сигналы.</p>') +
      '</section>' +
      '</div></div>';
  }

  const def = {
    name: 'ship', title: 'Корабль', className: 'app game-app fixed-scene', shell: true,
    view: function () { return shipView(); },
    enter: function () { S.watchGame(); },
    leave: function () { S.unwatchGame(); },
    actions: {
      upgrade: function (el) {
        const result = SW.game.ship.buy(el.dataset.id);
        if (!result.ok) { SW.ui.toast(result.reason, 'danger', 3200); return; }
        SW.router.rerender();
      }
    }
  };

  SW.router.add('ship', def);
})();