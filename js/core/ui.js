'use strict';
/* Shared UI helpers: pixel icons, bars, panels, modal dialogs, toasts and the game shell. */
(function () {
  const SW = window.SW;
  const U = SW.util;

  /* 12x12 pixel icons built from rectangles. Keeps the UI crisp without extra image requests. */
  const ICONS = {
    home: [[2, 4, 2, 2], [8, 4, 2, 2], [4, 2, 4, 2], [1, 6, 10, 2], [2, 8, 8, 3]],
    user: [[5, 1, 2, 2], [4, 3, 4, 2], [3, 5, 6, 4], [2, 9, 8, 2]],
    galaxy: [[5, 1, 2, 2], [3, 3, 2, 2], [7, 3, 2, 2], [1, 5, 2, 2], [9, 5, 2, 2], [3, 7, 2, 2], [7, 7, 2, 2], [5, 9, 2, 2], [5, 5, 2, 2]],
    compass: [[5, 1, 2, 10], [1, 5, 10, 2], [3, 3, 2, 2], [7, 7, 2, 2]],
    bag: [[4, 1, 4, 2], [2, 3, 8, 7], [4, 5, 1, 3], [7, 5, 1, 3]],
    hammer: [[1, 2, 3, 3], [3, 4, 2, 2], [5, 6, 2, 2], [7, 8, 2, 2], [9, 9, 2, 2]],
    flask: [[4, 1, 4, 2], [5, 3, 2, 2], [3, 5, 6, 6], [4, 7, 4, 2]],
    star: [[5, 1, 2, 2], [4, 3, 4, 2], [2, 5, 8, 2], [3, 7, 2, 2], [7, 7, 2, 2], [2, 9, 2, 2], [8, 9, 2, 2]],
    scroll: [[2, 2, 8, 8], [3, 3, 6, 1], [3, 5, 6, 1], [3, 7, 4, 1]],
    trophy: [[3, 1, 6, 2], [2, 3, 8, 3], [4, 6, 4, 2], [5, 8, 2, 2], [3, 10, 6, 1]],
    grid: [[2, 2, 3, 3], [7, 2, 3, 3], [2, 7, 3, 3], [7, 7, 3, 3]],
    gear: [[5, 1, 2, 2], [2, 3, 2, 2], [8, 3, 2, 2], [1, 5, 2, 2], [9, 5, 2, 2], [2, 7, 2, 2], [8, 7, 2, 2], [5, 9, 2, 2], [4, 4, 4, 4]],
    sword: [[8, 1, 2, 2], [7, 2, 2, 2], [6, 3, 2, 2], [5, 4, 2, 2], [4, 5, 2, 2], [3, 6, 2, 2], [2, 7, 2, 2], [3, 8, 2, 2], [2, 9, 2, 2], [4, 8, 1, 1]],
    coin: [[4, 2, 4, 1], [3, 3, 6, 6], [4, 9, 4, 1], [5, 4, 2, 4]],
    heart: [[3, 2, 2, 2], [7, 2, 2, 2], [2, 4, 8, 3], [3, 7, 6, 2], [4, 9, 4, 1], [5, 10, 2, 1]],
    energy: [[6, 1, 2, 3], [4, 4, 3, 3], [2, 7, 4, 2], [5, 7, 2, 4]],
    shield: [[4, 1, 4, 1], [3, 2, 6, 4], [4, 6, 4, 2], [5, 8, 2, 2], [6, 10, 1, 1]],
    lock: [[4, 2, 4, 3], [3, 5, 6, 6], [5, 7, 2, 2]],
    close: [[3, 3, 2, 2], [7, 7, 2, 2], [7, 3, 2, 2], [3, 7, 2, 2], [5, 5, 2, 2]],
    left: [[7, 2, 2, 2], [5, 4, 2, 2], [3, 6, 2, 2], [5, 8, 2, 2], [7, 10, 2, 2]],
    right: [[3, 2, 2, 2], [5, 4, 2, 2], [7, 6, 2, 2], [5, 8, 2, 2], [3, 10, 2, 2]],
    plus: [[5, 2, 2, 8], [2, 5, 8, 2]],
    check: [[2, 6, 2, 2], [4, 8, 2, 2], [6, 6, 2, 2], [8, 4, 2, 2], [10, 2, 2, 2]],
    play: [[3, 2, 2, 8], [5, 4, 2, 6], [7, 6, 2, 2]],
    map: [[2, 2, 8, 8], [4, 3, 1, 6], [7, 3, 1, 6]],
    planet: [[5, 2, 2, 1], [3, 3, 6, 1], [2, 4, 8, 4], [3, 8, 6, 1], [5, 9, 2, 1]],
    talk: [[2, 2, 8, 6], [4, 8, 2, 2], [3, 10, 1, 1], [5, 5, 2, 1], [7, 5, 1, 1]],
    eye: [[2, 4, 8, 4], [4, 5, 4, 2], [5, 6, 2, 1]],
    skull: [[4, 1, 4, 2], [3, 3, 6, 4], [4, 7, 1, 2], [7, 7, 1, 2], [5, 9, 2, 1]],
    arrow: [[2, 5, 6, 2], [6, 3, 2, 2], [8, 5, 2, 2], [6, 7, 2, 2]],
    bolt: [[6, 1, 3, 4], [4, 4, 4, 3], [3, 6, 4, 2], [5, 7, 3, 4]],
    heal: [[5, 2, 2, 8], [2, 5, 8, 2]],
    wave: [[1, 6, 2, 2], [3, 4, 2, 4], [5, 2, 2, 7], [7, 4, 2, 4], [9, 6, 2, 2]],
    blade: [[9, 1, 2, 2], [8, 2, 2, 2], [7, 3, 2, 2], [6, 4, 2, 2], [5, 5, 2, 2], [4, 6, 2, 2], [3, 7, 2, 2], [2, 8, 3, 2], [2, 10, 2, 1]],
    flame: [[5, 1, 2, 2], [4, 3, 4, 2], [3, 5, 6, 4], [4, 9, 4, 2], [5, 11, 2, 1]],
    target: [[4, 1, 4, 10], [1, 4, 10, 4], [5, 5, 2, 2]],
    dot: [[5, 5, 2, 2]]
  };

  const UI = SW.ui = {};

  UI.icon = function (name, cls) {
    const rects = ICONS[name] || ICONS.grid;
    return '<svg class="px-icon ' + (cls || '') + '" viewBox="0 0 12 12" aria-hidden="true" focusable="false">' +
      rects.map(function (r) {
        return '<rect x="' + r[0] + '" y="' + r[1] + '" width="' + r[2] + '" height="' + r[3] + '"/>';
      }).join('') + '</svg>';
  };

  UI.assetIcon = function (n, label, action, extra) {
    const src = 'assets/asset-' + String(n).padStart(3, '0') + '.webp';
    return '<button class="icon" type="button" aria-label="' + U.esc(label) + '" data-act="' + U.esc(action) + '" ' + (extra || '') + '><img src="' + src + '" alt=""></button>';
  };

  UI.metal = function (label, action, extra) {
    return '<button class="metal" type="button" data-act="' + U.esc(action) + '" ' + (extra || '') + '>' + label + '</button>';
  };

  UI.bar = function (current, max, kind, label, extraClass) {
    const pct = U.pct(current, max);
    const text = label == null ? (Math.round(current) + ' / ' + Math.round(max)) : label;
    return '<div class="gbar ' + (kind || '') + ' ' + (extraClass || '') + '" role="progressbar" aria-valuemin="0" aria-valuemax="' + Math.round(max) + '" aria-valuenow="' + Math.round(current) + '">' +
      '<i style="width:' + pct + '%"></i><span>' + U.esc(text) + '</span></div>';
  };

  UI.panel = function (title, body, cls) {
    return '<section class="gpanel ' + (cls || '') + '">' +
      (title ? '<h2 class="gpanel-title">' + title + '</h2>' : '') +
      '<div class="gpanel-body">' + body + '</div></section>';
  };

  UI.rarity = function (rarity) {
    return 'r-' + String(rarity || 'common').toLowerCase();
  };

  UI.rarityName = function (rarity) {
    return ({ common: 'Обычное', uncommon: 'Необычное', rare: 'Редкое', epic: 'Эпическое', legendary: 'Легендарное' })[rarity] || 'Обычное';
  };

  UI.portrait = function (player) {
    if (!player) return 'assets/game/portraits/portrait-human-1.webp';
    const appearance = player.appearance || {};
    return appearance.portrait || 'assets/game/portraits/portrait-human-1.webp';
  };

  UI.enemySprite = function (enemyId) {
    return 'assets/game/enemies/enemy-' + enemyId + '.webp';
  };

  UI.planetIcon = function (planetId) {
    return 'assets/game/planets/planet-' + planetId + '.webp';
  };

  UI.locationArt = function (location) {
    return location && location.art ? location.art : 'assets/game/locations/loc-forest.webp';
  };

  UI.itemIcon = function (item) {
    if (!item) return 'assets/game/icons/icon-artifact.webp';
    return 'assets/game/icons/icon-' + (item.icon || item.cat || 'artifact') + '.webp';
  };

  UI.chip = function (label, value, cls) {
    return '<span class="gchip ' + (cls || '') + '">' + label + (value == null ? '' : '<b>' + value + '</b>') + '</span>';
  };

  UI.lockNote = function (text) {
    return '<div class="lock-note">' + UI.icon('lock') + '<span>' + U.esc(text) + '</span></div>';
  };

  /* ---------- Modal dialog ---------- */

  let dialogPrevFocus = null;
  let dialogActions = [];
  let dialogOnClose = null;

  UI.dialog = function (options) {
    const dlg = document.getElementById('dialog');
    if (!dlg) return;
    dialogPrevFocus = document.activeElement;
    dialogActions = options.actions || [];
    dialogOnClose = options.onClose || null;
    const body = options.body || '';
    const actions = dialogActions.map(function (action, index) {
      return '<button class="metal ' + (action.cls || '') + '" type="button" data-dlg="' + index + '">' + action.label + '</button>';
    }).join('');
    dlg.classList.toggle('catalog-full', !!options.full);
    dlg.classList.toggle('game-dialog', true);
    dlg.innerHTML = '<div class="dialog-content game-dialog ' + (options.cls || '') + '">' +
      (options.art ? '<img class="gd-art" src="' + U.esc(options.art) + '" alt="">' : '') +
      (options.title ? '<h2>' + options.title + '</h2>' : '') +
      '<div class="gd-body">' + body + '</div>' +
      (actions ? '<div class="dialog-actions">' + actions + '</div>' : '') +
      '</div>';
    dlg.showModal();
    if (options.focus) {
      const target = document.getElementById(options.focus);
      if (target) { target.focus(); if (target.select) target.select(); }
    }
  };

  UI.dialog.close = function () {
    const dlg = document.getElementById('dialog');
    if (!dlg) return;
    if (dlg.open) dlg.close();
  };

  UI.dialog.isOpen = function () {
    const dlg = document.getElementById('dialog');
    return !!(dlg && dlg.open);
  };

  UI.dialog.error = function (text) {
    const el = document.getElementById('dlg-error');
    if (el) el.textContent = text;
  };

  UI.confirm = function (title, text, onYes, yesLabel, danger) {
    UI.dialog({
      title: title,
      body: '<p>' + text + '</p>',
      actions: [
        { label: yesLabel || 'Подтвердить', cls: danger ? 'danger' : '', onClick: function () { onYes(); } },
        { label: 'Отмена' }
      ]
    });
  };

  /* ---------- Toasts ---------- */

  UI.toast = function (message, kind, ms) {
    const host = document.getElementById('toasts');
    if (!host) return;
    const el = document.createElement('div');
    el.className = 'gtoast ' + (kind || '');
    el.innerHTML = (kind === 'success' ? UI.icon('check') : kind === 'danger' ? UI.icon('skull') : kind === 'reward' ? UI.icon('star') : UI.icon('dot')) + '<span>' + U.esc(message) + '</span>';
    host.appendChild(el);
    setTimeout(function () { el.classList.add('out'); }, ms || 2600);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, (ms || 2600) + 450);
  };

  /* ---------- Game shell (HUD + dock) ---------- */

  /* Навигация сгруппирована по игровым разделам. group — подпись группы,
     primary — пункт, который остаётся в доке на узких экранах; остальные
     уходят в меню «Ещё». Порядок пунктов и маршруты не менялись. */
  const NAV = [
    { id: 'home', icon: 'home', label: 'Главная', short: 'Дом', nav: 'home', group: 'Игра', primary: true },
    { id: 'galaxy', icon: 'galaxy', label: 'Галактика', short: 'Карта', nav: 'galaxy', group: 'Игра', primary: true },
    { id: 'planet', icon: 'planet', label: 'Планета', short: 'Планета', nav: 'planet', group: 'Игра' },
    { id: 'ship', icon: 'compass', label: 'Корабль', short: 'Корабль', nav: 'ship', group: 'Игра' },
    { id: 'workshop', icon: 'sword', label: 'Мастерская', short: 'Мастер', nav: 'catalog', group: 'Ремесло', primary: true },
    { id: 'craft', icon: 'hammer', label: 'Крафт', short: 'Крафт', nav: 'craft', group: 'Ремесло' },
    { id: 'orders', icon: 'scroll', label: 'Заказы', short: 'Заказы', nav: 'orders', group: 'Ремесло' },
    { id: 'upgrades', icon: 'gear', label: 'Улучшения', short: 'Апгрейд', nav: 'upgrades', group: 'Ремесло' },
    { id: 'inventory', icon: 'bag', label: 'Инвентарь', short: 'Сумка', nav: 'inventory', group: 'Персонаж', primary: true },
    { id: 'profile', icon: 'user', label: 'Персонаж', short: 'Герой', nav: 'profile', group: 'Персонаж' },
    { id: 'skills', icon: 'star', label: 'Навыки', short: 'Навыки', nav: 'skills', group: 'Персонаж', primary: true },
    { id: 'quests', icon: 'scroll', label: 'Задания', short: 'Задачи', nav: 'quests', group: 'Персонаж', primary: true },
    { id: 'crew', icon: 'talk', label: 'Экипаж', short: 'Экипаж', nav: 'crew', group: 'Персонаж' },
    { id: 'activities', icon: 'flame', label: 'Активности', short: 'Досуг', nav: 'activities', group: 'Прогресс' },
    { id: 'achievements', icon: 'trophy', label: 'Достижения', short: 'Награды', nav: 'achievements', group: 'Прогресс' },
    { id: 'collections', icon: 'grid', label: 'Коллекции', short: 'Архив', nav: 'collections', group: 'Прогресс' },
    { id: 'codex', icon: 'eye', label: 'Кодекс', short: 'Кодекс', nav: 'codex', group: 'Прогресс' },
    { id: 'guide', icon: 'map', label: 'Советы', short: 'Советы', nav: 'guide', group: 'Система' },
    { id: 'settings', icon: 'gear', label: 'Настройки', short: 'Опции', nav: 'settings', group: 'Система' }
  ];

  function isActive(item, path) {
    if (item.id === 'workshop') {
      return path === 'catalog' || path.indexOf('constructor') === 0 || path.indexOf('preview') === 0;
    }
    if (item.id === 'planet') {
      return path.indexOf('planet') === 0 || path === 'battle';
    }
    if (item.id === 'ship') {
      return path === 'ship';
    }
    if (item.id === 'orders') {
      return path === 'orders';
    }
    if (item.id === 'upgrades') {
      return path === 'upgrades';
    }
    if (item.id === 'codex') {
      return path === 'codex';
    }
    return path === item.nav || path.indexOf(item.nav + '/') === 0;
  }

  /* Причина блокировки пункта. Блокировка ровно та же, что и у экрана:
     без персонажа раздел показывает «locked-panel», хаб и настройки
     доступны всегда. Крафт не блокируется: базовый верстак работает,
     а продвинутые рецепты ограничивает баннер на экране. */
  function lockInfo(item, game) {
    if (game) return '';
    if (item.id === 'home' || item.id === 'settings' || item.id === 'codex') return '';
    return 'Сначала создайте персонажа';
  }

  function dockButton(item, nav, locked, hint, active) {
    const cls = 'dock-btn' + (active ? ' active' : '') + (locked ? ' locked' : '') + (item.primary ? ' primary' : '');
    /* Заблокированный пункт остаётся кликабельным: нажатие объясняет причину,
       поэтому aria-disabled не ставим — кнопка не «недоступная», а информативная. */
    const attrs = locked
      ? 'data-nav="' + nav + '" data-locked="' + U.esc(hint) + '" title="' + U.esc(hint) + '"' +
        ' aria-label="' + U.esc(item.label) + ' — ' + U.esc(hint) + '"'
      : 'data-nav="' + nav + '"' + (active ? ' aria-current="page"' : '');
    return '<button class="' + cls + '" type="button" ' + attrs + '>' +
      UI.icon(locked ? 'lock' : item.icon) +
      '<span class="dock-label"><span class="dl-full">' + item.label + '</span><span class="dl-short">' + (item.short || item.label) + '</span></span></button>';
  }

  UI.shell = {
    render: function () {
      const hud = document.getElementById('hud');
      const dock = document.getElementById('dock');
      if (!hud || !dock) return;
      const route = SW.router && SW.router.current;
      const show = !!(route && route.def && route.def.shell !== false);
      document.body.dataset.shell = show ? 'on' : 'off';
      hud.hidden = !show;
      dock.hidden = !show;
      if (!show) return;

      const game = SW.game && SW.game.state && SW.game.state.data;
      const path = route.path || 'home';

      if (game) {
        const p = SW.game.derived.player();
        const planet = SW.data.world.planet(game.galaxy.current);
        const day = game.calendar ? game.calendar.day : 1;
        
        hud.innerHTML =
          '<button class="hud-avatar" type="button" data-nav="profile" aria-label="Профиль: ' + U.esc(game.player.name) + '">' +
          '<img src="' + UI.portrait(game.player) + '" alt="">' +
          '<span class="hud-level">' + p.level + '</span></button>' +
          
          '<div class="hud-identity">' +
          '<div class="hud-name">' + U.esc(game.player.name) + '</div>' +
          '<div class="hud-location">' + UI.icon('planet') + U.esc(planet ? planet.name : 'В пути') + '</div>' +
          '</div>' +
          
          '<div class="hud-vitals">' +
          '<div class="hud-vital">' +
          '<span class="hud-vital-icon">' + UI.icon('heart') + '</span>' +
          UI.bar(p.hp, p.hpMax, 'hp') +
          '</div>' +
          '<div class="hud-vital">' +
          '<span class="hud-vital-icon">' + UI.icon('energy') + '</span>' +
          UI.bar(p.energy, p.energyMax, 'en') +
          '</div>' +
          '</div>' +
          
          '<div class="hud-progress">' +
          '<div class="hud-xp">' + UI.bar(p.xp, p.xpNext, 'xp', 'Опыт ' + p.xp + ' / ' + p.xpNext) + '</div>' +
          '<div class="hud-day">' + UI.icon('eye') + 'День ' + day + '</div>' +
          '</div>' +
          
          '<div class="hud-stats">' +
          '<span class="hud-stat" title="Кредиты">' + UI.icon('coin') + '<b>' + U.fmt(game.player.credits) + '</b></span>' +
          '</div>' +
          
          '<button class="hud-back" type="button" data-ui="back" aria-label="Назад">' + UI.icon('left') + '<span>Назад</span></button>';
      } else {
        hud.innerHTML = '<div class="hud-identity"><div class="hud-name">SABER WORKSHOP</div><div class="hud-location">Мастерская и галактика</div></div>' +
          '<div class="hud-stats"><button class="hud-cta" type="button" data-nav="create">Новый персонаж</button></div>';
      }

      const currentPlanet = game ? game.galaxy.current : null;
      const rows = NAV.map(function (item) {
        const hint = lockInfo(item, game);
        const nav = item.id === 'planet' && currentPlanet ? 'planet/' + currentPlanet : item.nav;
        return { item: item, nav: nav, hint: hint, active: isActive(item, path) };
      });
      /* Группы в порядке объявления разделов. */
      const groups = [];
      rows.forEach(function (row) {
        const found = groups.filter(function (g) { return g.name === row.item.group; })[0];
        if (found) found.rows.push(row);
        else groups.push({ name: row.item.group, rows: [row] });
      });
      const groupsHtml = groups.map(function (g) {
        return '<div class="dock-group" data-group="' + U.esc(g.name) + '">' +
          '<span class="dock-group-label" aria-hidden="true">' + U.esc(g.name) + '</span>' +
          '<div class="dock-group-row">' +
          g.rows.map(function (row) { return dockButton(row.item, row.nav, !!row.hint, row.hint, row.active); }).join('') +
          '</div></div>';
      }).join('');
      const extra = rows.filter(function (row) { return !row.item.primary; });
      dock.innerHTML = '<div class="dock-groups">' + groupsHtml + '</div>' +
        '<button class="dock-more" type="button" data-ui="dock-more" aria-expanded="false" aria-controls="dock-sheet">' +
        UI.icon('grid') + '<span>Ещё</span></button>' +
        '<div class="dock-sheet" id="dock-sheet" hidden>' +
        '<span class="dock-sheet-title">Все разделы</span>' +
        extra.map(function (row) { return dockButton(row.item, row.nav, !!row.hint, row.hint, row.active); }).join('') +
        '</div>';
      dock.classList.remove('more-open');
    }
  };

  /* Меню «Ещё» в доке (узкие экраны). */
  UI.dockSheet = function (force) {
    const dock = document.getElementById('dock');
    if (!dock) return;
    const open = typeof force === 'boolean' ? force : !dock.classList.contains('more-open');
    dock.classList.toggle('more-open', open);
    const btn = dock.querySelector('.dock-more');
    if (btn) btn.setAttribute('aria-expanded', String(open));
    const sheet = dock.querySelector('.dock-sheet');
    if (sheet) sheet.hidden = !open;
  };

  /* Куда ведёт «Назад»: из вложенного экрана — в его раздел, а не по
     истории браузера (история не совпадает с игровой иерархией). */
  function parentPath(path) {
    if (path.indexOf('constructor') === 0 || path.indexOf('preview') === 0) return 'catalog';
    if (path === 'upgrades' || path === 'orders') return 'catalog';
    if (path.indexOf('battle') === 0) {
      const id = SW.game && SW.game.state && SW.game.state.data ? SW.game.state.data.galaxy.current : null;
      return id ? 'planet/' + id : 'galaxy';
    }
    if (path.indexOf('dialogue') === 0 || path.indexOf('shop') === 0) return 'galaxy';
    if (path.indexOf('planet') === 0) return 'galaxy';
    if (path === 'create') return 'home';
    return 'home';
  }

  UI.back = function () {
    const path = (SW.router && SW.router.current && SW.router.current.path) || 'home';
    const target = parentPath(path);
    if (target === path) return;
    /* Выход из черновика конструктора требует подтверждения — тот же guard,
       что и у маршрутизации. */
    if (path.indexOf('constructor') === 0 && SW.workshop && typeof SW.workshop.guard === 'function') {
      if (SW.workshop.guard(target) === false) return;
    }
    SW.router.navigate(target);
  };

  /* ---------- Global delegated events ---------- */

  UI.init = function () {
    document.addEventListener('click', function (event) {
      const uiBtn = event.target.closest('[data-ui]');
      if (uiBtn) {
        const ui = uiBtn.dataset.ui;
        if (ui === 'back') { event.preventDefault(); UI.back(); return; }
        if (ui === 'dock-more') { event.preventDefault(); UI.dockSheet(); return; }
      }
      const nav = event.target.closest('[data-nav]');
      if (nav) {
        event.preventDefault();
        /* Заблокированный раздел: вместо тихого игнора показываем причину. */
        if (nav.dataset.locked) {
          UI.toast(nav.dataset.locked, 'danger', 3200);
          return;
        }
        UI.dockSheet(false);
        SW.router.navigate(nav.dataset.nav);
        return;
      }
      const dlgBtn = event.target.closest('[data-dlg]');
      if (dlgBtn) {
        event.preventDefault();
        const action = dialogActions[Number(dlgBtn.dataset.dlg)];
        if (!action) return;
        let close = true;
        if (typeof action.onClick === 'function') {
          const result = action.onClick();
          if (result === false) close = false;
        }
        if (close) UI.dialog.close();
        return;
      }
      const el = event.target.closest('[data-act]');
      if (!el) return;
      const def = SW.router.currentDef;
      if (!def || !def.actions) return;
      const fn = def.actions[el.dataset.act];
      if (typeof fn !== 'function') return;
      event.preventDefault();
      fn(el, event);
    });

    document.addEventListener('input', function (event) {
      const def = SW.router.currentDef;
      if (def && typeof def.onInput === 'function') def.onInput(event);
    });

    document.addEventListener('change', function (event) {
      const def = SW.router.currentDef;
      if (def && typeof def.onChange === 'function') def.onChange(event);
    });

    const dlg = document.getElementById('dialog');
    if (dlg) {
      dlg.addEventListener('close', function () {
        const cb = dialogOnClose;
        dialogOnClose = null;
        if (dialogPrevFocus && dialogPrevFocus.focus) {
          try { dialogPrevFocus.focus(); } catch (e) { /* ignore */ }
        }
        if (typeof cb === 'function') cb();
      });
    }

    /* Меню «Ещё» закрывается кликом вне дока и клавишей Escape. */
    document.addEventListener('click', function (event) {
      if (!event.target.closest('#dock')) UI.dockSheet(false);
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') UI.dockSheet(false);
    });

    document.addEventListener('pointerdown', function once() {
      if (SW.audio) SW.audio.init();
      document.removeEventListener('pointerdown', once);
    }, { once: true });

    document.addEventListener('click', function () {
      if (SW.audio) SW.audio.click();
    });
  };
})();
