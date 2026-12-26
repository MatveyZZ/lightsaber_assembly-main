'use strict';
/*
 * SABER WORKSHOP — single source of truth for battle outcomes.
 * Both the turn-based engine and the real-time arena settle through here, so a
 * victory or a defeat can never be granted twice (rerender, re-enter, reload).
 */
(function () {
  const SW = window.SW;
  const rewards = SW.combatRewards = SW.combatRewards || {};

  function alreadySettled(state) {
    return !!(state && state.settled);
  }

  /*
   * Grants victory rewards exactly once.
   * Returns the rewards object, or null when the state was already settled.
   */
  rewards.settleVictory = function (state, enemy, log) {
    if (!state || alreadySettled(state)) return state ? state.rewards : null;
    if (!SW.game.data) return null;
    state.settled = true;

    const result = { xp: enemy.xp, credits: enemy.credits, items: [] };

    SW.game.addXp(enemy.xp);
    SW.game.addCredits(enemy.credits, 'Победа: ' + enemy.name);
    (enemy.drops || []).forEach(function (drop) {
      if (Math.random() <= drop.chance) {
        const qty = drop.qty || 1;
        if (SW.game.inventory.add(drop.id, qty, { silent: true })) {
          result.items.push({ id: drop.id, qty: qty });
        }
      }
    });

    SW.game.recordBattle(true, enemy.id, enemy.boss);
    SW.game.quests.progress('kill', enemy.id, 1);
    /* Этап 6: кодекс — побеждённые противники. */
    if (SW.game.codex) SW.game.codex.add('enemy:' + enemy.id, 'enemy', enemy.name);

    state.rewards = result;
    if (typeof log === 'function') {
      log('Победа! Опыт: +' + result.xp + ', кредиты: +' + result.credits, 'good');
    }
    SW.game.changed('combat-victory');
    if (SW.game.save && SW.game.save.saveNow) SW.game.save.saveNow('combat-victory');
    SW.events.emit('combat:end', { result: 'victory', enemy: enemy, rewards: result });
    return result;
  };

  /* Defeat consequences: 10% credits lost, HP to 35%, energy to 40%. */
  rewards.settleDefeat = function (state, enemy, log) {
    if (!state || alreadySettled(state)) return state ? state.rewards : null;
    if (!SW.game.data) return null;
    state.settled = true;

    const d = SW.game.data;
    const lost = Math.min(d.player.credits, Math.round(d.player.credits * 0.1));
    d.player.credits -= lost;
    d.vitals.hp = Math.max(1, Math.round(SW.game.derived.player().hpMax * 0.35));
    d.vitals.energy = Math.max(0, Math.round(SW.game.derived.player().energyMax * 0.4));

    const result = { lost: lost };
    state.rewards = result;
    SW.game.recordBattle(false, enemy.id, enemy.boss);
    if (typeof log === 'function') {
      log('Поражение. Потеряно ' + lost + ' кредитов. Вы очнулись на безопасной орбите.', 'bad');
    }
    SW.game.changed('combat-defeat');
    if (SW.game.save && SW.game.save.saveNow) SW.game.save.saveNow('combat-defeat');
    SW.events.emit('combat:end', { result: 'defeat', enemy: enemy });
    return result;
  };

  /* Fleeing grants nothing and only marks the fight as over. */
  rewards.settleFlee = function (state, log) {
    if (!state || alreadySettled(state)) return false;
    state.settled = true;
    if (typeof log === 'function') log('Вы отступили.', 'system');
    SW.game.changed('combat-end');
    SW.events.emit('combat:end', { result: 'flee' });
    return true;
  };

  rewards.alreadySettled = alreadySettled;
})();
