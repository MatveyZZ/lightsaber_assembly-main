'use strict';
/* Этап 7: экран активностей — мини-игры (взлом, ремонт, сборка, реакция),
   испытания, режим выживания и развитие базы мастерской.
   Мини-игры необязательны для кампании; награды с дневным лимитом. */
(function () {
  const SW = window.SW;
  const U = SW.util;
  const UI = SW.ui;
  const S = SW.screens;

  let tab = 'games';
  const TAB_IDS = ['games', 'challenges', 'survival', 'base'];
  let mg = null;        /* активная сессия мини-игры */
  let mgTimeout = null; /* таймер показа последовательности */
  let mgRaf = null;     /* кадровый цикл ремонта */
  let mgLastTs = 0;

  const HACK_COLORS = [
    { id: 0, name: 'циан', css: '#5fe8ff' }, { id: 1, name: 'оранж', css: '#ff9b4a' },
    { id: 2, name: 'красн', css: '#ff5b6e' }, { id: 3, name: 'зелён', css: '#7dff9b' },
    { id: 4, name: 'жёлт', css: '#ffe08a' }, { id: 5, name: 'фиол', css: '#b48cff' }
  ];

  function clearMgTimers() {
    if (mgTimeout) { clearTimeout(mgTimeout); mgTimeout = null; }
    if (mgRaf) { cancelAnimationFrame(mgRaf); mgRaf = null; }
  }

  /* ---------- Запуск и завершение мини-игр ---------- */

  function startMinigame(id, difficultyId) {
    const started = SW.game.minigames.start(id, difficultyId);
    if (!started.ok) { SW.ui.toast(started.reason, 'danger', 3000); return; }
    clearMgTimers();
    mg = started.session;
    mg.t = 0;
    mg.round = 1;
    mg.points = 0;

    if (id === 'mg-hack') {
      mg.seq = SW.game.minigames.hackSequence(mg.level + mg.round - 1);
      mg.input = [];
      mg.phase = 'show';
      mgTimeout = setTimeout(function () {
        if (!mg) return;
        mg.phase = 'input';
        SW.router.rerender();
      }, 2200 + mg.seq.length * 350);
    } else if (id === 'mg-repair') {
      mg.zone = 0.5;
      mg.strikes = 0;
      mgLastTs = 0;
      repairLoop();
    } else if (id === 'mg-assemble') {
      newAssembleRound();
    } else if (id === 'mg-reaction') {
      mg.times = [];
      mg.index = 0;
      newReactionTarget();
    }
    SW.router.rerender();
  }

  function finishMinigame(success) {
    if (!mg) return;
    const session = mg;
    clearMgTimers();
    mg = null;
    const result = SW.game.minigames.finish(session, success);
    const def = SW.data.activities.minigame(session.id);
    let body;
    if (result.rewards) {
      body = '<p>Ура! ' + U.esc(def.name) + (result.capped ? '' : ' — награда получена.') + '</p>' +
        '<ul class="outcome-list">' +
        '<li class="outcome credits">Кредиты: +' + result.rewards.credits + '</li>' +
        '<li class="outcome xp">Опыт: +' + result.rewards.xp + '</li>' +
        result.rewards.items.map(function (row) {
          const item = SW.data.item(row.id);
          return '<li class="outcome item">' + U.esc(item ? item.name : row.id) + ' ×' + row.qty + '</li>';
        }).join('') + '</ul>';
    } else if (result.capped) {
      body = '<p>Забег засчитан, но дневной лимит наград (' + SW.game.minigames.playsLeftToday() + ' осталось) исчерпан. Награды обновятся завтра.</p>';
    } else {
      body = '<p>Не в этот раз. Попробуйте ещё — правила те же.</p>';
    }
    SW.ui.dialog({
      title: success ? 'Победа в мини-игре' : 'Забег окончен',
      body: body,
      actions: [{ label: 'OK', cls: 'primary' }]
    });
    SW.router.rerender();
  }

  /* ---------- Ремонт: кадровый цикл ---------- */

  function repairLoop(ts) {
    if (!mg || mg.id !== 'mg-repair') { mgRaf = null; return; }
    if (!mgLastTs) mgLastTs = ts || 0;
    const dt = Math.min(0.05, ((ts || 0) - mgLastTs) / 1000);
    mgLastTs = ts || 0;
    mg.t += dt;
    const pos = SW.game.minigames.repairZone(mg.level, mg.t);
    const marker = document.querySelector('.repair-marker');
    if (marker && marker.style) marker.style.left = Math.round(pos * 100) + '%';
    mgRaf = requestAnimationFrame(repairLoop);
  }

  function repairStrike() {
    if (!mg || mg.id !== 'mg-repair') return;
    const pos = SW.game.minigames.repairZone(mg.level, mg.t);
    const quality = SW.game.minigames.repairHit(pos, mg.zone, 0.12);
    if (quality === 'perfect') mg.points += 1;
    else if (quality === 'good') mg.points += 0.5;
    mg.strikes++;
    SW.ui.toast(quality === 'perfect' ? 'Идеально!' : quality === 'good' ? 'Неплохо.' : 'Мимо.', quality === 'miss' ? 'danger' : 'success', 1200);
    if (mg.strikes >= 3) finishMinigame(mg.points >= 1.5);
    else SW.router.rerender();
  }

  /* ---------- Сборка: вопросы из данных деталей ---------- */

  const ASSEMBLE_STATS = [
    { key: 'damage', name: 'урона' }, { key: 'speed', name: 'скорости' },
    { key: 'crit', name: 'критического шанса' }, { key: 'stability', name: 'стабильности' }
  ];

  function newAssembleRound() {
    const crystals = SW.data.parts.crystals;
    const stats = SW.data.parts.crystalStats;
    const stat = ASSEMBLE_STATS[(mg.round - 1) % ASSEMBLE_STATS.length];
    /* Четыре разных кристалла; правильный — максимум по характеристике. */
    const pool = crystals.map(function (c, i) { return { i: i, c: c }; });
    const picks = [];
    while (picks.length < 4 && pool.length) {
      picks.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    }
    let best = picks[0];
    picks.forEach(function (p) {
      if (stats[p.i][stat.key] > stats[best.i][stat.key]) best = p;
    });
    mg.question = 'Какой кристалл даёт больше всего ' + stat.name + '?';
    mg.options = picks.map(function (p) { return { id: p.i, name: p.c.name }; });
    mg.answer = best.i;
  }

  function assemblePick(optionId) {
    if (!mg || mg.id !== 'mg-assemble') return;
    if (Number(optionId) === mg.answer) {
      if (mg.round >= 3) finishMinigame(true);
      else { mg.round++; newAssembleRound(); SW.router.rerender(); }
    } else {
      finishMinigame(false);
    }
  }

  /* ---------- Реакция: цели ---------- */

  function newReactionTarget() {
    mg.shownAt = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    mg.target = { x: 10 + Math.random() * 80, y: 15 + Math.random() * 70 };
  }

  function reactionHit() {
    if (!mg || mg.id !== 'mg-reaction') return;
    const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    mg.times.push((now - mg.shownAt) / 1000);
    mg.index++;
    if (mg.index >= 8) {
      const score = SW.game.minigames.reactionScore(mg.times);
      SW.ui.toast('Среднее время: ' + score.avg + ' с · очки: ' + score.score, 'system', 2600);
      finishMinigame(score.score >= 300);
    } else {
      newReactionTarget();
      SW.router.rerender();
    }
  }

  /* ---------- Взлом: ввод последовательности ---------- */

  function hackInput(colorId) {
    if (!mg || mg.id !== 'mg-hack' || mg.phase !== 'input') return;
    mg.input.push(colorId);
    const idx = mg.input.length - 1;
    if (mg.input[idx] !== mg.seq[idx]) {
      finishMinigame(false);
      return;
    }
    if (mg.input.length >= mg.seq.length) {
      if (mg.round >= 3) finishMinigame(true);
      else {
        mg.round++;
        mg.seq = SW.game.minigames.hackSequence(mg.level + mg.round - 1);
        mg.input = [];
        mg.phase = 'show';
        SW.router.rerender();
        mgTimeout = setTimeout(function () {
          if (!mg) return;
          mg.phase = 'input';
          SW.router.rerender();
        }, 2200 + mg.seq.length * 350);
      }
    } else {
      SW.router.rerender();
    }
  }

  /* ---------- Вью мини-игры ---------- */

  function minigameView() {
    const def = SW.data.activities.minigame(mg.id);
    let inner = '';
    if (mg.id === 'mg-hack') {
      if (mg.phase === 'show') {
        inner = '<p class="mg-note">Запомните последовательность (' + mg.seq.length + ' сигналов, раунд ' + mg.round + '/3):</p>' +
          '<div class="hack-seq">' + mg.seq.map(function (id) {
            return '<span class="hack-chip" style="background:' + HACK_COLORS[id].css + '"></span>';
          }).join('') + '</div>';
      } else {
        inner = '<p class="mg-note">Повторите (' + mg.input.length + '/' + mg.seq.length + ', раунд ' + mg.round + '/3):</p>' +
          '<div class="hack-pad">' + HACK_COLORS.map(function (c) {
            return '<button class="hack-btn" style="--c:' + c.css + '" data-act="mg-input" data-id="' + c.id + '" aria-label="' + c.name + '"></button>';
          }).join('') + '</div>';
      }
    } else if (mg.id === 'mg-repair') {
      inner = '<p class="mg-note">Ударьте, когда движок будет в зелёной зоне. Удар ' + (mg.strikes + 1) + '/3.</p>' +
        '<div class="repair-track"><span class="repair-zone"></span><span class="repair-marker"></span></div>' +
        '<div class="result-actions"><button class="metal primary" data-act="mg-strike">' + UI.icon('hammer') + 'Удар!</button></div>';
    } else if (mg.id === 'mg-assemble') {
      inner = '<p class="mg-note">' + U.esc(mg.question) + ' (шаг ' + mg.round + '/3)</p>' +
        '<div class="assemble-options">' + mg.options.map(function (o) {
          return '<button class="metal" data-act="mg-assemble" data-id="' + o.id + '">' + U.esc(o.name) + '</button>';
        }).join('') + '</div>';
    } else if (mg.id === 'mg-reaction') {
      inner = '<p class="mg-note">Цель ' + (mg.index + 1) + '/8. Кликайте быстро!</p>' +
        '<div class="reaction-field">' +
        '<button class="reaction-target" style="left:' + mg.target.x + '%;top:' + mg.target.y + '%" data-act="mg-reaction" aria-label="Цель">' + UI.icon('target') + '</button>' +
        '</div>';
    }
    return '<div class="mg-play" data-mg="' + mg.id + '">' +
      '<header class="mg-head"><b>' + UI.icon(def.icon) + ' ' + U.esc(def.name) + '</b>' +
      '<span class="tag">' + U.esc((SW.game.minigames.DIFFICULTIES.filter(function (x) { return x.id === mg.difficulty; })[0] || {}).name || '') + '</span>' +
      '<button class="mini-btn" data-act="mg-abort">Прервать</button></header>' + inner + '</div>';
  }

  /* ---------- Вкладки ---------- */

  function gamesTab() {
    const playsLeft = SW.game.minigames.playsLeftToday();
    return '<div class="mg-grid">' + SW.data.activities.minigames.map(function (def) {
      const best = SW.game.minigames.best(def.id);
      return '<article class="mg-card">' +
        '<div class="mg-icon">' + UI.icon(def.icon) + '</div>' +
        '<b>' + U.esc(def.name) + '</b>' +
        '<p>' + U.esc(def.desc) + '</p>' +
        '<small class="muted">' + U.esc(def.difficulty) + '</small>' +
        (best ? '<span class="tag">Рекорд: ' + best + '</span>' : '') +
        '<div class="mg-diff">' + SW.game.minigames.DIFFICULTIES.map(function (diff) {
          return '<button class="metal" data-act="mg-start" data-id="' + def.id + '" data-diff="' + diff.id + '">' + U.esc(diff.name) + '</button>';
        }).join('') + '</div>' +
        '</article>';
    }).join('') + '</div>' +
    '<p class="mg-cap muted">' + UI.icon('energy') + ' Наград сегодня доступно: ' + playsLeft + ' из 6. Лимит обновляется с игровым днём.</p>';
  }

  function challengesTab() {
    const cats = [
      { id: 'all', name: 'Все' }, { id: 'combat', name: 'Боевые' },
      { id: 'explore', name: 'Исследовательские' }, { id: 'craft', name: 'Мастерские' }, { id: 'tech', name: 'Технические' }
    ];
    return '<div class="inv-tabs">' + cats.map(function (c) {
      return '<button class="inv-tab ' + (tab === 'cat-' + c.id ? 'active' : '') + '" data-act="ch-cat" data-id="' + c.id + '">' + c.name + '</button>';
    }).join('') + '</div>' +
    '<div class="ch-list">' + SW.game.challenges.list(challengeCat()).map(function (row) {
      const pct = row.target ? Math.min(100, Math.round(row.current / row.target * 100)) : 0;
      return '<article class="ch-card st-' + row.status + '">' +
        '<b>' + U.esc(row.def.name) + '</b><small>' + U.esc(row.def.desc) + '</small>' +
        '<div class="ch-progress"><span style="width:' + pct + '%"></span></div>' +
        '<div class="ch-foot"><span class="muted">' + row.current + '/' + row.target + '</span>' +
        (row.status === 'ready'
          ? '<button class="metal primary" data-act="ch-claim" data-id="' + row.def.id + '">Забрать награду</button>'
          : row.status === 'claimed' ? '<span class="tag">' + UI.icon('check') + ' Получено</span>' : '<span class="tag">В процессе</span>') +
        '</div></article>';
    }).join('') + '</div>';
  }

  let challengeCatId = 'all';
  function challengeCat() { return challengeCatId; }

  function survivalTab() {
    const run = SW.game.survival.run();
    const best = SW.game.survival.best();
    if (!run) {
      return '<div class="sv-intro">' +
        '<h2>' + UI.icon('flame') + ' Режим выживания</h2>' +
        '<p>Волны врагов нарастают. Между волнами восстанавливается часть здоровья и энергии. Каждые 5 волн — босс и трофей. Рекорд: <b>' + best + '</b> волн.</p>' +
        '<p class="muted">Баланс кампании не меняется; это отдельный режим с собственным результатом.</p>' +
        '<div class="result-actions"><button class="metal primary" data-act="sv-start">Начать забег</button></div>' +
        '</div>';
    }
    if (run.active) {
      const nextId = SW.game.survival.nextEnemyId();
      const enemy = SW.data.world.enemy(nextId);
      return '<div class="sv-active">' +
        '<h2>Волна ' + (run.wave + 1) + '</h2>' +
        '<p>Следующий противник: <b>' + U.esc(enemy ? enemy.name : nextId) + '</b>' + (enemy && enemy.boss ? ' (босс!)' : '') + '</p>' +
        '<div class="tag-row"><span class="tag">Масштаб: ×' + SW.game.survival.waveScale().toFixed(2) + '</span>' +
        '<span class="tag">Кредитов забега: ' + run.totalCredits + '</span></div>' +
        '<div class="result-actions"><button class="metal primary danger" data-act="sv-fight" data-id="' + nextId + '">' + UI.icon('sword') + 'В бой</button>' +
        '<button class="metal" data-act="sv-end">Завершить попытку</button></div>' +
        '</div>';
    }
    /* Забег окончен. */
    return '<div class="sv-done">' +
      '<h2>Забег окончен</h2>' +
      '<p>Волна: <b>' + run.wave + '</b> · кредитов: ' + run.totalCredits + ' · опыта: ' + run.totalXp + '</p>' +
      '<p class="muted">Рекорд: ' + best + ' волн.</p>' +
      '<div class="result-actions"><button class="metal primary" data-act="sv-start">Ещё раз</button>' +
      '<button class="metal" data-act="sv-clear">Закрыть</button></div>' +
      '</div>';
  }

  function baseTab() {
    const d = SW.game.data;
    const ups = SW.data.explore.shipUpgrades;
    const trophies = {
      swords: SW.workshop.save.list().length,
      enemies: Object.keys(d.collections.enemies || {}).length,
      planets: Object.keys(d.collections.planets || {}).length,
      locations: Object.keys(d.collections.locations || {}).length,
      items: Object.keys(d.collections.items || {}).length
    };
    return '<div class="base-grid">' +
      '<section class="gpanel"><h2 class="gpanel-title">Оборудование базы</h2>' +
      '<p class="muted">Места фиксированы. Оборудование развивается улучшениями мастерской и корабля — без свободной расстановки.</p>' +
      '<ul class="base-list">' +
      '<li>' + UI.icon('hammer') + ' Верстаки мастерской — уровень ' + Object.keys(d.workshopUp.levels).length + ' улучшений</li>' +
      '<li>' + UI.icon('compass') + ' Корабельные системы — ' + ups.map(function (u) { return u.name + ' ' + SW.game.ship.level(u.id); }).join(', ') + '</li>' +
      '<li>' + UI.icon('trophy') + ' Трофеи: мечей ' + trophies.swords + ' · врагов ' + trophies.enemies + ' · планет ' + trophies.planets + '</li>' +
      '<li>' + UI.icon('star') + ' Достижения: ' + Object.keys(d.achievements.unlocked).length + '</li>' +
      '</ul></section>' +
      '<section class="gpanel"><h2 class="gpanel-title">Коллекции</h2>' +
      '<div class="tag-row">' +
      '<span class="tag">' + UI.icon('sword') + ' Мечи: ' + trophies.swords + '</span>' +
      '<span class="tag">' + UI.icon('skull') + ' Враги: ' + trophies.enemies + '</span>' +
      '<span class="tag">' + UI.icon('planet') + ' Планеты: ' + trophies.planets + '</span>' +
      '<span class="tag">' + UI.icon('map') + ' Локации: ' + trophies.locations + '</span>' +
      '<span class="tag">' + UI.icon('bag') + ' Предметы: ' + trophies.items + '</span>' +
      '</div>' +
      '<div class="result-actions"><button class="metal" data-nav="collections">' + UI.icon('grid') + 'Открыть коллекции</button></div>' +
      '</section></div>';
  }

  /* ---------- Основной вью ---------- */

  function activitiesView() {
    const d = SW.game.data;
    if (!d) return S.frame('activities-screen', S.lockedPanel('Нет персонажа', 'Создайте персонажа.', 'create'));
    if (mg) return S.frame('activities-screen mg-app', minigameView());

    const ready = SW.game.challenges.readyCount();

    return '<div class="screen activities-screen"><div class="screen-body">' +
      '<header class="screen-head"><span class="eyebrow">Дополнительные активности</span>' +
      '<h1>' + UI.icon('grid') + ' Свободное время</h1>' +
      '<p>Мини-игры, испытания и выживание. Всё необязательно для кампании — но награды реальные.</p></header>' +
      '<div class="inv-tabs">' +
      '<button class="inv-tab ' + (tab === 'games' ? 'active' : '') + '" data-act="tab" data-id="games">' + UI.icon('gear') + 'Мини-игры</button>' +
      '<button class="inv-tab ' + (tab === 'challenges' ? 'active' : '') + '" data-act="tab" data-id="challenges">' + UI.icon('trophy') + 'Испытания' + (ready ? ' (' + ready + ')' : '') + '</button>' +
      '<button class="inv-tab ' + (tab === 'survival' ? 'active' : '') + '" data-act="tab" data-id="survival">' + UI.icon('flame') + 'Выживание' + (SW.game.survival.best() ? ' · рекорд ' + SW.game.survival.best() : '') + '</button>' +
      '<button class="inv-tab ' + (tab === 'base' ? 'active' : '') + '" data-act="tab" data-id="base">' + UI.icon('home') + 'База</button>' +
      '</div>' +
      (tab === 'games' ? gamesTab() : tab === 'challenges' ? challengesTab() : tab === 'survival' ? survivalTab() : baseTab()) +
      '</div></div>';
  }

  const def = {
    name: 'activities', title: 'Активности', className: 'app game-app fixed-scene', shell: true,
    view: function () { return activitiesView(); },
    /* Вкладка выбирается параметром маршрута: activities/survival открывает
       сразу забег, а не базовую вкладку. */
    enter: function (ctx) {
      const wanted = ctx && ctx.params ? ctx.params.tab : '';
      if (TAB_IDS.indexOf(wanted) > -1) tab = wanted;
      S.watchGame();
    },
    leave: function () { S.unwatchGame(); clearMgTimers(); mg = null; },
    actions: {
      tab: function (el) { tab = el.dataset.id; SW.router.rerender(); },
      'ch-cat': function (el) { challengeCatId = el.dataset.id; SW.router.rerender(); },
      'ch-claim': function (el) {
        const result = SW.game.challenges.claim(el.dataset.id);
        if (!result.ok) { SW.ui.toast(result.reason, 'danger', 3000); return; }
        SW.router.rerender();
      },
      'mg-start': function (el) { startMinigame(el.dataset.id, el.dataset.diff); },
      'mg-abort': function () { finishMinigame(false); },
      'mg-input': function (el) { hackInput(Number(el.dataset.id)); },
      'mg-strike': function () { repairStrike(); },
      'mg-assemble': function (el) { assemblePick(el.dataset.id); },
      'mg-reaction': function () { reactionHit(); },
      'sv-start': function () {
        const result = SW.game.survival.start();
        if (!result.ok) { SW.ui.toast(result.reason, 'danger', 3000); return; }
        SW.router.rerender();
      },
      'sv-fight': function (el) { SW.router.navigate('battle/' + el.dataset.id); },
      'sv-end': function () {
        const result = SW.game.survival.finish();
        if (result) SW.ui.toast('Забег завершён: волна ' + result.wave + '.', 'system', 3000);
        SW.router.rerender();
      },
      'sv-clear': function () { SW.game.survival.finish(); SW.router.rerender(); }
    }
  };

  SW.router.add('activities', def);
  SW.router.add('activities/:tab', def);
})();