'use strict';
/* Этап 6: кодекс и журнал — записи открываются по мере исследования мира. */
(function () {
  const SW = window.SW;
  const U = SW.util;
  const UI = SW.ui;
  const S = SW.screens;

  let tab = 'all';

  const TABS = [
    { id: 'all', name: 'Все', icon: 'grid' },
    { id: 'place', name: 'Места', icon: 'map' },
    { id: 'planet', name: 'Планеты', icon: 'planet' },
    { id: 'poi', name: 'Точки', icon: 'target' },
    { id: 'dungeon', name: 'Подземелья', icon: 'skull' },
    { id: 'enemy', name: 'Бестиарий', icon: 'sword' },
    { id: 'artifact', name: 'Артефакты', icon: 'trophy' },
    { id: 'companion', name: 'Спутники', icon: 'user' },
    { id: 'ending', name: 'Концовки', icon: 'star' },
    { id: 'lore', name: 'Записи', icon: 'scroll' }
  ];

  function codexView() {
    const d = SW.game.data;
    if (!d) return S.frame('codex-screen', S.lockedPanel('Нет персонажа', 'Создайте персонажа, чтобы вести кодекс.', 'create'));

    SW.game.codex.sync();
    const records = SW.game.codex.list(tab);
    const total = SW.game.codex.count();

    return '<div class="screen codex-screen"><div class="screen-body">' +
      '<header class="screen-head"><span class="eyebrow">Кодекс и журнал</span><h1>' + UI.icon('scroll') + ' Записи исследователя</h1>' +
      '<p>Открывается по мере исследования мира: места, противники, артефакты, спутники и находки.</p>' +
      '<div class="tag-row"><span class="tag big">' + total + ' записей</span></div></header>' +
      '<div class="inv-tabs codex-tabs">' + TABS.map(function (t) {
        return '<button class="inv-tab ' + (tab === t.id ? 'active' : '') + '" data-act="tab" data-id="' + t.id + '">' + UI.icon(t.icon) + t.name + '</button>';
      }).join('') + '</div>' +
      (records.length ? '<div class="codex-list">' + records.map(function (row) {
        return '<article class="codex-card kind-' + row.kind + '">' +
          '<span class="codex-kind">' + U.esc(kindName(row.kind)) + '</span>' +
          '<b>' + U.esc(recordTitle(row.id, row)) + '</b>' +
          (row.at ? '<small class="muted">' + U.esc(String(row.at).slice(0, 10)) + '</small>' : '') +
          '</article>';
      }).join('') + '</div>' : S.empty('Записей пока нет', 'Исследуйте планеты, побеждайте врагов и находите артефакты — кодекс пополнится сам.')) +
      '</div></div>';
  }

  function kindName(kind) {
    return ({
      place: 'Место', planet: 'Планета', poi: 'Точка интереса', dungeon: 'Подземелье',
      enemy: 'Бестиарий', artifact: 'Артефакт', companion: 'Спутник', ending: 'Концовка', lore: 'Запись'
    })[kind] || kind;
  }

  function recordTitle(id, row) {
    if (row.title) return row.title;
    /* Резерв: имя из данных игры. */
    const parts = id.split(':');
    if (parts[0] === 'enemy') { const e = SW.data.world.enemy(parts[1]); if (e) return e.name; }
    if (parts[0] === 'planet') { const p = SW.data.world.planet(parts[1]); if (p) return p.name; }
    if (parts[0] === 'place') { const l = SW.data.world.location(parts[1]); if (l) return l.name; }
    return id;
  }

  const def = {
    name: 'codex', title: 'Кодекс', className: 'app game-app fixed-scene', shell: true,
    view: function () { return codexView(); },
    enter: function () { S.watchGame(); },
    leave: function () { S.unwatchGame(); },
    actions: {
      tab: function (el) { tab = el.dataset.id; SW.router.rerender(); }
    }
  };

  SW.router.add('codex', def);
})();