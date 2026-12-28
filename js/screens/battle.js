'use strict';
/*
 * Battle screen.
 *
 * Default mode is the real-time arena: a canvas duel driven by
 * SW.combatRealtime, with HTML/CSS only for the HUD and the controls.
 * The turn-based engine stays as an automatic fallback (no canvas available,
 * or SW.combat.realtime.enabled === false), so the route keeps working in
 * environments without a 2D context.
 */
(function () {
  const SW = window.SW;
  const U = SW.util;
  const UI = SW.ui;
  const S = SW.screens;

  let mode = 'arena';
  let hud = null;
  let hudTimer = null;

  function realtimeEnabled() {
    return !!(SW.combat.realtime && SW.combat.realtime.enabled !== false);
  }

  function inArena() {
    return mode === 'arena' && SW.combat.realtime.isRunning();
  }

  function planetRoute() {
    return 'planet/' + ((SW.game.data && SW.game.data.galaxy.current) || 'tython');
  }

  /* ---------- Turn-based fallback UI ---------- */

  function actionBar(state) {
    const d = SW.game.data;
    const abilities = SW.combat.abilities();
    const consumables = SW.game.inventory.category('consumable').slice(0, 4);

    return '<div class="battle-actions">' +
      '<div class="battle-basic">' +
      '<button class="metal" data-act="attack" ' + (state.turn === 'player' ? '' : 'disabled') + '>Атака</button>' +
      '<button class="metal" data-act="heavy" ' + (state.turn === 'player' ? '' : 'disabled') + '>Тяжёлый (12)</button>' +
      '<button class="metal" data-act="block" ' + (state.turn === 'player' ? '' : 'disabled') + '>Блок</button>' +
      '<button class="metal" data-act="dodge" ' + (state.turn === 'player' && d.vitals.energy >= 6 ? '' : 'disabled') + '>Уклон (6)</button>' +
      '</div>' +
      '<div class="battle-abilities">' + abilities.map(function (id) {
        const ability = SW.combat.ABILITIES[id];
        const cd = state.cooldowns[id] || 0;
        const disabled = state.turn !== 'player' || cd > 0 || d.vitals.energy < ability.cost;
        return '<button class="metal ability" data-act="ability" data-id="' + id + '" ' + (disabled ? 'disabled' : '') + ' title="' + U.esc(ability.desc) + '">' +
          UI.icon('star') + U.esc(ability.name) + '<small>' + (cd > 0 ? 'ОЖ ' + cd : ability.cost + ' эн.') + '</small></button>';
      }).join('') + '</div>' +
      '<div class="battle-tactics">' + Object.keys(SW.combat.TACTICS).map(function (key) {
        const tactic = SW.combat.TACTICS[key];
        return '<button class="tactic-btn ' + (state.tactic === key ? 'active' : '') + '" data-act="tactic" data-id="' + key + '" title="' + U.esc(tactic.desc) + '">' + tactic.name + '</button>';
      }).join('') +
      (consumables.length ? '<div class="battle-items">' + consumables.map(function (entry) {
        return '<button class="mini-btn" data-act="item" data-uid="' + entry.uid + '">' + U.esc(SW.data.item(entry.id).name) + '</button>';
      }).join('') + '</div>' : '') +
      '<button class="metal danger" data-act="flee" ' + (state.turn === 'player' && !state.enemy.boss ? '' : 'disabled') + '>Отступить</button>' +
      '</div>';
  }

  function resultPanel(state) {
    const rewards = state.rewards || {};
    if (state.result === 'victory') {
      return '<div class="battle-result victory">' +
        '<h2>Победа!</h2>' +
        '<div class="result-lines"><span>' + UI.icon('star') + '+' + rewards.xp + ' опыта</span><span>' + UI.icon('coin') + '+' + rewards.credits + ' кредитов</span>' +
        (rewards.items && rewards.items.length ? rewards.items.map(function (row) {
          const item = SW.data.item(row.id);
          return '<span>' + UI.icon('bag') + (item ? item.name : row.id) + ' ×' + row.qty + '</span>';
        }).join('') : '') + '</div>' +
        '<div class="result-actions">' +
        '<button class="metal primary" data-act="continue">Продолжить</button>' +
        '<button class="metal" data-act="again">Ещё бой</button>' +
        '</div></div>';
    }
    if (state.result === 'defeat') {
      return '<div class="battle-result defeat"><h2>Поражение</h2>' +
        '<p>Вы потеряли ' + (rewards.lost || 0) + ' кредитов и очнулись на орбите станции.</p>' +
        '<div class="result-actions"><button class="metal primary" data-act="continue">Вернуться</button></div></div>';
    }
    return '<div class="battle-result"><h2>Бой завершён</h2><div class="result-actions"><button class="metal primary" data-act="continue">Вернуться</button></div></div>';
  }

  function legacyView(ctx) {
    const state = SW.combat.state;
    if (!state || state.enemy.id !== ctx.params.enemyId) {
      return '<div class="screen battle-screen"><div class="battle-loading">' + UI.icon('sword') + '<p>Настраиваем арену...</p></div></div>';
    }
    const enemy = state.enemy;
    const p = SW.game.derived.combatStats();
    const d = SW.game.data;

    return '<div class="screen battle-screen ' + (state.finished ? 'finished' : '') + '"><div class="screen-body">' +
      '<header class="battle-head"><span class="eyebrow">' + (enemy.boss ? 'Босс' : enemy.cls === 'elite' ? 'Элита' : 'Противник') + ' · ур. ' + enemy.level + '</span>' +
      '<h1>' + U.esc(enemy.name) + '</h1></header>' +
      '<section class="battle-arena">' +
      '<div class="fighter enemy-fighter">' +
      '<div class="sprite enemy-sprite"><img src="' + UI.enemySprite(enemy.id) + '" alt=""></div>' +
      UI.bar(enemy.hp, enemy.hpMax, 'hp', 'HP ' + enemy.hp + '/' + enemy.hpMax) +
      UI.bar(enemy.energy, enemy.energyMax, 'en', 'Энергия ' + enemy.energy) +
      '<p class="fighter-desc">' + U.esc(enemy.desc) + '</p>' +
      '</div>' +
      '<div class="versus">VS</div>' +
      '<div class="fighter player-fighter">' +
      '<div class="sprite player-sprite"><img src="' + UI.portrait(d.player) + '" alt=""></div>' +
      UI.bar(p.hp, p.hpMax, 'hp', 'HP ' + p.hp + '/' + p.hpMax) +
      UI.bar(d.vitals.energy, p.energyMax, 'en', 'Энергия ' + d.vitals.energy + '/' + p.energyMax) +
      '<div class="fighter-stats"><span>Урон ' + p.damage + '</span><span>Крит ' + Math.round(p.crit * 100) + '%</span><span>Защита ' + p.defense + '</span></div>' +
      '</div></section>' +
      (state.finished ? resultPanel(state) : actionBar(state)) +
      '<section class="battle-log" aria-live="polite">' + state.log.slice(-7).map(function (row) {
        return '<p class="' + row.kind + '">' + U.esc(row.text) + '</p>';
      }).join('') +       '</section>' +
      '</div></div>';
  }

  /* ---------- Real-time arena UI ---------- */

  function bar(kind, label) {
    return '<div class="gbar ' + kind + ' arena-bar" role="progressbar" aria-valuemin="0" data-bar="' + kind + '"><i></i><span>' + U.esc(label) + '</span></div>';
  }

  function arenaView(ctx) {
    const d = SW.game.data;
    const def = SW.data.world.enemy(ctx.params.enemyId);
    const enemy = def || { id: 'unknown', name: 'Противник', level: 1, cls: 'normal', desc: '', boss: false };
    const p = SW.game.derived.player();
    const sword = SW.game.derived.equippedStats();

    return '<div class="screen arena-screen" data-phase="intro">' +
      '<div class="arena-stage">' +
      '<canvas class="arena-canvas" width="960" height="540" aria-label="Арена боя. Управляйте клинком мышью или пальцем."></canvas>' +

      '<div class="arena-top">' +
      '<div class="arena-side">' +
      '<div class="arena-who"><img class="arena-avatar" src="' + UI.portrait(d ? d.player : null) + '" alt="">' +
      '<div class="arena-id"><b>' + U.esc(d ? d.player.name : 'Боец') + '</b><small>Ур. ' + p.level + ' · ' + U.esc(sword ? sword.crystalName || 'Клинок' : 'Кулаки') + '</small></div></div>' +
      bar('hp', 'HP ' + p.hp + '/' + p.hpMax) +
      bar('en', 'Энергия ' + p.energy + '/' + p.energyMax) +
      '</div>' +

      '<div class="arena-mid">' +
      '<span class="arena-kind">' + (enemy.boss ? 'Босс' : enemy.cls === 'elite' ? 'Элита' : 'Противник') + ' · ур. ' + enemy.level + '</span>' +
      '<b class="arena-name">' + U.esc(enemy.name) + '</b>' +
      '<span class="arena-group" data-arena-group hidden></span>' +
      '<span class="arena-ai" aria-live="polite">Наблюдает</span>' +
      '</div>' +

      '<div class="arena-side enemy">' +
      /* Имя врага уже показано в верхней панели (.arena-name) — здесь только
         фаза/состояние и бары, чтобы не дублировать текст. */
      '<div class="arena-who"><div class="arena-id right"><small data-enemy-phase>Обычный противник</small></div>' +
      '<img class="arena-avatar" src="' + UI.enemySprite(enemy.id) + '" alt=""></div>' +
      bar('hp', 'HP') +
      bar('en', 'Энергия') +
      '</div>' +
      '</div>' +

      '<div class="arena-log" aria-live="polite"></div>' +

      '<div class="arena-bottom">' +
      '<div class="arena-abilities" role="group" aria-label="Способности"></div>' +
      '<div class="arena-stances" role="group" aria-label="Стойки">' +
      (SW.combatStances ? SW.combatStances.list.map(function (st) {
        return '<button class="arena-stance" type="button" data-act="stance" data-id="' + st.id + '" data-stance="' + st.id + '" title="' + U.esc(st.desc) + '">' +
          '<span>' + U.esc(st.name) + '</span><kbd>' + st.key + '</kbd></button>';
      }).join('') : '') +
      '</div>' +
      '<div class="arena-controls">' +
      '<button class="arena-btn" data-act="block" type="button" aria-pressed="false">' + UI.icon('shield') + '<span>Блок</span></button>' +
      '<button class="arena-btn" data-act="pause" type="button">' + UI.icon('gear') + '<span>Пауза</span></button>' +
      '</div>' +
      '</div>' +

      '<div class="arena-hint">' + UI.icon('sword') + 'Ведите курсор или палец — клинок следует за рукой с инерцией. Резкий замах бьёт сильнее.</div>' +

      '<div class="arena-coach" data-coach hidden></div>' +

      '<div class="arena-overlay" data-overlay hidden></div>' +
      '</div></div>';
  }

  /* ---------- HUD binding ---------- */

  function find(scope, selector) {
    return scope && scope.querySelector ? scope.querySelector(selector) : null;
  }

  function bindHud() {
    const app = document.getElementById('app');
    const root = find(app, '.arena-screen');
    if (!root) return false;
    hud = {
      root: root,
      canvas: find(root, '.arena-canvas'),
      bars: root.querySelectorAll ? root.querySelectorAll('.arena-bar') : [],
      ai: find(root, '.arena-ai'),
      enemyPhase: find(root, '[data-enemy-phase]'),
      log: find(root, '.arena-log'),
      abilities: find(root, '.arena-abilities'),
      overlay: find(root, '.arena-overlay'),
      hint: find(root, '.arena-hint'),
      coach: find(root, '.arena-coach'),
      blockBtn: find(root, '[data-act="block"]'),
      stances: root.querySelectorAll ? root.querySelectorAll('.arena-stance') : [],
      group: find(root, '[data-arena-group]'),
      phase: null,
      logKey: '',
      abilityKey: '',
      overlayKey: '',
      stanceKey: '',
      coachKey: '',
      tutorial: null
    };
    hud.php = hud.bars[0];
    hud.pen = hud.bars[1];
    hud.ehp = hud.bars[2];
    hud.een = hud.bars[3];
    return true;
  }

  function setBar(el, current, max, label) {
    if (!el) return;
    const pct = U.pct(current, max);
    const fill = find(el, 'i');
    const text = find(el, 'span');
    if (fill) fill.style.width = pct + '%';
    if (text) text.textContent = label;
    el.setAttribute('aria-valuenow', String(Math.round(current)));
    el.setAttribute('aria-valuemax', String(Math.round(max)));
  }

  function renderLog(lines) {
    if (!hud || !hud.log) return;
    const key = lines.map(function (l) { return l.text; }).join('|');
    if (key === hud.logKey) return;
    hud.logKey = key;
    hud.log.innerHTML = lines.map(function (row) {
      return '<p class="' + U.esc(row.kind) + '">' + U.esc(row.text) + '</p>';
    }).join('');
  }

  function renderAbilities(list) {
    if (!hud || !hud.abilities) return;
    const key = list.map(function (a) {
      return a.id + (a.ready ? '1' : '0') + Math.ceil(a.cooldown);
    }).join('|');
    if (key === hud.abilityKey) return;
    hud.abilityKey = key;
    hud.abilities.innerHTML = list.map(function (a, index) {
      const cdPct = a.cdMax > 0 ? Math.max(0, Math.min(100, Math.round((1 - a.cooldown / a.cdMax) * 100))) : 100;
      return '<button class="arena-ability ' + (a.ready ? 'ready' : 'blocked') + '" type="button" data-act="ability" data-index="' + index + '"' +
        (a.ready ? '' : ' disabled') +
        ' title="' + U.esc(a.ready ? a.desc : a.reason) + '">' +
        '<span class="aa-ico">' + UI.icon(a.icon) + '</span>' +
        '<span class="aa-name">' + U.esc(a.name) + '</span>' +
        '<span class="aa-cost">' + (a.cooldown > 0 ? Math.ceil(a.cooldown) + ' с' : a.cost + ' эн.') + '</span>' +
        '<span class="aa-cd" style="width:' + cdPct + '%"></span>' +
        '</button>';
    }).join('');
  }

  function renderOverlay(snapshot) {
    if (!hud || !hud.overlay) return;
    const phase = snapshot.phase;
    const key = phase + (snapshot.rewards ? JSON.stringify(snapshot.rewards) : '');
    if (key === hud.overlayKey) return;
    hud.overlayKey = key;

    if (phase === 'victory' || phase === 'defeat' || phase === 'flee') {
      const rewards = snapshot.rewards || {};
      let body;
      if (phase === 'victory') {
        body = '<h2>Победа</h2>' +
          '<div class="result-lines">' +
          '<span>' + UI.icon('star') + '+' + rewards.xp + ' опыта</span>' +
          '<span>' + UI.icon('coin') + '+' + rewards.credits + ' кредитов</span>' +
          (rewards.items || []).map(function (row) {
            const item = SW.data.item(row.id);
            return '<span>' + UI.icon('bag') + (item ? item.name : row.id) + ' ×' + row.qty + '</span>';
          }).join('') +
          '</div>' +
          '<div class="result-actions">' +
          '<button class="metal primary" data-act="continue" type="button">Продолжить</button>' +
          '<button class="metal" data-act="again" type="button">Ещё бой</button>' +
          '</div>';
      } else if (phase === 'defeat') {
        body = '<h2>Поражение</h2><p>Потеряно ' + (rewards.lost || 0) + ' кредитов. Вы очнулись на безопасной орбите.</p>' +
          '<div class="result-actions"><button class="metal primary" data-act="continue" type="button">Вернуться</button>' +
          '<button class="metal" data-act="again" type="button">Реванш</button></div>';
      } else {
        body = '<h2>Отступление</h2><p>Вы покинули арену без наград.</p>' +
          '<div class="result-actions"><button class="metal primary" data-act="continue" type="button">Вернуться</button></div>';
      }
      hud.overlay.className = 'arena-overlay ' + phase;
      hud.overlay.innerHTML = '<div class="arena-result">' + body + '</div>';
      hud.overlay.hidden = false;
    } else if (phase === 'paused') {
      hud.overlay.className = 'arena-overlay paused';
      hud.overlay.innerHTML = '<div class="arena-result">' +
        '<h2>Пауза</h2>' +
        '<p class="muted">Клинок следует за курсором или пальцем. Shift или K — блок, 1–4 — способности, Q/W/E — стойки, Esc или P — пауза.</p>' +
        '<div class="result-actions">' +
        '<button class="metal primary" data-act="resume" type="button">Продолжить</button>' +
        '<button class="metal" data-act="flee" type="button">Отступить</button>' +
        '</div></div>';
      hud.overlay.hidden = false;
    } else {
      hud.overlay.hidden = true;
      hud.overlay.innerHTML = '';
    }
  }

  function renderCoach(tutorial) {
    if (!hud || !hud.coach) return;
    if (!tutorial || !tutorial.isActive()) {
      if (hud.coachKey !== 'off') {
        hud.coachKey = 'off';
        hud.coach.hidden = true;
        hud.coach.innerHTML = '';
      }
      return;
    }
    const step = tutorial.step();
    if (!step) return;
    const key = step.id + tutorial.index();
    if (key === hud.coachKey) return;
    hud.coachKey = key;
    hud.coach.hidden = false;
    hud.coach.innerHTML =
      '<div class="coach-card">' +
      '<div class="coach-head">' +
      '<span class="coach-step">Шаг ' + (tutorial.index() + 1) + ' из ' + tutorial.total + '</span>' +
      '<button class="coach-skip" type="button" data-act="tutorial-skip">Пропустить</button>' +
      '</div>' +
      '<b class="coach-title">' + U.esc(step.title) + '</b>' +
      '<p class="coach-text">' + U.esc(step.text) + '</p>' +
      '<p class="coach-hint">' + UI.icon('arrow') + '<span>' + U.esc(step.hint || '') + '</span></p>' +
      '</div>';
  }

  function phaseLabel(snapshot) {
    if (snapshot.bossPhaseName) return 'Фаза: ' + snapshot.bossPhaseName;
    if (!snapshot.boss) return 'Обычный противник';
    return 'Фаза ' + Math.max(1, Number(snapshot.enemyPhase) || 1);
  }

  /* Этап 5: подсветка активной стойки и индикатор группы/спутника. */
  function renderStances(snapshot) {
    if (!hud || !hud.stances || !snapshot.stance) return;
    const key = snapshot.stance.id;
    if (key === hud.stanceKey) return;
    hud.stanceKey = key;
    hud.stances.forEach(function (btn) {
      const active = btn.dataset && btn.dataset.stance === key;
      if (btn.classList) btn.classList.toggle('active', !!active);
      if (btn.setAttribute) btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  function renderGroup(snapshot) {
    if (!hud || !hud.group) return;
    const parts = [];
    if (snapshot.groupSize > 1) parts.push('Противников: ' + snapshot.groupSize + (snapshot.defeated ? ' · повержено: ' + snapshot.defeated : ''));
    if (snapshot.companion) parts.push('Спутник: ' + snapshot.companion.name);
    const text = parts.join(' · ');
    if (hud.group.textContent !== text) hud.group.textContent = text;
    if (hud.group.hidden === (text === '')) hud.group.hidden = text === '';
  }

  function onHud(snapshot) {
    if (!snapshot || !hud) return;
    if (hud.phase !== snapshot.phase) {
      hud.phase = snapshot.phase;
      if (hud.root && hud.root.dataset) hud.root.dataset.phase = snapshot.phase;
    }

    setBar(hud.php, snapshot.hp, snapshot.hpMax, 'HP ' + snapshot.hp + '/' + snapshot.hpMax);
    setBar(hud.pen, snapshot.energy, snapshot.energyMax, 'Энергия ' + snapshot.energy + '/' + snapshot.energyMax);
    setBar(hud.ehp, snapshot.enemyHp, snapshot.enemyHpMax, 'HP ' + snapshot.enemyHp + '/' + snapshot.enemyHpMax);
    setBar(hud.een, snapshot.enemyEnergy, snapshot.enemyEnergyMax, 'Энергия ' + snapshot.enemyEnergy);

    if (hud.ai && hud.ai.textContent !== snapshot.enemyState) hud.ai.textContent = snapshot.enemyState;
    if (hud.enemyPhase && hud.enemyPhase.textContent !== phaseLabel(snapshot)) {
      hud.enemyPhase.textContent = phaseLabel(snapshot);
    }
    if (hud.blockBtn && hud.blockBtn.setAttribute) hud.blockBtn.setAttribute('aria-pressed', snapshot.blocking ? 'true' : 'false');
    renderLog(snapshot.log || []);
    renderAbilities(snapshot.abilities || []);
    renderStances(snapshot);
    renderGroup(snapshot);
    renderOverlay(snapshot);

    /* Интерактивное обучение: продвигается только по реальным действиям. */
    if (hud.tutorial) {
      hud.tutorial.update(SW.combat.realtime.state());
      renderCoach(hud.tutorial);
    }

    if (hud.hint && hud.hint.classList &&
        snapshot.phase !== 'intro' && (snapshot.moved || snapshot.time > 7)) {
      hud.hint.classList.add('gone');
    }

    /* Keep the global HUD in sync without re-rendering the screen. */
    if (hudTimer) return;
    hudTimer = setTimeout(function () {
      hudTimer = null;
      if (SW.ui && SW.ui.shell) SW.ui.shell.render();
    }, 400);
  }

  /* Этапы 3/7: завершить бой из подземелья или выживания и вернуть игрока.
     Возвращает true, если бой был «внешним» (не обычная арена). */
  function settleExternalBattle() {
    const rt = SW.combat.realtime;
    const st = rt.state();
    const won = !!(st && st.phase === 'victory');
    const pending = SW.game.explore.getPendingDungeon ? SW.game.explore.getPendingDungeon() : null;
    SW.combat.close();
    if (pending) {
      if (won) SW.game.explore.clearCombatRoom(pending.dungeonId, pending.enemyId);
      SW.game.explore.clearPendingDungeon();
      SW.router.navigate('dungeon/' + pending.dungeonId);
      return true;
    }
    if (SW.game.survival && SW.game.survival.active()) {
      if (won) SW.game.survival.onVictory();
      else SW.game.survival.onDefeat();
      SW.router.navigate('activities/survival');
      return true;
    }
    return false;
  }

  /* ---------- Route ---------- */

  SW.router.add('battle/:enemyId', {
    name: 'battle', title: 'Бой', className: 'app game-app arena-app fixed-scene', shell: true,
    view: function (ctx) {
      if (legacyActive()) return legacyView(ctx);
      return arenaView(ctx);
    },
    enter: function (ctx) {
      hud = null;
      hudTimer = null;
      mode = 'arena';
      const enemyId = ctx.params.enemyId;

      if (realtimeEnabled()) {
        const app = document.getElementById('app');
        const canvas = find(app, '.arena-canvas');
        let hasCtx = false;
        if (canvas && typeof canvas.getContext === 'function') {
          try { hasCtx = !!canvas.getContext('2d'); } catch (e) { hasCtx = false; }
        }
        if (hasCtx && bindHud()) {
          /* Этап 7: в режиме выживания бой масштабируется волной. */
          const startOptions = { canvas: hud.canvas, onUpdate: onHud };
          if (SW.game.survival && SW.game.survival.active()) {
            startOptions.waveScale = SW.game.survival.waveScale();
          }
          const result = SW.combat.realtime.start(enemyId, startOptions);
          if (result.ok) {
            if (SW.audio) SW.audio.hum(true);
            hud.tutorial = SW.combatTutorial.create(SW.combat.realtime.state());
            renderCoach(hud.tutorial);
            return;
          }
          if (result.reason) SW.ui.toast(result.reason, 'danger', 3200);
        }
      }

      /* Fallback: the original turn-based duel. */
      mode = 'legacy';
      if (!SW.combat.state || SW.combat.state.enemy.id !== enemyId) {
        const result = SW.combat.start(enemyId);
        if (!result.ok) {
          SW.ui.toast(result.reason, 'danger', 3600);
          SW.router.navigate(planetRoute(), { force: true });
          return;
        }
      }
      if (SW.audio) SW.audio.hum(true);
      S.watchGame();
      SW.router.rerender();
    },
    /* A full re-render replaces the canvas; rebind the running session to it. */
    afterRender: function () {
      if (mode !== 'arena') return;
      const rt = SW.combat.realtime;
      if (!rt.isRunning()) return;
      const session = rt._session();
      const canvas = find(document.getElementById('app'), '.arena-canvas');
      if (!canvas || !session || canvas === session.canvas) return;
      const tutorial = hud ? hud.tutorial : null;
      if (!bindHud()) return;
      hud.tutorial = tutorial;
      rt.rebind(canvas);
      if (tutorial) renderCoach(tutorial);
    },
    leave: function () {
      S.unwatchGame();
      if (hudTimer) { clearTimeout(hudTimer); hudTimer = null; }
      if (SW.combat.realtime && SW.combat.realtime.isRunning()) SW.combat.realtime.stop('leave');
      if (SW.audio) SW.audio.hum(false);
      hud = null;
    },
    actions: {
      /* --- общие для обоих режимов --- */
      block: function () {
        if (inArena()) {
          SW.combat.realtime.setBlock(!SW.combat.realtime.state().blocking);
          return;
        }
        SW.combat.playerBlock();
        SW.router.rerender();
      },
      ability: function (el) {
        if (inArena()) {
          const result = SW.combat.realtime.useAbilityAt(Number(el.dataset.index || 0));
          if (!result.ok && result.reason) SW.ui.toast(result.reason, 'danger', 2200);
          return;
        }
        const result = SW.combat.playerAbility(el.dataset.id);
        if (!result.ok && result.reason) SW.ui.toast(result.reason, 'danger');
        SW.router.rerender();
      },
      flee: function () {
        if (inArena()) {
          const state = SW.combat.realtime.state();
          if (!state) return;
          if (state.def.boss) { SW.ui.toast('Босса нельзя избежать.', 'danger'); return; }
          if (Math.random() < 0.55) {
            state.phase = 'flee';
            SW.combatRewards.settleFlee(state, null);
            onHud(SW.combat.realtime.snapshot());
          } else {
            state.player.stagger = Math.max(state.player.stagger, 0.8);
            state.player.energy = Math.max(0, state.player.energy - 8);
            SW.ui.toast('Отступление не удалось!', 'danger', 2400);
          }
          return;
        }
        const result = SW.combat.flee();
        if (result.ok && result.fled) SW.router.navigate(planetRoute());
        SW.router.rerender();
      },
      again: function () {
        if (settleExternalBattle()) return;
        const running = SW.combat.realtime.state();
        if (running) {
          const id = running.enemyId;
          SW.combat.realtime.stop('again');
          SW.router.navigate('battle/' + id, { force: true });
          return;
        }
        if (!SW.combat.state) return;
        const id = SW.combat.state.enemy.id;
        SW.combat.close();
        SW.router.navigate('battle/' + id, { force: true });
      },
      continue: function () {
        if (settleExternalBattle()) return;
        SW.router.navigate(planetRoute());
      },

      /* --- только арена --- */
      pause: function () { SW.combat.realtime.togglePause(); },
      resume: function () { SW.combat.realtime.resume(); },
      stance: function (el) {
        const result = SW.combat.realtime.setStance(el.dataset.id);
        if (!result.ok && result.reason) SW.ui.toast(result.reason, 'danger', 2000);
      },
      'tutorial-skip': function () {
        if (!hud || !hud.tutorial) return;
        hud.tutorial.skip();
        hud.tutorial = null;
        renderCoach(null);
        SW.ui.toast('Обучение пропущено. Его можно пройти снова в настройках.', 'system', 3200);
      },

      /* --- только пошаговый режим --- */
      attack: function () { SW.combat.playerAttack(); SW.router.rerender(); },
      heavy: function () {
        const result = SW.combat.playerHeavy();
        if (!result.ok && result.reason) SW.ui.toast(result.reason, 'danger');
        SW.router.rerender();
      },
      dodge: function () {
        const result = SW.combat.playerDodge();
        if (!result.ok && result.reason) SW.ui.toast(result.reason, 'danger');
        SW.router.rerender();
      },
      item: function (el) {
        const result = SW.combat.playerItem(el.dataset.uid);
        if (!result.ok && result.reason) SW.ui.toast(result.reason, 'danger');
        SW.router.rerender();
      },
      tactic: function (el) {
        SW.combat.setTactic(el.dataset.id);
        SW.router.rerender();
      }
    }
  });

  function legacyActive() {
    return mode === 'legacy' && !!SW.combat.state;
  }
})();
