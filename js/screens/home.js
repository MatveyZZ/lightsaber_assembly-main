'use strict';
/* Main hub, new game and character creation. */
(function () {
  const SW = window.SW;
  const U = SW.util;
  const UI = SW.ui;
  const S = SW.screens;

  /* ---------- Home ---------- */

  SW.router.add('home', {
    name: 'home', title: 'Главная', className: 'app game-app fixed-scene hub-app', shell: true,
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
      const day = d.calendar ? d.calendar.day : 1;
      const sword = SW.workshop.save.find(d.inventory.equipped.swordId);
      const swordStats = sword ? SW.game.derived.sword(sword) : null;
      const orders = SW.game.orders.summary();
      const upgradeProg = SW.game.upgrades.masterProgress();
      const race = SW.data.world.races.filter(function (r) { return r.id === d.player.race; })[0];

      /* Активное задание: сюжет важнее побочного (§2.2 — «активное сюжетное задание»). */
      const mainQuest = active.filter(function (row) { return row.quest.type === 'main'; })[0] || active[0] || null;
      let questHtml = '';
      if (mainQuest) {
        const stage = mainQuest.quest.stages[mainQuest.active.stage];
        let firstOpen = -1;
        if (stage) {
          for (let i = 0; i < stage.objectives.length; i++) {
            if ((mainQuest.active.objectives[i] || 0) < stage.objectives[i].count) { firstOpen = i; break; }
          }
        }
        const objText = firstOpen >= 0 ? SW.game.quests.objectiveText(mainQuest.quest, mainQuest.active, firstOpen) : '';
        questHtml = '<div class="hub-hero-quest">' +
          '<span class="eyebrow">Активное задание</span>' +
          '<b class="hub-quest-name">' + U.esc(mainQuest.quest.name) + '</b>' +
          '<span class="hub-quest-stage">Этап ' + (mainQuest.active.stage + 1) + '/' + mainQuest.quest.stages.length + '</span>' +
          (objText ? '<span class="hub-quest-objective">' + U.esc(objText) + '</span>' : '') +
          '</div>';
      } else {
        questHtml = '<div class="hub-hero-quest"><span class="eyebrow">Задания</span>' +
          '<span>Активных заданий нет. В журнале есть доступные контракты — возьмите первый.</span>' +
          '<button class="metal small" data-nav="quests">Открыть журнал</button></div>';
      }

      /* Важные уведомления — не больше трёх, только действующие (§2.2). */
      const noticeList = [];
      if (p.skillPoints > 0) noticeList.push({ icon: 'star', text: 'Очки навыков: ' + p.skillPoints, nav: 'skills' });
      if (p.statPoints > 0) noticeList.push({ icon: 'user', text: 'Очки характеристик: ' + p.statPoints, nav: 'profile' });
      const soonOrders = orders.activeOrders.filter(function (o) {
        return o.dueDay != null && o.dueDay >= day && o.dueDay - day <= 1;
      });
      if (soonOrders.length) noticeList.push({ icon: 'scroll', text: 'Срок заказа истекает: ' + soonOrders.length, nav: 'orders' });
      const unreadTips = SW.game.guide.unseenCount();
      if (unreadTips) noticeList.push({ icon: 'map', text: 'Новые советы: ' + unreadTips, nav: 'guide' });
      const unlockedComps = SW.data.story.companions.filter(function (c) { return SW.game.story.companionUnlocked(c.id); });
      if (unlockedComps.length && !SW.game.story.activeCompanion()) {
        noticeList.push({ icon: 'talk', text: 'Спутник доступен — выберите в экипаже', nav: 'crew' });
      }

      return '<div class="screen hub-screen">' +
        '<div class="screen-body">' +

        /* --- Сцена: планета, персонаж, задание --- */
        '<section class="hub-hero" style="--hub-art:url(\'' + U.esc(U.url(planet ? planet.art : 'assets/game/locations/loc-forest.webp')) + '\')">' +
        '<div class="hub-hero-content">' +
        '<div class="hub-hero-main">' +
        '<span class="eyebrow">' + U.esc(planet ? planet.system : 'Галактика') + '</span>' +
        '<h1 class="hub-hero-title">' + U.esc(d.player.name) + '</h1>' +
        '<p class="hub-hero-location">' + UI.icon('planet') + (planet ? planet.name : 'В пути') +
        ' · День ' + day + (race ? ' · ' + U.esc(race.name) : '') + '</p>' +
        '<div class="hub-hero-stats">' +
        '<span class="hub-stat hub-stat-hp">' + UI.icon('heart') + UI.bar(p.hp, p.hpMax, 'hp') + '<b>' + p.hp + '/' + p.hpMax + '</b></span>' +
        '<span class="hub-stat hub-stat-en">' + UI.icon('energy') + UI.bar(p.energy, p.energyMax, 'en') + '<b>' + p.energy + '/' + p.energyMax + '</b></span>' +
        '<span class="hub-stat">' + UI.icon('coin') + '<b>' + U.fmt(p.credits) + '</b></span>' +
        '<span class="hub-stat">' + UI.icon('star') + 'Ур. ' + p.level + '</span>' +
        '</div>' +
        questHtml +
        '</div>' +
        '<div class="hub-hero-side">' +
        '<div class="hub-portrait"><img src="' + U.esc(UI.portrait(d)) + '" alt="Персонаж"><span class="hub-portrait-level">Ур. ' + p.level + '</span></div>' +
        (sword ? '<div class="hub-sword">' + SW.workshop.model.render(sword, { mini: true }) + '</div>' : '') +
        '</div>' +
        '</div>' +
        '</section>' +

        /* --- Быстрые действия --- */
        '<section class="hub-quick" aria-label="Быстрые действия">' +
        (mainQuest
          ? '<button class="hub-quick-btn primary" data-nav="planet/' + d.galaxy.current + '">' + UI.icon('compass') + 'Продолжить</button>'
          : '<button class="hub-quick-btn primary" data-nav="planet/' + d.galaxy.current + '">' + UI.icon('compass') + 'На планету</button>') +
        '<button class="hub-quick-btn" data-nav="galaxy">' + UI.icon('galaxy') + 'Галактика</button>' +
        '<button class="hub-quick-btn" data-nav="catalog">' + UI.icon('sword') + 'Мастерская</button>' +
        '<button class="hub-quick-btn" data-nav="profile">' + UI.icon('user') + 'Персонаж</button>' +
        '</section>' +

        /* --- Текущий меч и мастерская --- */
        '<div class="hub-lower">' +
        '<section class="hub-panel">' +
        '<h3 class="hub-panel-title">' + UI.icon('sword') + 'Текущий меч</h3>' +
        (sword
          ? '<div class="hub-sword-row">' +
            '<div class="hub-sword-model">' + SW.workshop.model.render(sword, { mini: true }) + '</div>' +
            '<div class="hub-sword-info">' +
            '<b class="hub-sword-name">' + U.esc(sword.name) + '</b>' +
            '<span class="hub-sword-quality">' + U.esc(swordStats ? swordStats.qualityName : '') + '</span>' +
            (swordStats
              ? '<div class="hub-sword-stats">' +
                '<span>' + UI.icon('sword') + 'Урон <b>' + swordStats.damage + '</b></span>' +
                '<span>' + UI.icon('zap') + 'Скорость <b>' + swordStats.speed + '</b></span>' +
                '<span>' + UI.icon('shield') + 'Стабильн. <b>' + swordStats.stability + '</b></span>' +
                '</div>'
              : '') +
            '<button class="metal" data-nav="catalog">Открыть каталог</button>' +
            '</div></div>'
          : '<p class="muted">Мечей ещё нет. Соберите первый клинок в конструкторе.</p>' +
            '<button class="metal primary" data-nav="constructor/1">Открыть конструктор</button>') +
        '</section>' +

        '<section class="hub-panel">' +
        '<h3 class="hub-panel-title">' + UI.icon('hammer') + 'Мастерская</h3>' +
        '<div class="hub-ws-rows">' +
        '<div class="hub-ws-row"><span>Заказы</span><b>' + orders.active + '/' + orders.limit + '</b>' +
        '<button class="metal small" data-nav="orders">К заказам</button></div>' +
        '<div class="hub-ws-row"><span>Инвентарь</span><b>' + d.inventory.items.length + '/32</b>' +
        '<button class="metal small" data-nav="inventory">Открыть</button></div>' +
        '<div class="hub-ws-row"><span>Развитие базы</span><b>' + upgradeProg.level + '/' + upgradeProg.max + '</b>' +
        '<button class="metal small" data-nav="upgrades">Улучшения</button></div>' +
        '</div>' +
        '</section>' +
        '</div>' +

        /* --- Важные уведомления --- */
        (noticeList.length
          ? '<section class="hub-notices" aria-label="Уведомления">' +
            noticeList.slice(0, 3).map(function (n) {
              return '<div class="hub-notice">' + UI.icon(n.icon) + '<span>' + U.esc(n.text) + '</span>' +
                '<button class="metal small" data-nav="' + n.nav + '">Открыть</button></div>';
            }).join('') +
            '</section>'
          : '') +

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
