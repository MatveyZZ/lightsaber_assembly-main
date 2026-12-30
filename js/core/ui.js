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

  /* Портрет персонажа. Старые сохранения могут содержать путь с .png —
     после перехода на WebP такой файл исчезает, поэтому путь нормализуется. */
  UI.portrait = function (player) {
    const fallback = 'assets/game/portraits/portrait-human-1.webp';
    if (!player) return fallback;
    const appearance = player.appearance || {};
    let src = appearance.portrait || fallback;
    if (/\.png$/i.test(src)) src = src.replace(/\.png$/i, '.webp');
    return src;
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

  /* Навигация из пяти категорий (§2.1 переработки). Каждая категория —
     кнопка дока; нажатие открывает панель её разделов поверх дока.
     Все существующие маршруты сохранены и доступны из панелей категорий. */
  const CATS = [
    {
      id: 'world', label: 'Мир', icon: 'galaxy',
      match: ['home', 'galaxy', 'planet', 'ship', 'dungeon', 'battle', 'dialogue', 'shop', 'activities'],
      items: [
        { nav: 'home', icon: 'home', label: 'Главная', desc: 'Хаб и продолжение игры' },
        { nav: 'galaxy', icon: 'galaxy', label: 'Карта галактики', desc: 'Планеты и перелёты' },
        { nav: 'planet', icon: 'planet', label: 'Планета', desc: 'Локации, NPC, исследование', dynamic: true },
        { nav: 'ship', icon: 'compass', label: 'Корабль', desc: 'Системы и путешествия' },
        { nav: 'activities', icon: 'flame', label: 'Активности', desc: 'Мини-игры, испытания, выживание' }
      ]
    },
    {
      id: 'workshop', label: 'Мастерская', icon: 'sword',
      match: ['catalog', 'constructor', 'preview', 'inventory', 'orders', 'craft', 'upgrades'],
      items: [
        { nav: 'catalog', icon: 'sword', label: 'Каталог мечей', desc: 'Ваши клинки' },
        { nav: 'constructor/1', icon: 'hammer', label: 'Конструктор', desc: 'Сборка нового меча' },
        { nav: 'inventory', icon: 'bag', label: 'Инвентарь', desc: 'Предметы, экипировка, разборка' },
        { nav: 'orders', icon: 'scroll', label: 'Заказы', desc: 'Контракты и снабжение' },
        { nav: 'craft', icon: 'flask', label: 'Крафт', desc: 'Рецепты и создание предметов' },
        { nav: 'upgrades', icon: 'gear', label: 'Улучшения', desc: 'Развитие мастерской' }
      ]
    },
    {
      id: 'character', label: 'Персонаж', icon: 'user',
      match: ['profile', 'skills', 'crew'],
      items: [
        { nav: 'profile', icon: 'user', label: 'Профиль', desc: 'Характеристики, экипировка, репутация' },
        { nav: 'skills', icon: 'star', label: 'Навыки', desc: 'Ветки развития' },
        { nav: 'crew', icon: 'talk', label: 'Спутники', desc: 'Экипаж и сторона Силы' }
      ]
    },
    {
      id: 'journal', label: 'Журнал', icon: 'scroll',
      match: ['quests', 'codex', 'collections', 'achievements', 'guide'],
      items: [
        { nav: 'quests', icon: 'scroll', label: 'Задания', desc: 'Сюжет и побочные цели' },
        { nav: 'codex', icon: 'eye', label: 'Кодекс', desc: 'Бестиарий и записи мира' },
        { nav: 'collections', icon: 'grid', label: 'Коллекции', desc: 'Мечи, детали, находки' },
        { nav: 'achievements', icon: 'trophy', label: 'Достижения', desc: 'Награды за прогресс' },
        { nav: 'guide', icon: 'map', label: 'Советы', desc: 'Обучение и подсказки' }
      ]
    },
    {
      id: 'system', label: 'Система', icon: 'gear',
      match: ['settings', 'create'],
      items: [
        { nav: 'settings', icon: 'gear', label: 'Настройки', desc: 'Звук, интерфейс, сохранения' },
        { nav: 'create', icon: 'user', label: 'Новый персонаж', desc: 'Создать или заменить героя' }
      ]
    }
  ];

  /* Активная категория определяется маршрутом: первая, чей префикс совпал. */
  function activeCatId(path) {
    for (let i = 0; i < CATS.length; i++) {
      const cat = CATS[i];
      for (let j = 0; j < cat.match.length; j++) {
        const prefix = cat.match[j];
        if (path === prefix || path.indexOf(prefix + '/') === 0) return cat.id;
      }
    }
    return '';
  }

  /* Причина блокировки пункта: без персонажа доступен только хаб,
     создание героя и настройки — экраны сами показывают locked-panel. */
  function lockInfo(item, game) {
    if (game) return '';
    if (item.nav === 'home' || item.nav === 'settings' || item.nav === 'create') return '';
    return 'Сначала создайте персонажа';
  }

  function itemNav(item, game) {
    if (item.dynamic && game) return 'planet/' + game.galaxy.current;
    return item.nav;
  }

  function catButton(cat, active, open) {
    return '<button class="dock-btn dock-cat' + (active ? ' active' : '') + (open ? ' open' : '') + '" type="button" ' +
      'data-cat="' + cat.id + '" aria-expanded="' + !!open + '" aria-label="Категория: ' + U.esc(cat.label) + '">' +
      UI.icon(cat.icon) +
      '<span class="dock-label">' + U.esc(cat.label) + '</span></button>';
  }

  function sheetItem(item, nav, locked, hint, active) {
    const attrs = locked
      ? 'data-nav="' + nav + '" data-locked="' + U.esc(hint) + '" title="' + U.esc(hint) + '"'
      : 'data-nav="' + nav + '"' + (active ? ' aria-current="page"' : '');
    return '<button class="dock-item' + (locked ? ' locked' : '') + (active ? ' active' : '') + '" type="button" ' + attrs + '>' +
      UI.icon(locked ? 'lock' : item.icon) +
      '<span class="dock-item-text"><b>' + U.esc(item.label) + '</b><small>' + U.esc(item.desc || '') + '</small></span></button>';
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

      const currentCat = activeCatId(path);
      const openCat = dock.dataset.openCat || '';
      const catButtons = CATS.map(function (cat) {
        return catButton(cat, cat.id === currentCat, cat.id === openCat);
      }).join('');

      /* Панель открытой категории: разделы с описаниями. */
      let sheetHtml = '';
      if (openCat) {
        const cat = CATS.filter(function (c) { return c.id === openCat; })[0];
        if (cat) {
          const items = cat.items.map(function (item) {
            const hint = lockInfo(item, game);
            const nav = itemNav(item, game);
            /* Пункт активен, когда маршрут совпал или находится в его разделе
               (constructor/2 активен у «Конструктора», planet/x у «Планеты»). */
            const active = !hint && (path === nav || path.split('/')[0] === nav.split('/')[0]);
            return sheetItem(item, nav, !!hint, hint, active);
          }).join('');
          sheetHtml = '<div class="dock-sheet" id="dock-sheet" role="menu" aria-label="Разделы: ' + U.esc(cat.label) + '">' +
            '<span class="dock-sheet-title">' + UI.icon(cat.icon) + U.esc(cat.label) + '</span>' + items + '</div>';
        }
      }

      dock.innerHTML = '<div class="dock-cats">' + catButtons + '</div>' + sheetHtml;
      if (!openCat) dock.classList.remove('cat-open');
      else dock.classList.add('cat-open');
    }
  };

  /* Панель категории в доке. force === true — открыть, false — закрыть,
     без аргумента — открыть переданную категорию или закрыть ту же. */
  UI.dockSheet = function (catId, force) {
    const dock = document.getElementById('dock');
    if (!dock) return;
    /* Совместимость со старым вызовом UI.dockSheet(false): закрыть панель. */
    if (typeof catId === 'boolean') {
      dock.dataset.openCat = '';
      dock.classList.remove('cat-open');
      const sheet = dock.querySelector('.dock-sheet');
      if (sheet) sheet.hidden = true;
      dock.querySelectorAll('.dock-cat').forEach(function (b) {
        b.classList.remove('open');
        b.setAttribute('aria-expanded', 'false');
      });
      return;
    }
    const same = dock.dataset.openCat === catId;
    const open = force === true ? true : (force === false ? false : !same);
    dock.dataset.openCat = open ? catId : '';
    dock.classList.toggle('cat-open', open);
    dock.querySelectorAll('.dock-cat').forEach(function (b) {
      const isOpen = open && b.dataset.cat === catId;
      b.classList.toggle('open', isOpen);
      b.setAttribute('aria-expanded', String(isOpen));
    });
    /* Перерисовываем оболочку: панель строится из данных категории. */
    if (SW.ui && SW.ui.shell && SW.router && SW.router.currentDef) {
      const def = SW.router.currentDef;
      if (def.shell !== false) SW.ui.shell.render();
    }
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
    /* Резерв для битых изображений: если картинка не загрузилась (старый путь
       из сохранения, переименованный файл), портреты заменяются рабочим
       дефолтом. Срабатывает один раз на элемент, остальные изображения не
       трогаем — их отсутствие видно в аудите ассетов. */
    document.addEventListener('error', function (event) {
      const img = event.target;
      if (!img || img.tagName !== 'IMG' || img.dataset.fbDone) return;
      img.dataset.fbDone = '1';
      const src = img.getAttribute('src') || '';
      if (src.indexOf('portraits/') > -1) {
        img.src = 'assets/game/portraits/portrait-human-1.webp';
      }
    }, true);

    document.addEventListener('click', function (event) {
      const uiBtn = event.target.closest('[data-ui]');
      if (uiBtn) {
        const ui = uiBtn.dataset.ui;
        if (ui === 'back') { event.preventDefault(); UI.back(); return; }
      }
      /* Кнопка категории дока: открыть/закрыть панель разделов. */
      const catBtn = event.target.closest('.dock-cat');
      if (catBtn) {
        event.preventDefault();
        UI.dockSheet(catBtn.dataset.cat);
        return;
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
