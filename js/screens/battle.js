'use strict';
/* Battle screen. */
(function () {
  const SW = window.SW;
  const U = SW.util;
  const UI = SW.ui;
  const S = SW.screens;

  function actionBar(state) {
    const d = SW.game.data;
    const p = SW.game.derived.combatStats();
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

  SW.router.add('battle/:enemyId', {
    name: 'battle', title: 'Бой', className: 'app game-app', shell: true,
    view: function (ctx) {
      const state = SW.combat.state;
      if (!state || state.enemy.id !== ctx.params.enemyId) {
        return '<div class="screen battle-screen"><div class="battle-loading">' + UI.icon('sword') + '<p>Настраиваем арену...</p></div></div>';
      }
      const enemy = state.enemy;
      const p = SW.game.derived.combatStats();
      const d = SW.game.data;

      return '<div class="screen battle-screen ' + (state.finished ? 'finished' : '') + '">' +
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
        }).join('') + '</section>' +
        '</div>';
    },
    enter: function (ctx) {
      const enemyId = ctx.params.enemyId;
      if (!SW.combat.state || SW.combat.state.enemy.id !== enemyId) {
        const result = SW.combat.start(enemyId);
        if (!result.ok) {
          SW.ui.toast(result.reason, 'danger', 3600);
          const data = SW.game.data;
          const planet = data && data.galaxy && data.galaxy.current ? data.galaxy.current : 'tython';
          SW.router.navigate('planet/' + planet, { force: true });
          return;
        }
      }
      if (SW.audio) SW.audio.hum(true);
      S.watchGame();
    },
    leave: function () {
      S.unwatchGame();
      if (SW.audio) SW.audio.hum(false);
    },
    actions: {
      attack: function () { SW.combat.playerAttack(); SW.router.rerender(); },
      heavy: function () {
        const result = SW.combat.playerHeavy();
        if (!result.ok && result.reason) SW.ui.toast(result.reason, 'danger');
        SW.router.rerender();
      },
      block: function () { SW.combat.playerBlock(); SW.router.rerender(); },
      dodge: function () {
        const result = SW.combat.playerDodge();
        if (!result.ok && result.reason) SW.ui.toast(result.reason, 'danger');
        SW.router.rerender();
      },
      ability: function (el) {
        const result = SW.combat.playerAbility(el.dataset.id);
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
      },
      flee: function () {
        const result = SW.combat.flee();
        if (result.ok && result.fled) SW.router.navigate('planet/' + (SW.game.data.galaxy.current || 'tython'));
        SW.router.rerender();
      },
      again: function () {
        const id = SW.combat.state.enemy.id;
        SW.combat.close();
        SW.router.navigate('battle/' + id, { force: true });
      },
      continue: function () {
        SW.combat.close();
        SW.router.navigate('planet/' + (SW.game.data.galaxy.current || 'tython'));
      }
    }
  });
})();
