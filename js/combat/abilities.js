'use strict';
/*
 * SABER WORKSHOP — real-time abilities.
 * Same ids as the turn-based engine, so specialisations, skills and saves keep
 * working. Timings and effects are re-tuned for continuous combat.
 */
(function () {
  const SW = window.SW;
  const AB = SW.combatAbilities = SW.combatAbilities || {};

  const LIST = {
    'power-strike': {
      name: 'Силовой удар', icon: 'sword', cost: 12, cooldown: 5.0, cast: 0.30,
      range: 420, desc: 'Тяжёлый замах. Игнорирует 10% защиты, пробивает блок.',
      verb: 'Силовой удар'
    },
    'quick-strike': {
      name: 'Молниеносный выпад', icon: 'arrow', cost: 8, cooldown: 3.0, cast: 0.12,
      range: 460, desc: 'Рывок к противнику и два быстрых удара.',
      verb: 'Выпад'
    },
    'force-push': {
      name: 'Силовой толчок', icon: 'energy', cost: 15, cooldown: 6.0, cast: 0.16,
      range: 520, desc: 'Волна отбрасывает противника и сбивает подготовку.',
      verb: 'Толчок'
    },
    'heal': {
      name: 'Исцеление', icon: 'heart', cost: 20, cooldown: 12.0, cast: 1.20,
      range: 0, desc: 'Канал: восстанавливает 30% здоровья. Прерывается ударом.',
      verb: 'Исцеление'
    },
    'lightning': {
      name: 'Силовая молния', icon: 'star', cost: 18, cooldown: 9.0, cast: 0.26,
      range: 620, desc: 'Дальний разряд. Игнорирует половину защиты.',
      verb: 'Молния'
    },
    'barrier': {
      name: 'Силовой барьер', icon: 'shield', cost: 15, cooldown: 14.0, cast: 0.20,
      range: 0, desc: 'Шесть секунд снижает входящий урон на 45%.',
      verb: 'Барьер'
    }
  };

  function meta(id) { return LIST[id] || null; }

  function learned() {
    return (SW.combat && typeof SW.combat.abilities === 'function') ? SW.combat.abilities() : [];
  }

  /* Energy cost after intellect and crystal modifiers. */
  function costFor(id, stats) {
    const m = LIST[id];
    if (!m) return 0;
    const intellect = (SW.game.data && SW.game.data.progression.stats.intellect) || 5;
    const swordEnergy = stats && stats.energyCost ? stats.energyCost : 5;
    const base = m.cost * (1 - Math.min(0.3, intellect * 0.01)) * (swordEnergy / 8);
    return Math.max(1, Math.round(base));
  }

  /*
   * Full availability check with a human-readable reason, so the HUD can
   * explain why a button is dimmed instead of silently doing nothing.
   */
  function check(state, id) {
    const m = LIST[id];
    if (!m) return { ok: false, reason: 'Способность не найдена' };
    if (!state) return { ok: false, reason: 'Бой не начался' };
    if (state.phase !== 'duel') return { ok: false, reason: 'Сейчас нельзя' };
    if (learned().indexOf(id) < 0) return { ok: false, reason: 'Не изучена' };
    if (state.player.stagger > 0) return { ok: false, reason: 'Вы оглушены' };
    if (state.casting) return { ok: false, reason: 'Другая способность' };
    const cd = state.cooldowns[id] || 0;
    if (cd > 0) return { ok: false, reason: 'Перезарядка ' + Math.ceil(cd) + ' с' };
    const cost = costFor(id, state.stats);
    if (state.player.energy < cost) return { ok: false, reason: 'Не хватает энергии (' + cost + ')' };
    if (id === 'heal' && state.player.hp >= state.player.hpMax - 0.5) {
      return { ok: false, reason: 'Здоровье полное' };
    }
    if (m.range > 0) {
      const dist = Math.abs(state.enemy.x - state.player.x);
      if (dist > m.range) return { ok: false, reason: 'Слишком далеко' };
    }
    if (state.enemy.dead) return { ok: false, reason: 'Противник повержен' };
    return { ok: true };
  }

  /*
   * Apply an ability. `ctx` provides damage/heal helpers from the realtime
   * engine; this module never touches game state directly.
   */
  function use(state, id, ctx) {
    const verdict = check(state, id);
    if (!verdict.ok) return verdict;
    const m = LIST[id];
    const cost = costFor(id, state.stats);

    state.player.energy -= cost;
    state.cooldowns[id] = m.cooldown;
    state.casting = { id: id, t: 0, total: m.cast, interrupted: false };
    state.events.push({ type: 'ability:start', id: id, at: state.time });
    ctx.log(m.name, 'ability');

    if (m.cast <= 0.001) resolve(state, id, ctx);
    return { ok: true, cast: m.cast };
  }

  /* Called by the loop when the cast timer completes. */
  function resolve(state, id, ctx) {
    const m = LIST[id];
    const player = state.player;
    const enemy = state.enemy;
    const power = 1 + (((SW.game.data && SW.game.data.progression.stats.intellect) || 5) * 0.012);

    if (id === 'heal') {
      const amount = Math.round(player.hpMax * 0.30 * power);
      ctx.healPlayer(amount);
      ctx.spawnFloat(player.x, player.y - 160, '+' + amount, 'heal');
      ctx.log('Восстановлено ' + amount + ' здоровья', 'good');
    } else if (id === 'barrier') {
      player.barrier = 6.0;
      ctx.ring(player.x, player.y - 96, 120, '#5fe8ff');
      ctx.log('Барьер активен: -45% входящего урона', 'good');
    } else if (id === 'force-push') {
      const dir = enemy.x >= player.x ? 1 : -1;
      enemy.vx += dir * 900;
      enemy.stagger = Math.max(enemy.stagger, enemy.boss ? 0.28 : 0.55);
      if (ctx.ai) ctx.ai.notifyStagger(enemy.boss ? 0.28 : 0.55);
      ctx.damageEnemy(0.45 * power, { kind: 'ability', pierce: 0.1, label: m.name });
      ctx.ring((player.x + enemy.x) / 2, player.y - 110, 210, '#8fd8ff', 0.5, 5);
      ctx.kick(4);
      ctx.log(m.name + ': противник отброшен', 'good');
    } else if (id === 'lightning') {
      const amount = ctx.damageEnemy(1.35 * power, { kind: 'ability', pierce: 0.5, label: m.name });
      ctx.bolt(player, enemy);
      ctx.flash(0.5);
      ctx.log(m.name + ': ' + (amount || 0) + ' урона', 'good');
    } else if (id === 'quick-strike') {
      const dir = enemy.x >= player.x ? 1 : -1;
      player.vx += dir * 640;
      const hits = 2;
      for (let i = 0; i < hits; i++) {
        ctx.damageEnemy(0.62 * power, { kind: 'ability', pierce: 0.05, label: m.name + ' (' + (i + 1) + ')' });
      }
      ctx.ring((player.x + enemy.x) / 2, player.y - 120, 130, '#ffe08a', 0.35, 4);
      ctx.kick(3);
      ctx.log(m.name + ': двойной удар', 'good');
    } else if (id === 'power-strike') {
      const amount = ctx.damageEnemy(1.55 * power, { kind: 'ability', pierce: 0.1, heavy: true, label: m.name });
      ctx.ring(enemy.x, enemy.y - 110, 150, '#ffcf6b', 0.42, 5);
      ctx.kick(6);
      ctx.log(m.name + ': ' + (amount || 0) + ' урона', 'good');
    }

    state.events.push({ type: 'ability:done', id: id, at: state.time });
  }

  function interrupt(state) {
    if (!state.casting) return false;
    state.casting = null;
    state.events.push({ type: 'ability:interrupted', at: state.time });
    return true;
  }

  /* Compact panel data for the HUD. */
  function panel(state) {
    const ids = learned().slice(0, 4);
    return ids.map(function (id) {
      const m = LIST[id];
      const verdict = check(state, id);
      return {
        id: id,
        name: m.name,
        icon: m.icon,
        desc: m.desc,
        cost: costFor(id, state ? state.stats : null),
        cooldown: state ? (state.cooldowns[id] || 0) : 0,
        cdMax: m.cooldown,
        ready: verdict.ok,
        reason: verdict.ok ? '' : verdict.reason
      };
    });
  }

  AB.LIST = LIST;
  AB.meta = meta;
  AB.learned = learned;
  AB.costFor = costFor;
  AB.check = check;
  AB.use = use;
  AB.resolve = resolve;
  AB.interrupt = interrupt;
  AB.panel = panel;
})();
