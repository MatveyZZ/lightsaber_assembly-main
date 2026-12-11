'use strict';
/* Turn-based combat: player actions, enemy AI, statuses, rewards and consequences. */
(function () {
  const SW = window.SW;
  const U = SW.util;

  const ABILITIES = {
    'power-strike': { name: 'Силовой удар', cost: 12, cd: 2, mult: 1.6, desc: 'Мощный удар, игнорирует 10% защиты.' },
    'quick-strike': { name: 'Быстрый выпад', cost: 8, cd: 1, mult: 0.85, hits: 2, desc: 'Два быстрых удара.' },
    'force-push': { name: 'Силовой толчок', cost: 15, cd: 2, mult: 1.1, stun: true, desc: 'Урон и пропуск хода врага.' },
    'heal': { name: 'Исцеление', cost: 20, cd: 4, heal: 0.3, desc: 'Восстанавливает 30% здоровья.' },
    'lightning': { name: 'Силовая молния', cost: 18, cd: 3, mult: 1.4, pierce: 0.5, desc: 'Урон, игнорирующий половину защиты.' },
    'barrier': { name: 'Силовой барьер', cost: 15, cd: 4, barrier: 0.45, desc: 'Снижает следующий урон на 45%.' }
  };

  const TACTICS = {
    aggressive: { name: 'Натиск', damage: 1.25, defense: 0.85, desc: '+25% урона, -15% защиты.' },
    balanced: { name: 'Равновесие', damage: 1, defense: 1, desc: 'Без бонусов и штрафов.' },
    defensive: { name: 'Оборона', damage: 0.85, defense: 1.3, desc: '-15% урона, +30% защиты.' }
  };

  const combat = SW.combat = {
    state: null,
    ABILITIES: ABILITIES,
    TACTICS: TACTICS
  };

  combat.abilities = function () {
    const d = SW.game.data;
    if (!d) return [];
    const list = [];
    const unlocked = d.progression.abilities.slice();
    SW.data.progress.skills.forEach(function (skill) {
      if (skill.effects && skill.effects.ability && SW.game.derived.skillRank(skill.id) > 0) {
        unlocked.push(skill.effects.ability);
      }
    });
    unlocked.forEach(function (id) {
      if (ABILITIES[id] && list.indexOf(id) < 0) list.push(id);
    });
    return list;
  };

  combat.active = function () { return !!combat.state && !combat.state.finished; };

  combat.start = function (enemyId, options) {
    options = options || {};
    const def = SW.data.world.enemy(enemyId);
    if (!def) return { ok: false, reason: 'Противник не найден.' };
    const d = SW.game.data;
    if (!d) return { ok: false, reason: 'Нет персонажа.' };
    const player = SW.game.derived.combatStats();
    if (player.hp <= 0) return { ok: false, reason: 'Вы без сознания. Восстановите здоровье.' };

    const levelDiff = Math.max(0, d.progression.level - def.level);
    const scale = 1 + Math.min(levelDiff, 6) * 0.06;
    const enemy = {
      id: def.id,
      name: def.name,
      cls: def.cls,
      level: def.level,
      hpMax: Math.round(def.hp * scale),
      hp: Math.round(def.hp * scale),
      energyMax: def.energy,
      energy: def.energy,
      atk: Math.round(def.atk * scale),
      def: def.def,
      speed: def.speed,
      xp: Math.round(def.xp * scale),
      credits: Math.round(def.credits * scale),
      drops: def.drops,
      abilities: def.abilities.slice(),
      boss: !!def.boss,
      desc: def.desc,
      cooldowns: {},
      statuses: {}
    };

    const firstStrike = Math.random() < SW.game.derived.skillEffect('firstStrike');
    combat.state = {
      enemy: enemy,
      round: 1,
      log: [],
      turn: firstStrike ? 'player' : 'enemy',
      tactic: 'balanced',
      blockStance: false,
      dodgeStance: false,
      barrier: 0,
      cooldowns: {},
      playerStatuses: {},
      finished: false,
      result: null,
      rewards: null,
      options: options,
      startedAt: U.now()
    };

    combat.log('Бой начался: ' + enemy.name + ' (ур. ' + enemy.level + ').', 'system');
    if (firstStrike) combat.log('Вы действуете первым!', 'good');
    SW.game.changed('combat-start');
    if (combat.state.turn === 'enemy') setTimeout(function () { combat.enemyTurn(); }, 650);
    return { ok: true };
  };

  combat.log = function (text, kind) {
    if (!combat.state) return;
    combat.state.log.push({ text: text, kind: kind || '', at: U.now() });
    if (combat.state.log.length > 40) combat.state.log.shift();
  };

  function mitigation(defense) {
    return 100 / (100 + Math.max(0, defense));
  }

  function playerDamage() {
    const s = SW.game.derived.combatStats();
    const tactic = TACTICS[combat.state.tactic] || TACTICS.balanced;
    return { stats: s, tactic: tactic };
  }

  function dealToEnemy(base, pierce, critChance, label) {
    const state = combat.state;
    const enemy = state.enemy;
    const variance = 0.9 + Math.random() * 0.2;
    const crit = Math.random() < critChance;
    const effDef = enemy.def * (1 - U.clamp(pierce, 0, 0.95));
    let damage = base * variance * mitigation(effDef);
    if (crit) damage *= 1.6;
    damage = Math.max(1, Math.round(damage));
    enemy.hp = Math.max(0, enemy.hp - damage);
    combat.log(label + ': ' + damage + (crit ? ' (крит!)' : ''), crit ? 'crit' : 'hit');
    return damage;
  }

  combat.playerAttack = function () {
    if (!combat.active() || combat.state.turn !== 'player') return { ok: false };
    const p = playerDamage();
    const base = p.stats.damage * 0.7 + p.stats.attack * 0.35;
    dealToEnemy(base * p.tactic.damage, p.stats.pierce, p.stats.crit, 'Атака');
    finishPlayerTurn(2);
    return { ok: true };
  };

  combat.playerHeavy = function () {
    if (!combat.active() || combat.state.turn !== 'player') return { ok: false };
    const p = playerDamage();
    if (Math.random() < 0.12) {
      combat.log('Тяжёлый удар промахнулся.', 'bad');
      finishPlayerTurn(2);
      return { ok: true };
    }
    const base = (p.stats.damage * 1.1 + p.stats.attack * 0.5) * 1.6;
    dealToEnemy(base * p.tactic.damage, p.stats.pierce, p.stats.crit + 0.05, 'Тяжёлый удар');
    finishPlayerTurn(2);
    return { ok: true };
  };

  combat.playerBlock = function () {
    if (!combat.active() || combat.state.turn !== 'player') return { ok: false };
    combat.state.blockStance = true;
    const p = SW.game.derived.combatStats();
    const regen = 4 + p.energyRegen;
    SW.game.heal(0, regen);
    combat.log('Блок. Восстановлено ' + regen + ' энергии.', 'good');
    finishPlayerTurn(1);
    return { ok: true };
  };

  combat.playerDodge = function () {
    if (!combat.active() || combat.state.turn !== 'player') return { ok: false };
    const d = SW.game.data;
    if (d.vitals.energy < 6) return { ok: false, reason: 'Не хватает энергии.' };
    SW.game.heal(0, -6);
    combat.state.dodgeStance = true;
    combat.log('Уклонение: следующий удар врага будет промахом.', 'good');
    finishPlayerTurn(1);
    return { ok: true };
  };

  combat.playerAbility = function (abilityId) {
    if (!combat.active() || combat.state.turn !== 'player') return { ok: false };
    const ability = ABILITIES[abilityId];
    if (!ability) return { ok: false, reason: 'Способность не найдена.' };
    if (combat.abilities().indexOf(abilityId) < 0) return { ok: false, reason: 'Способность не изучена.' };
    const state = combat.state;
    const d = SW.game.data;
    if ((state.cooldowns[abilityId] || 0) > 0) return { ok: false, reason: 'Способность восстанавливается.' };
    if (d.vitals.energy < ability.cost) return { ok: false, reason: 'Не хватает энергии.' };

    SW.game.heal(0, -ability.cost);
    state.cooldowns[abilityId] = ability.cd;
    const p = playerDamage();

    if (ability.heal) {
      const heal = Math.round(p.stats.hpMax * ability.heal);
      SW.game.heal(heal, 0);
      combat.log(ability.name + ': восстановлено ' + heal + ' здоровья.', 'good');
    } else if (ability.barrier) {
      state.barrier = ability.barrier;
      combat.log(ability.name + ': следующий урон снижен на ' + Math.round(ability.barrier * 100) + '%.', 'good');
    } else {
      const base = (p.stats.damage * 0.8 + p.stats.attack * 0.4) * ability.mult;
      const hits = ability.hits || 1;
      for (let i = 0; i < hits; i++) {
        dealToEnemy(base * p.tactic.damage, p.stats.pierce + (ability.pierce || 0), p.stats.crit, ability.name + (hits > 1 ? ' (' + (i + 1) + ')' : ''));
        if (state.enemy.hp <= 0) break;
      }
      if (ability.stun) state.enemy.statuses.stun = true;
    }
    finishPlayerTurn(1);
    return { ok: true };
  };

  combat.playerItem = function (uid) {
    if (!combat.active() || combat.state.turn !== 'player') return { ok: false };
    const entry = SW.game.inventory.entry(uid);
    if (!entry) return { ok: false, reason: 'Предмет не найден.' };
    const item = SW.data.item(entry.id);
    if (!item || item.cat !== 'consumable') return { ok: false, reason: 'Это не расходник.' };
    if (!SW.game.inventory.use(uid)) return { ok: false, reason: 'Не удалось использовать.' };
    combat.log('Использовано: ' + item.name, 'good');
    finishPlayerTurn(1);
    return { ok: true };
  };

  combat.setTactic = function (tactic) {
    if (!combat.state || !TACTICS[tactic]) return;
    combat.state.tactic = tactic;
    combat.log('Тактика: ' + TACTICS[tactic].name + '.', 'system');
    SW.game.changed('combat-tactic');
  };

  combat.flee = function () {
    if (!combat.active() || combat.state.turn !== 'player') return { ok: false };
    if (combat.state.enemy.boss) {
      combat.log('Босса нельзя избежать.', 'bad');
      return { ok: false, reason: 'Босса нельзя избежать.' };
    }
    if (Math.random() < 0.55) {
      combat.log('Вы отступили.', 'system');
      combat.state.finished = true;
      combat.state.result = 'flee';
      SW.game.changed('combat-end');
      SW.events.emit('combat:end', { result: 'flee' });
      return { ok: true, fled: true };
    }
    combat.log('Отступление не удалось!', 'bad');
    finishPlayerTurn(1);
    return { ok: true, fled: false };
  };

  function finishPlayerTurn(energyRegen) {
    const state = combat.state;
    if (!state) return;
    if (state.enemy.hp <= 0) return victory();
    const regen = (energyRegen || 0) + SW.game.derived.combatStats().energyRegen;
    if (regen > 0) SW.game.heal(0, regen);
    state.turn = 'enemy';
    SW.game.changed('combat-turn');
    setTimeout(function () { combat.enemyTurn(); }, 620);
  }

  function enemyChooseAbility() {
    const state = combat.state;
    const enemy = state.enemy;
    const hpRatio = enemy.hp / enemy.hpMax;
    const ready = enemy.abilities.filter(function (id) {
      const ability = SW.data.world.enemyAbilities[id];
      if (!ability) return false;
      if ((enemy.cooldowns[id] || 0) > 0) return false;
      if (enemy.energy < (ability.cost || 0)) return false;
      return true;
    });
    if (hpRatio < 0.35 && ready.indexOf('heal') > -1) return 'heal';
    if (hpRatio < 0.6 && ready.indexOf('shield') > -1 && Math.random() < 0.4) return 'shield';
    const offensive = ready.filter(function (id) {
      const a = SW.data.world.enemyAbilities[id];
      return a && a.power > 0;
    });
    if (offensive.length && Math.random() < 0.75) return U.pick(offensive);
    return 'slash';
  }

  combat.enemyTurn = function () {
    const state = combat.state;
    if (!state || state.finished || state.turn !== 'enemy') return;
    const enemy = state.enemy;

    /* Poison on enemy. */
    if (enemy.statuses.poison > 0) {
      const tick = Math.max(1, Math.round(enemy.hpMax * 0.05));
      enemy.hp = Math.max(0, enemy.hp - tick);
      enemy.statuses.poison--;
      combat.log('Яд наносит ' + tick + ' урона противнику.', 'good');
      if (enemy.hp <= 0) return victory();
    }

    if (enemy.statuses.stun) {
      enemy.statuses.stun = false;
      combat.log(enemy.name + ' оглушён и пропускает ход.', 'good');
      endEnemyTurn();
      return;
    }

    const abilityId = enemyChooseAbility();
    const ability = SW.data.world.enemyAbilities[abilityId] || SW.data.world.enemyAbilities.slash;
    enemy.cooldowns[abilityId] = ability.cd || 0;
    enemy.energy = Math.max(0, enemy.energy - (ability.cost || 0));

    if (ability.heal) {
      const heal = Math.round(enemy.hpMax * ability.heal);
      enemy.hp = Math.min(enemy.hpMax, enemy.hp + heal);
      combat.log(enemy.name + ' использует «' + ability.name + '» и восстанавливает ' + heal + ' HP.', 'bad');
      endEnemyTurn();
      return;
    }
    if (ability.block) {
      enemy.statuses.block = ability.block;
      combat.log(enemy.name + ' поднимает щит.', 'bad');
      endEnemyTurn();
      return;
    }

    const p = SW.game.derived.combatStats();
    const tactic = TACTICS[state.tactic] || TACTICS.balanced;
    const hits = ability.hits || 1;
    let totalDamage = 0;
    let dodged = false;

    for (let i = 0; i < hits; i++) {
      let dodgeChance = p.dodge + (p.hp < p.hpMax * 0.3 ? SW.game.derived.skillEffect('lowHpDodge') : 0);
      if (state.dodgeStance && i === 0) {
        dodged = true;
        state.dodgeStance = false;
        continue;
      }
      if (Math.random() < dodgeChance) {
        dodged = true;
        continue;
      }
      const variance = 0.9 + Math.random() * 0.2;
      const effDef = p.defense * tactic.defense * (1 - (ability.pierce || 0) / 100);
      let damage = enemy.atk * ability.power * variance * mitigation(effDef);
      if (state.blockStance) damage *= (1 - p.block * 0.75);
      if (state.barrier > 0) {
        damage *= (1 - state.barrier);
        state.barrier = 0;
      }
      damage *= (1 + p.damageTaken);
      damage = Math.max(1, Math.round(damage));
      totalDamage += damage;
    }

    if (totalDamage > 0) {
      const d = SW.game.data;
      d.vitals.hp = Math.max(0, d.vitals.hp - totalDamage);
      combat.log(enemy.name + ' использует «' + ability.name + '»: ' + totalDamage + ' урона.', 'bad');
    }
    if (dodged) combat.log('Вы уклонились от части атак.', 'good');
    if (ability.effect === 'poison' && totalDamage > 0) {
      state.playerStatuses.poison = 2;
      combat.log('Вы отравлены!', 'bad');
    }
    state.blockStance = false;
    endEnemyTurn();
  };

  function endEnemyTurn() {
    const state = combat.state;
    if (!state || state.finished) return;
    Object.keys(state.cooldowns).forEach(function (id) {
      state.cooldowns[id] = Math.max(0, (state.cooldowns[id] || 0) - 1);
    });
    Object.keys(state.enemy.cooldowns).forEach(function (id) {
      state.enemy.cooldowns[id] = Math.max(0, (state.enemy.cooldowns[id] || 0) - 1);
    });
    if (state.playerStatuses.poison > 0) {
      const tick = Math.max(1, Math.round(SW.game.derived.player().hpMax * 0.04));
      SW.game.data.vitals.hp = Math.max(0, SW.game.data.vitals.hp - tick);
      state.playerStatuses.poison--;
      combat.log('Яд наносит ' + tick + ' урона вам.', 'bad');
    }
    state.enemy.energy = Math.min(state.enemy.energyMax, state.enemy.energy + 4);

    if (SW.game.data.vitals.hp <= 0) return defeat();
    state.turn = 'player';
    state.round++;
    SW.game.changed('combat-player-turn');
  }

  function victory() {
    const state = combat.state;
    if (!state || state.finished) return;
    state.finished = true;
    state.result = 'victory';
    const enemy = state.enemy;
    const rewards = { xp: enemy.xp, credits: enemy.credits, items: [] };

    SW.game.addXp(enemy.xp);
    SW.game.addCredits(enemy.credits, 'Победа: ' + enemy.name);
    (enemy.drops || []).forEach(function (drop) {
      if (Math.random() <= drop.chance) {
        const qty = drop.qty || 1;
        if (SW.game.inventory.add(drop.id, qty, { silent: true })) {
          rewards.items.push({ id: drop.id, qty: qty });
        }
      }
    });

    SW.game.recordBattle(true, enemy.id, enemy.boss);
    SW.game.quests.progress('kill', enemy.id, 1);
    state.rewards = rewards;
    combat.log('Победа! Опыт: +' + rewards.xp + ', кредиты: +' + rewards.credits, 'good');
    SW.game.changed('combat-victory');
    SW.game.save.saveNow('combat-victory');
    SW.events.emit('combat:end', { result: 'victory', enemy: enemy, rewards: rewards });
  }

  function defeat() {
    const state = combat.state;
    if (!state || state.finished) return;
    state.finished = true;
    state.result = 'defeat';
    const d = SW.game.data;
    const lost = Math.min(d.player.credits, Math.round(d.player.credits * 0.1));
    d.player.credits -= lost;
    d.vitals.hp = Math.max(1, Math.round(SW.game.derived.player().hpMax * 0.35));
    d.vitals.energy = Math.max(0, Math.round(SW.game.derived.player().energyMax * 0.4));
    state.rewards = { lost: lost };
    SW.game.recordBattle(false, state.enemy.id, state.enemy.boss);
    combat.log('Поражение. Потеряно ' + lost + ' кредитов. Вы очнулись на безопасной орбите.', 'bad');
    SW.game.changed('combat-defeat');
    SW.game.save.saveNow('combat-defeat');
    SW.events.emit('combat:end', { result: 'defeat', enemy: state.enemy });
  }

  combat.close = function () {
    combat.state = null;
    SW.game.changed('combat-close');
  };

  combat.preview = function (enemyId) {
    const def = SW.data.world.enemy(enemyId);
    if (!def) return null;
    const d = SW.game.data;
    const levelDiff = Math.max(0, (d ? d.progression.level : 1) - def.level);
    const scale = 1 + Math.min(levelDiff, 6) * 0.06;
    return Object.assign({}, def, {
      hpMax: Math.round(def.hp * scale),
      atk: Math.round(def.atk * scale),
      xp: Math.round(def.xp * scale),
      credits: Math.round(def.credits * scale)
    });
  };
})();
