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
    const src = 'assets/asset-' + String(n).padStart(3, '0') + '.png';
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
    if (!player) return 'assets/game/portraits/portrait-human-1.png';
    const appearance = player.appearance || {};
    return appearance.portrait || 'assets/game/portraits/portrait-human-1.png';
  };

  UI.enemySprite = function (enemyId) {
    return 'assets/game/enemies/enemy-' + enemyId + '.png';
  };

  UI.planetIcon = function (planetId) {
    return 'assets/game/planets/planet-' + planetId + '.png';
  };

  UI.locationArt = function (location) {
    return location && location.art ? location.art : 'assets/game/locations/loc-forest.png';
  };

  UI.itemIcon = function (item) {
    if (!item) return 'assets/game/icons/icon-artifact.png';
    return 'assets/game/icons/icon-' + (item.icon || item.cat || 'artifact') + '.png';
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

  const NAV = [
    { id: 'home', icon: 'home', label: 'Хаб', nav: 'home' },
    { id: 'galaxy', icon: 'galaxy', label: 'Галактика', nav: 'galaxy' },
    { id: 'planet', icon: 'planet', label: 'Планета', nav: 'planet' },
    { id: 'inventory', icon: 'bag', label: 'Инвентарь', nav: 'inventory' },
    { id: 'workshop', icon: 'sword', label: 'Мастерская', nav: 'catalog' },
    { id: 'craft', icon: 'hammer', label: 'Крафт', nav: 'craft' },
    { id: 'skills', icon: 'star', label: 'Навыки', nav: 'skills' },
    { id: 'quests', icon: 'scroll', label: 'Задания', nav: 'quests' },
    { id: 'achievements', icon: 'trophy', label: 'Достижения', nav: 'achievements' },
    { id: 'collections', icon: 'grid', label: 'Коллекции', nav: 'collections' },
    { id: 'settings', icon: 'gear', label: 'Настройки', nav: 'settings' }
  ];

  function isActive(item, path) {
    if (item.id === 'workshop') {
      return path === 'catalog' || path.indexOf('constructor') === 0 || path.indexOf('preview') === 0;
    }
    if (item.id === 'planet') {
      return path.indexOf('planet') === 0 || path === 'battle';
    }
    return path === item.nav || path.indexOf(item.nav + '/') === 0;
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
        hud.innerHTML =
          '<button class="hud-avatar" data-nav="profile" aria-label="Профиль">' +
          '<img src="' + UI.portrait(game.player) + '" alt="">' +
          '<span class="hud-level">' + p.level + '</span></button>' +
          '<div class="hud-id"><b>' + U.esc(game.player.name) + '</b><small>' + U.esc(planet ? planet.name : 'В пути') + '</small></div>' +
          '<div class="hud-bars">' +
          '<div class="hud-bar"><span class="hud-ico hp">' + UI.icon('heart') + '</span>' + UI.bar(p.hp, p.hpMax, 'hp') + '</div>' +
          '<div class="hud-bar"><span class="hud-ico en">' + UI.icon('energy') + '</span>' + UI.bar(p.energy, p.energyMax, 'en') + '</div>' +
          '</div>' +
          '<div class="hud-meta">' +
          '<span class="hud-credit">' + UI.icon('coin') + U.fmt(game.player.credits) + '</span>' +
          '<span class="hud-xp">' + UI.icon('star') + p.xp + '/' + p.xpNext + '</span>' +
          '</div>';
      } else {
        hud.innerHTML = '<div class="hud-id"><b>SABER WORKSHOP</b><small>Мастерская и галактика</small></div><div class="hud-meta"><button class="hud-cta" data-nav="create">Новый персонаж</button></div>';
      }

      const currentPlanet = game ? game.galaxy.current : null;
      dock.innerHTML = NAV.map(function (item) {
        let locked = false;
        let hint = '';
        if (item.id === 'planet' && !currentPlanet) { locked = true; hint = 'Сначала создайте персонажа'; }
        if (item.id === 'craft' && game && !game.flags.craftUnlocked) { locked = true; hint = 'Найдите мастера на Тайтоне'; }
        if ((item.id === 'skills' || item.id === 'quests' || item.id === 'inventory') && !game) { locked = true; hint = 'Сначала создайте персонажа'; }
        const nav = item.id === 'planet' && currentPlanet ? 'planet/' + currentPlanet : item.nav;
        return '<button class="dock-btn ' + (isActive(item, path) ? 'active' : '') + ' ' + (locked ? 'locked' : '') + '" ' +
          (locked ? 'aria-disabled="true" title="' + U.esc(hint) + '"' : 'data-nav="' + nav + '"') + '>' +
          UI.icon(locked ? 'lock' : item.icon) + '<span>' + item.label + '</span></button>';
      }).join('');
    }
  };

  /* ---------- Global delegated events ---------- */

  UI.init = function () {
    document.addEventListener('click', function (event) {
      const nav = event.target.closest('[data-nav]');
      if (nav) {
        event.preventDefault();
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

    document.addEventListener('pointerdown', function once() {
      if (SW.audio) SW.audio.init();
      document.removeEventListener('pointerdown', once);
    }, { once: true });

    document.addEventListener('click', function () {
      if (SW.audio) SW.audio.click();
    });
  };
})();
