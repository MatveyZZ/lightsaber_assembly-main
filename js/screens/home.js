'use strict';
/* Main hub, new game and character creation. */
(function () {
  const SW = window.SW;
  const U = SW.util;
  const UI = SW.ui;
  const S = SW.screens;

  /* ---------- Home ---------- */

  SW.router.add('home', {
    name: 'home', title: 'Хаб', className: 'app game-app fixed-scene hub-app', shell: true,
    view: function () {
      const d = SW.game.data;
      if (!d) {
        return '<section class="hero">' +
          '<div class="hero-art" role="presentation"></div>' +
          '<div class="hero-copy"><span class="eyebrow">Pixel Art RPG · Галактика ждёт</span>' +
          '<h1>SABER<br>WORKSHOP</h1>' +
          '<p>Создайте мастера световых мечей, исследуйте планеты, сражайтесь и соберите коллекцию уникальных клинков.</p>' +
          '<div class="hero-actions">' +
          '<button class="metal primary" data-nav="create">Новый персонаж</button>' +
          '<button class="metal" data-nav="catalog">Открыть мастерскую</button>' +
          '</div>' +
          '<div class="hero-note">' + UI.icon('lock') + 'Прогресс хранится в браузере. Старые мечи совместимы.</div></div>' +
          '</section>';
      }

      const p = SW.game.derived.player();
      const planet = SW.data.world.planet(d.galaxy.current);
      const active = SW.game.quests.activeList();
      const current = active[0];
      const planetLocations = SW.data.world.planetLocations(d.galaxy.current);
      const sword = SW.workshop.save.find(d.inventory.equipped.swordId);

      const cards = [
        { nav: 'planet/' + d.galaxy.current, icon: 'planet', title: 'Продолжить', text: planet ? planet.name + ' · ' + planet.type : 'В пути', cls: 'wide' },
        { nav: 'profile', icon: 'user', title: 'Персонаж', text: 'Ур. ' + p.level + ' · ' + U.esc(d.player.name) },
        { nav: 'galaxy', icon: 'galaxy', title: 'Галактика', text: d.galaxy.unlocked.length + ' маршрутов открыто' },
        { nav: 'ship', icon: 'compass', title: 'Корабль', text: 'Системы: ' + SW.game.ship.summary().map(function (r) { return r.level; }).join('/') },
        { nav: 'crew', icon: 'talk', title: 'Экипаж', text: d.story.companion ? 'Спутник: ' + ((SW.data.story.companion(d.story.companion) || {}).name || '') : 'Без спутника' },
        { nav: 'inventory', icon: 'bag', title: 'Инвентарь', text: SW.game.inventory.used() + '/' + SW.game.inventory.capacity() + ' занято' },
        { nav: 'catalog', icon: 'sword', title: 'Мастерская', text: SW.workshop.save.list().length + ' мечей в каталоге' },
        { nav: 'craft', icon: 'hammer', title: 'Крафт', text: SW.game.crafting.known().length + ' рецептов изучено' },
        { nav: 'skills', icon: 'star', title: 'Навыки', text: p.skillPoints + ' очков доступно' },
        { nav: 'quests', icon: 'scroll', title: 'Задания', text: active.length + ' активных' },
        { nav: 'codex', icon: 'eye', title: 'Кодекс', text: Object.keys(d.codex.records).length + ' записей' },
        { nav: 'activities', icon: 'grid', title: 'Активности', text: 'Мини-игры · выживание · испытания' },
        { nav: 'guide', icon: 'flame', title: 'Советы', text: 'Новых: ' + SW.game.guide.unseenCount() },
        { nav: 'achievements', icon: 'trophy', title: 'Достижения', text: Object.keys(d.achievements.unlocked).length + ' открыто' },
        { nav: 'collections', icon: 'grid', title: 'Коллекции', text: 'Мечи, детали, враги' }
      ];

      return '<div class="screen hub-screen">' +
        '<div class="screen-body">' +
        '<section class="hub-banner" style="--hub-art:url(' + U.esc(U.url(planet ? planet.art : 'assets/asset-097.png')) + ')">' +
        '<div class="hub-banner-info"><span class="eyebrow">' + U.esc(planet ? planet.system : 'Галактика') + '</span>' +
        '<h1>' + U.esc(d.player.name) + '</h1>' +
        '<p>' + (current ? 'Задание: «' + U.esc(current.quest.name) + '»' : 'Все задания выполнены. Исследуйте галактику.') + '</p>' +
        '<div class="hub-actions">' +
        '<button class="metal primary" data-nav="planet/' + U.esc(d.galaxy.current) + '">' + UI.icon('play') + 'Продолжить</button>' +
        '<button class="metal" data-nav="galaxy">' + UI.icon('galaxy') + 'Карта</button>' +
        '</div></div>' +
        '<div class="hub-banner-side">' +
        '<div class="hub-portrait"><img src="' + UI.portrait(d.player) + '" alt=""><span>Ур. ' + p.level + '</span></div>' +
        '<div class="hub-sword">' + (sword ? SW.workshop.model.render(sword, { mini: true }) : '<span class="muted">Меч не экипирован</span>') + '</div>' +
        '<div class="hub-side-stats"><span>' + UI.icon('heart') + p.hp + '/' + p.hpMax + '</span><span>' + UI.icon('energy') + p.energy + '/' + p.energyMax + '</span><span>' + UI.icon('coin') + U.fmt(d.player.credits) + '</span></div>' +
        '</div></section>' +
        '<section class="hub-grid">' + cards.map(function (card) {
          return '<button class="hub-card ' + (card.cls || '') + '" data-nav="' + card.nav + '">' + UI.icon(card.icon) +
            '<span><b>' + card.title + '</b><small>' + card.text + '</small></span></button>';
        }).join('') + '</section>' +
        '<section class="hub-lower">' +
        '<div class="hub-panel"><h3>Локации ' + U.esc(planet ? planet.name : '') + '</h3><div class="loc-mini">' +
        planetLocations.map(function (loc) {
          return '<button class="loc-mini-card" data-nav="planet/' + d.galaxy.current + '"><img src="' + U.esc(loc.art) + '" alt=""><span>' + U.esc(loc.name) + '</span></button>';
        }).join('') + '</div></div>' +
        '<div class="hub-panel"><h3>Последние достижения</h3><div class="ach-mini">' +
        (Object.keys(d.achievements.unlocked).length ? Object.keys(d.achievements.unlocked).slice(-3).reverse().map(function (id) {
          const a = SW.data.progress.achievement(id);
          return a ? '<span class="ach-pill">' + UI.icon('trophy') + U.esc(a.name) + '</span>' : '';
        }).join('') : '<span class="muted">Пока ничего. Первый клинок — хороший старт.</span>') +
        '</div></div></section>' +
        '</div></div>';
    }
  });

  /* ---------- Create character ---------- */

  let createDraft = { name: 'Странник', race: 'human', spec: 'guardian', portrait: '', color: 190 };

  SW.router.add('create', {
    name: 'create', title: 'Новый персонаж', className: 'app game-app fixed-scene create-app', shell: true,
    view: function () {
      const races = SW.data.world.races;
      const specs = SW.data.world.specs;
      const race = races.filter(function (r) { return r.id === createDraft.race; })[0] || races[0];
      if (!createDraft.portrait) createDraft.portrait = race.portraits[0];

      return '<div class="screen create-screen"><div class="screen-body">' +
        '<header class="screen-head"><span class="eyebrow">Создание персонажа</span><h1>Кто возьмёт клинок?</h1>' +
        '<p>Выберите происхождение, специализацию и внешний вид. Всё можно изменить до начала приключения.</p></header>' +
        '<div class="create-layout">' +
        '<section class="create-preview"><div class="portrait-frame" style="--tint:hsl(' + createDraft.color + ' 80% 60%)">' +
        '<img src="' + U.esc(createDraft.portrait) + '" alt="Портрет">' +
        '<span class="portrait-glow"></span></div>' +
        '<div class="create-name"><label for="hero-name">Имя</label><input id="hero-name" data-create="name" maxlength="20" value="' + U.esc(createDraft.name) + '"></div>' +
        '<div class="create-summary"><b>' + U.esc(race.name) + ' · ' + U.esc((specs.filter(function (s) { return s.id === createDraft.spec; })[0] || specs[0]).name) + '</b>' +
        '<small>' + U.esc(race.desc) + '</small></div>' +
        '<div class="color-line"><label>Оттенок ауры</label><input type="range" min="0" max="360" value="' + createDraft.color + '" data-create="color"><output style="--swatch:hsl(' + createDraft.color + ' 100% 65%)"></output></div>' +
        '</section>' +
        '<section class="create-options">' +
        '<h3>Раса</h3><div class="race-grid">' + races.map(function (r) {
          return '<button class="race-card ' + (r.id === createDraft.race ? 'selected' : '') + '" data-create="race" data-act="race" data-id="' + r.id + '" aria-pressed="' + (r.id === createDraft.race) + '">' +
            '<img src="' + r.portraits[0] + '" alt=""><span><b>' + U.esc(r.name) + '</b><small>' + U.esc(r.desc) + '</small>' +
            '<em>' + Object.keys(r.stats).map(function (k) { return '+' + r.stats[k] + ' ' + S.statLabel(k); }).join(' · ') + '</em></span></button>';
        }).join('') + '</div>' +
        '<h3>Специализация</h3><div class="spec-grid">' + specs.map(function (sp) {
          return '<button class="spec-card ' + (sp.id === createDraft.spec ? 'selected' : '') + '" data-create="spec" data-act="spec" data-id="' + sp.id + '" aria-pressed="' + (sp.id === createDraft.spec) + '">' +
            '<b>' + U.esc(sp.name) + '</b><small>' + U.esc(sp.desc) + '</small><em>' +
            Object.keys(sp.stats).map(function (k) { return '+' + sp.stats[k] + ' ' + S.statLabel(k); }).join(' · ') + '</em></button>';
        }).join('') + '</div>' +
        '<h3>Портрет</h3><div class="portrait-options">' + race.portraits.map(function (src) {
          return '<button class="portrait-opt ' + (src === createDraft.portrait ? 'selected' : '') + '" data-create="portrait" data-act="portrait" data-id="' + src + '" aria-pressed="' + (src === createDraft.portrait) + '"><img src="' + src + '" alt=""></button>';
        }).join('') + '</div>' +
        '<div class="create-start"><button class="metal primary" data-act="start">Начать приключение</button>' +
        '<button class="metal" data-nav="home">Назад</button></div>' +
        '</section></div></div></div>';
    },
    onInput: function (event) {
      const el = event.target.closest('[data-create]');
      if (!el) return;
      const field = el.dataset.create;
      if (field === 'name') createDraft.name = el.value;
      if (field === 'color') {
        createDraft.color = Number(el.value);
        const output = el.parentElement.querySelector('output');
        if (output) output.style.setProperty('--swatch', 'hsl(' + createDraft.color + ' 100% 65%)');
        const frame = document.querySelector('.portrait-frame');
        if (frame) frame.style.setProperty('--tint', 'hsl(' + createDraft.color + ' 80% 60%)');
      }
    },
    actions: {
      start: function () {
        const name = createDraft.name.trim();
        if (name.length < 2) { SW.ui.toast('Введите имя персонажа.', 'danger'); return; }
        if (SW.game.data) {
          SW.ui.confirm('Начать заново?', 'Текущий персонаж будет заменён. Экспортируйте сохранение, если хотите его сохранить.', function () {
            SW.game.create(createDraft);
            SW.router.navigate('home', { force: true });
            SW.ui.toast('Добро пожаловать в галактику, ' + createDraft.name + '!', 'reward', 3600);
          }, 'Начать заново', true);
          return;
        }
        SW.game.create(createDraft);
        SW.router.navigate('home', { force: true });
        SW.ui.toast('Добро пожаловать в галактику, ' + createDraft.name + '!', 'reward', 3600);
      },
      race: function (el) {
        createDraft.race = el.dataset.id;
        const race = SW.data.world.races.filter(function (r) { return r.id === createDraft.race; })[0];
        if (race && race.portraits.indexOf(createDraft.portrait) < 0) createDraft.portrait = race.portraits[0];
        SW.router.rerender();
      },
      spec: function (el) {
        createDraft.spec = el.dataset.id;
        SW.router.rerender();
      },
      portrait: function (el) {
        createDraft.portrait = el.dataset.id;
        SW.router.rerender();
      }
    }
  });
})();
