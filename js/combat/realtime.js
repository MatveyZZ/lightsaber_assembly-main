'use strict';
/*
 * SABER WORKSHOP — real-time duel engine.
 *
 * Owns the game loop, the arena state and the canvas renderer. Everything
 * gameplay-related (physics, AI, abilities, rewards) lives in its own module,
 * so this file only orchestrates and draws.
 */
(function () {
  const SW = window.SW;
  const P = SW.combatPhysics;
  const RT = SW.combatRealtime = SW.combatRealtime || {};

  const STEP = 1 / 120;
  const MAX_FRAME = 0.1;
  const MAX_SUBSTEPS = 5;
  const HUD_INTERVAL = 0.1;

  let session = null;

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  /* Swing directions are classified in English; the log is in Russian. */
  const SWING_LABELS = {
    circle: 'круговой',
    down: 'сверху вниз',
    up: 'снизу вверх',
    right: 'направо',
    left: 'налево',
    diagonal: 'наискось',
    slash: 'скользящий'
  };

  function swingLabel(kind) {
    return SWING_LABELS[kind] || 'удар';
  }
  function nowMs() {
    if (typeof performance !== 'undefined' && performance.now) return performance.now();
    return Date.now();
  }

  function loadImage(src) {
    if (typeof window.Image !== 'function') return null;
    const img = new window.Image();
    img.src = src;
    return img;
  }

  /* ---------- State ---------- */

  /* Этап 5: создание противника вынесено, чтобы группа врагов могла
     подставлять следующего бойца без пересборки всего боя. */
  function makeEnemy(def, scale) {
    const enemyHpMax = Math.round(def.hp * scale);
    const fighter = P.createFighter({
      id: def.id, side: -1, x: 660,
      hp: enemyHpMax, hpMax: enemyHpMax,
      energy: def.energy, energyMax: def.energy,
      energyRegen: 5,
      params: P.makeParams({ speed: def.speed, agility: Math.round(def.speed), stability: 50 + def.def * 3, strength: 6 })
    });
    /* Combat metadata lives on the fighter so abilities and AI can read it. */
    Object.assign(fighter, {
      name: def.name,
      cls: def.cls,
      level: def.level,
      boss: !!def.boss,
      desc: def.desc,
      atk: Math.round(def.atk * scale),
      baseAtk: Math.round(def.atk * scale),
      def: def.def,
      speed: def.speed,
      baseSpeed: def.speed,
      xp: Math.round(def.xp * scale),
      credits: Math.round(def.credits * scale),
      drops: def.drops || [],
      abilities: (def.abilities || ['slash']).slice()
    });
    return fighter;
  }

  function makeAI(def, fighter, playerLevel, options) {
    return SW.combatAI.create({
      def: def,
      fighter: fighter,
      playerLevel: playerLevel,
      rng: SW.combatAI.mulberry(options.seed != null ? options.seed : (def.id.length * 7919 + 13)),
      debug: !!options.debug
    });
  }

  function buildState(enemyId, options) {
    const def = SW.data.world.enemy(enemyId);
    const d = SW.game.data;
    const stats = SW.game.derived.combatStats();
    const levelDiff = Math.max(0, d.progression.level - def.level);
    /* Этап 7: масштаб волны в режиме выживания. */
    const scale = (options.waveScale || 1) * (1 + Math.min(levelDiff, 6) * 0.06);
    const strength = d.progression.stats.strength || 5;
    const agility = d.progression.stats.agility || 5;

    const player = P.createFighter({
      id: 'player', side: 1, x: 300,
      hp: stats.hp, hpMax: stats.hpMax,
      energy: stats.energy, energyMax: stats.energyMax,
      energyRegen: stats.energyRegen,
      params: P.makeParams({ speed: stats.speed, agility: agility, stability: stats.stability, strength: strength })
    });
    player.energy = d.vitals.energy;

    const enemyFighter = makeEnemy(def, scale);
    const ai = makeAI(def, enemyFighter, d.progression.level, options);

    /* Этап 5: стойка, очередь группы, спутник, фазы босса. */
    const stanceId = SW.combatStances && options.stance && SW.combatStances.get(options.stance)
      ? options.stance : SW.combatStances.defaultId;
    const queue = (def.group || options.group || []).slice(1);
    const companion = SW.game.story && SW.game.story.activeCompanion ? SW.game.story.activeCompanion() : null;

    const state = {
      id: 'battle-' + Date.now().toString(36),
      enemyId: def.id,
      def: def,
      enemy: enemyFighter,
      player: player,
      stats: stats,
      ai: ai,
      phase: 'intro',
      time: 0,
      introT: 0,
      cooldowns: {},
      casting: null,
      barrier: 0,
      blocking: false,
      log: [],
      events: [],
      rewards: null,
      settled: false,
      options: options,
      startedAt: Date.now(),
      hudT: 0,
      enemyAbilityT: 1.2,
      poisonT: 0.5,
      clashes: 0,
      abilitiesUsed: 0,
      lastLog: '',
      stanceId: stanceId,
      queue: queue,
      companion: companion,
      companionT: 5,
      bossPhase: 0,
      defeated: 0
    };

    state.log.push({ text: 'Бой начался: ' + def.name + ' (ур. ' + def.level + ').', kind: 'system', at: 0 });
    if (queue.length) {
      state.log.push({ text: 'Групповой бой: противников — ' + (queue.length + 1) + '.', kind: 'system', at: 0 });
    }
    if (companion) {
      state.log.push({ text: 'Спутник в бою: ' + companion.name + '.', kind: 'good', at: 0 });
    }
    return state;
  }

  /* ---------- Helpers exposed to abilities ---------- */

  function mitigation(defense) {
    return 100 / (100 + Math.max(0, defense));
  }

  /* Этап 5: активная стойка игрока. */
  function stanceOf(s) {
    if (!SW.combatStances) return { damageMult: 1, defenseMult: 1, blockBonus: 0, regenBonus: 0 };
    return SW.combatStances.get(s.stanceId);
  }

  function logLine(text, kind) {
    if (!session) return;
    const s = session.state;
    s.log.push({ text: text, kind: kind || '', at: s.time });
    if (s.log.length > 40) s.log.shift();
  }

  function damageEnemy(mult, opts) {
    opts = opts || {};
    const s = session.state;
    if (!s || s.enemy.dead) return 0;
    const stats = s.stats;
    const tip = P.tipSpeed(s.player);
    const ref = 900 + stats.speed * 10;
    const swing = opts.flat ? 1 : clamp(tip / ref, 0.25, 1.8);
    const strength = 1 + (((SW.game.data.progression.stats.strength || 5) - 5) * 0.015);
    const crit = Math.random() < stats.crit;
    const pierce = clamp((stats.pierce || 0) + (opts.pierce || 0), 0, 0.95);
    const variance = 0.9 + Math.random() * 0.2;
    let raw = stats.damage * swing * (mult || 1) * strength * stanceOf(s).damageMult;
    if (crit) raw *= 1.6;
    let damage = raw * variance * mitigation(s.enemy.def * (1 - pierce));
    damage = Math.max(1, Math.round(damage));

    s.enemy.hp = Math.max(0, s.enemy.hp - damage);
    s.enemy.hitFlash = 0.18;
    if (session.fx) {
      session.fx.spawnFloat(s.enemy.x, s.enemy.y - 150, String(damage), crit ? 'crit' : 'hit');
      session.fx.spawnSparks(s.enemy.x, s.enemy.y - 110, crit ? 22 : 12, 190, 1.1);
      session.fx.kick(crit ? 7 : 3);
    }
    if (session.audio) session.audio.hit(crit ? 'crit' : 'enemy');
    if (opts.label) logLine(opts.label + ': ' + damage + (crit ? ' (крит!)' : ''), crit ? 'crit' : 'hit');
    if (s.enemy.hp <= 0) finish('victory');
    return damage;
  }

  function damagePlayer(amount, opts) {
    opts = opts || {};
    const s = session.state;
    if (!s || s.phase !== 'duel') return 0;
    const d = SW.game.data;
    let damage = Math.max(1, Math.round(amount));

    if (s.player.barrier > 0) damage *= 0.55;
    const stance = stanceOf(s);
    if (s.blocking) damage *= (1 - ((s.stats.block || 0) + stance.blockBonus) * 0.6);
    damage *= (1 + (s.stats.damageTaken || 0)) * stance.defenseMult;
    damage = Math.max(1, Math.round(damage));

    s.player.hp = Math.max(0, s.player.hp - damage);
    d.vitals.hp = s.player.hp;
    s.player.hitFlash = 0.2;
    if (session.fx) {
      session.fx.spawnFloat(s.player.x, s.player.y - 150, String(damage), 'player');
      session.fx.spawnSparks(s.player.x, s.player.y - 110, 10, 350, 1);
      session.fx.kick(4);
      session.fx.flashScreen(0.5);
    }
    if (session.audio) session.audio.hit('player');
    if (opts.label) logLine(opts.label + ': ' + damage + ' урона', 'bad');
    if (s.player.hp <= 0) finish('defeat');
    return damage;
  }

  function healPlayer(amount) {
    const s = session.state;
    if (!s) return 0;
    const before = s.player.hp;
    s.player.hp = Math.min(s.player.hpMax, s.player.hp + amount);
    SW.game.data.vitals.hp = s.player.hp;
    return Math.round(s.player.hp - before);
  }

  /* ---------- Enemy abilities ---------- */

  function enemyAbilityReady(s, id) {
    const meta = SW.data.world.enemyAbilities[id];
    if (!meta) return false;
    if ((s.enemy.cooldowns[id] || 0) > 0) return false;
    if (s.enemy.energy < (meta.cost || 0)) return false;
    return true;
  }

  function tryEnemyAbility(s, dt) {
    s.enemyAbilityT -= dt;
    if (s.enemyAbilityT > 0) return;
    s.enemyAbilityT = 0.9 + Math.random() * 1.1;

    const hpRatio = s.enemy.hp / s.enemy.hpMax;
    const list = s.enemy.abilities.filter(function (id) {
      /* Basic melee is handled by the AI blade, never as a "special". */
      return id !== 'slash' && enemyAbilityReady(s, id);
    });
    if (!list.length) return;

    let pick = null;
    if (hpRatio < 0.35 && list.indexOf('heal') > -1) pick = 'heal';
    else if (hpRatio < 0.6 && list.indexOf('shield') > -1 && Math.random() < 0.4) pick = 'shield';
    else {
      const offensive = list.filter(function (id) {
        const meta = SW.data.world.enemyAbilities[id];
        return meta && meta.power > 0;
      });
      if (offensive.length && Math.random() < 0.5) pick = offensive[Math.floor(Math.random() * offensive.length)];
    }
    if (!pick) return;

    const meta = SW.data.world.enemyAbilities[pick];
    s.enemy.energy = Math.max(0, s.enemy.energy - (meta.cost || 0));
    s.enemy.cooldowns[pick] = meta.cd || 1;

    /* Этап 5: телеграф дальнобойных атак — игрок видит угрозу заранее. */
    if (meta.telegraph) {
      logLine(s.enemy.name + ' целится: «' + meta.name + '»!', 'bad');
      if (session.fx) session.fx.spawnRing(s.enemy.x, s.enemy.y - 110, 220, 350, 0.5, 3);
    }

    if (meta.heal) {
      const heal = Math.round(s.enemy.hpMax * meta.heal);
      s.enemy.hp = Math.min(s.enemy.hpMax, s.enemy.hp + heal);
      if (session.fx) session.fx.spawnFloat(s.enemy.x, s.enemy.y - 160, '+' + heal, 'heal');
      logLine(s.enemy.name + ' использует «' + meta.name + '» и восстанавливает ' + heal + ' HP.', 'bad');
      return;
    }
    if (meta.block) {
      s.enemy.statuses.shield = 2.2;
      s.ai.state = 'defend';
      s.ai.stateT = 0;
      logLine(s.enemy.name + ' поднимает щит.', 'bad');
      return;
    }

    /* Offensive abilities resolve through the normal damage formula. */
    const power = meta.power || 1;
    const mult = 1 + (s.def.level - 1) * 0.01;
    const amount = s.enemy.atk * power * mult * (0.9 + Math.random() * 0.2) * mitigation(s.stats.defense * (1 - (meta.pierce || 0) / 100));
    const hits = meta.hits || 1;
    let total = 0;
    for (let i = 0; i < hits; i++) {
      if (Math.random() < s.stats.dodge) continue;
      total += damagePlayer(amount, { label: '' });
      if (s.phase !== 'duel') break;
    }
    if (total > 0) logLine(s.enemy.name + ' использует «' + meta.name + '»: ' + total + ' урона.', 'bad');
    else logLine('Вы уклонились от «' + meta.name + '».', 'good');

    if (meta.effect === 'poison' && total > 0) {
      s.player.poison = 2;
      logLine('Вы отравлены!', 'bad');
    }
    /* Этап 5: силовой толчок — оглушение вместо яда. */
    if (meta.effect === 'push' && total > 0) {
      s.player.stagger = Math.max(s.player.stagger, 0.5);
      logLine('Толчок Силой сбивает вас с ног!', 'bad');
    }
    if (meta.drain && total > 0) {
      s.enemy.hp = Math.min(s.enemy.hpMax, s.enemy.hp + Math.round(total * meta.drain));
    }
    if (session.fx) {
      session.fx.spawnRing(s.player.x, s.player.y - 110, 320, 120, 0.4, 4);
      session.fx.kick(4);
    }
  }

  /* ---------- Resolution ---------- */

  /* Этап 5: фазы боссов — пороги HP меняют характеристики и телеграфируют. */
  function checkBossPhase(s) {
    if (!s.def.boss || !s.def.phases || !s.def.phases.length) return;
    const ratio = s.enemy.hp / s.enemy.hpMax;
    while (s.bossPhase < s.def.phases.length && ratio <= s.def.phases[s.bossPhase].at) {
      const phase = s.def.phases[s.bossPhase];
      s.bossPhase++;
      s.enemy.atk = Math.round(s.enemy.baseAtk * phase.atkMult);
      s.enemy.speed = Math.round(s.enemy.baseSpeed * phase.speedMult);
      s.enemy.params.speed = s.enemy.speed;
      logLine('Фаза босса «' + phase.name + '»: ' + phase.telegraph, 'bad');
      if (session.fx) {
        session.fx.spawnRing(s.enemy.x, s.enemy.y - 110, 320, 350, 0.7, 5);
        session.fx.flashScreen(0.6);
        session.fx.kick(6);
      }
      if (session.audio) session.audio.hit('crit');
    }
  }

  /* Этап 5: поддержка спутника — периодические действия, не отнимающие
     управление у игрока. Силы и типы описаны в SW.data.story.companions. */
  function companionSupport(s, dt) {
    if (!s.companion) return;
    s.companionT -= dt;
    if (s.companionT > 0) return;
    s.companionT = 6 + Math.random() * 3;
    const support = s.companion.combat || {};
    const power = support.power || 5;
    if (support.support === 'shield') {
      s.player.barrier = Math.max(s.player.barrier, 2.5);
      logLine(s.companion.name + ' восстанавливает щит.', 'good');
    } else if (support.support === 'strike') {
      if (!s.enemy.dead) damageEnemy(0.55, { label: s.companion.name + ' стреляет', flat: true });
    } else if (support.support === 'control') {
      if (!s.enemy.dead) {
        s.enemy.stagger = Math.max(s.enemy.stagger, 0.7);
        if (s.ai && s.ai.notifyStagger) s.ai.notifyStagger(0.7);
        logLine(s.companion.name + ' оглушает противника импульсом Силы.', 'good');
      }
    } else if (support.support === 'heal') {
      const healed = healPlayer(Math.round(power * 1.5));
      if (healed > 0) logLine(s.companion.name + ' лечит вас: +' + healed + ' HP.', 'good');
    }
  }

  function finish(kind) {
    const s = session && session.state;
    if (!s || s.phase === 'victory' || s.phase === 'defeat' || s.phase === 'flee') return;
    s.phase = kind;
    s.endedAt = s.time;
    s.player.swingPhase = 'none';
    s.player.blocking = false;
    s.blocking = false;
    if (session.audio) session.audio.hum(false);
    if (kind === 'victory') {
      if (session.fx) session.fx.flashScreen(1);
      SW.combatRewards.settleVictory(s, s.def, logLine);
      s.defeated = (s.defeated || 0) + 1;
      /* Этап 5: групповой бой — на арену выходит следующий противник. */
      if (s.queue && s.queue.length) {
        const nextId = s.queue.shift();
        const nextDef = SW.data.world.enemy(nextId);
        if (nextDef) {
          const level = SW.game.data.progression.level;
          const scale = 1 + Math.min(Math.max(0, level - nextDef.level), 6) * 0.06;
          s.def = nextDef;
          s.enemyId = nextDef.id;
          s.enemy = makeEnemy(nextDef, scale);
          s.ai = makeAI(nextDef, s.enemy, level, s.options || {});
          s.phase = 'intro';
          s.introT = 0;
          s.bossPhase = 0;
          s.enemyAbilityT = 1.2;
          s.rewards = null;
          s.settled = false;
          logLine('Следующий противник: ' + nextDef.name + '!', 'system');
          pushHud(true);
          return;
        }
      }
      if (session.audio) session.audio.victory();
    } else if (kind === 'defeat') {
      SW.combatRewards.settleDefeat(s, s.def, logLine);
      if (session.audio) session.audio.defeat();
    }
    pushHud(true);
  }

  /* ---------- Step ---------- */

  function step(dt) {
    if (!session) return;
    const s = session.state;
    s.time += dt;

    P.stepTimers(s.player, dt);
    P.stepTimers(s.enemy, dt);

    if (s.player.barrier > 0) s.player.barrier = Math.max(0, s.player.barrier - dt);
    if (s.enemy.statuses.shield > 0) s.enemy.statuses.shield = Math.max(0, s.enemy.statuses.shield - dt);
    Object.keys(s.cooldowns).forEach(function (id) {
      s.cooldowns[id] = Math.max(0, (s.cooldowns[id] || 0) - dt);
    });
    Object.keys(s.enemy.cooldowns).forEach(function (id) {
      s.enemy.cooldowns[id] = Math.max(0, (s.enemy.cooldowns[id] || 0) - dt);
    });

    if (s.phase === 'intro') {
      s.introT += dt;
      s.player.targetAngle = s.player.guardAngle;
      P.stepHand(s.player, dt);
      P.stepAngle(s.player, dt);
      P.stepHand(s.enemy, dt);
      P.stepAngle(s.enemy, dt);
      if (s.introT > 0.9) s.phase = 'duel';
      return;
    }

    if (s.phase !== 'duel') {
      P.stepHand(s.player, dt);
      P.stepAngle(s.player, dt);
      P.stepHand(s.enemy, dt);
      P.stepAngle(s.enemy, dt);
      return;
    }

    /* Energy regeneration from derived stats; стойка «Поток» добавляет реген. */
    s.player.energy = Math.min(s.player.energyMax, s.player.energy + (1.4 + (s.stats.energyRegen || 0) + stanceOf(s).regenBonus) * dt);
    s.enemy.energy = Math.min(s.enemy.energyMax, s.enemy.energy + 2 * dt);

    /* Poison ticks a small amount of damage every half second. */
    if (s.player.poison > 0) {
      s.player.poison = Math.max(0, s.player.poison - dt);
      s.poisonT -= dt;
      if (s.poisonT <= 0) {
        s.poisonT = 0.5;
        damagePlayer(Math.max(1, s.player.hpMax * 0.012), { label: '' });
      }
    }

    /* Ability cast timer. */
    if (s.casting) {
      s.casting.t += dt;
      if (s.casting.t >= s.casting.total) {
        const id = s.casting.id;
        s.casting = null;
        SW.combatAbilities.resolve(s, id, abilityCtx());
      }
    }

    /* Player movement, swing and blade. */
    if (s.player.stagger <= 0 && !s.casting) {
      P.stepHand(s.player, dt);
      P.stepAngle(s.player, dt);
    } else {
      s.player.targetAngle = s.player.guardAngle;
      P.stepHand(s.player, dt);
      P.stepAngle(s.player, dt);
    }

    const toward = Math.atan2(s.enemy.y - 120 - s.player.hand.y, s.enemy.x - s.player.hand.x);
    P.stepSwing(s.player, dt, { towardAngle: toward });
    if (s.player.swingPhase !== 'none') s.playerMoved = true;

    /* Enemy AI. */
    s.ai.update(dt, { player: s.player });
    P.stepHand(s.enemy, dt);
    P.stepAngle(s.enemy, dt);
    P.stepMove(s.enemy, dt);
    s.enemy.blocking = s.enemy.statuses.shield > 0 || s.ai.state === 'defend';

    /* Blade against blade: sparks, recoil, parries, stagger. */
    const clash = P.resolveClash(s.player, s.enemy, dt);
    if (clash && clash.power > 0) {
      s.clashes++;
      const kind = P.clashKind(clash.power);
      const strong = kind === 'heavy' || kind === 'strong';
      if (session.fx) {
        session.fx.spawnSparks(clash.point.x, clash.point.y, strong ? 20 : 9, 190, strong ? 1.5 : 0.9);
        if (strong) session.fx.spawnRing(clash.point.x, clash.point.y, 190, 70, 0.3, 3);
        session.fx.kick(strong ? 6 : 2.5);
      }
      if (session.audio) session.audio.clash(kind);
      if (kind === 'strong' || kind === 'heavy') {
        /*
         * A heavy clash only interrupts a strike that was already committed.
         * Otherwise a player waving the saber around would stun-lock the AI.
         */
        const playerHeavier = s.player.mass >= s.enemy.mass;
        const victim = playerHeavier ? s.enemy : s.player;
        const committed = victim === s.enemy
          ? (s.ai.state === 'prepare' || s.ai.state === 'attack')
          : (s.player.swingPhase === 'windup' || s.player.swingPhase === 'active');
        if (committed && victim.stagger <= 0) {
          victim.stagger = kind === 'strong' ? 0.5 : 0.32;
          if (victim === s.enemy) s.ai.notifyStagger(victim.stagger);
        }
        if (s.casting) {
          SW.combatAbilities.interrupt(s);
          logLine('Способность прервана столкновением.', 'bad');
        }
      }
    }

    /* Enemy blade landing on the player. */
    if (s.enemy.stagger <= 0 && s.ai.state === 'attack' && s.player.invuln <= 0) {
      const hit = P.bladeHitsBody(s.enemy, s.player);
      if (hit) resolveEnemyHit(hit);
    }

    /* Player blade landing on the enemy. */
    if (s.player.swingPhase === 'active' && s.player.hitCooldown <= 0 && s.enemy.invuln <= 0) {
      const speed = P.tipSpeed(s.player);
      if (speed >= s.player.params.minHitSpeed) {
        const hit = P.bladeHitsBody(s.player, s.enemy);
        if (hit) {
          s.player.hitCooldown = s.player.params.hitCooldown;
          s.enemy.invuln = s.player.params.invuln;
          /* Blade speed is already folded into the damage formula. */
          const blocked = s.enemy.blocking;
          const mult = blocked ? 0.45 : 1;
          const amount = damageEnemy(mult, { label: 'Удар ' + swingLabel(s.player.swingKind) });
          if (session.fx) session.fx.spawnRing(hit.x, hit.y, 190, 54, 0.26, 3);
          if (blocked) {
            logLine(s.enemy.name + ' блокирует часть удара.', 'system');
            s.ai.notifyBlocked();
          }
          if (amount && s.casting) {
            SW.combatAbilities.interrupt(s);
          }
        }
      }
    }

    tryEnemyAbility(s, dt);
    checkBossPhase(s);
    companionSupport(s, dt);

    if (s.player.hp <= 0) finish('defeat');
    else if (s.enemy.hp <= 0) finish('victory');

    pushHud(false);
  }

  function resolveEnemyHit(hit) {
    const s = session.state;
    s.player.invuln = s.player.params.invuln;
    s.enemy.hitCooldown = s.enemy.params.hitCooldown;

    /* Parry: only in the guard sector, with a real cost and a cooldown. */
    const facing = Math.abs(P.angleDelta(s.player.angle, s.player.guardAngle)) < s.player.params.parryCone;
    const parryChance = (s.stats.block || 0) * 0.55;
    if (facing && s.blocking && Math.random() < parryChance && s.player.energy >= 4) {
      s.player.energy = Math.max(0, s.player.energy - 4);
      s.enemy.stagger = Math.max(s.enemy.stagger, 0.6);
      s.ai.notifyStagger(0.6);
      s.ai.notifyParry();
      if (session.fx) {
        session.fx.spawnSparks(hit.x, hit.y, 26, 190, 1.6);
        session.fx.spawnRing(hit.x, hit.y, 190, 90, 0.35, 4);
        session.fx.kick(5);
      }
      if (session.audio) session.audio.parry();
      logLine('Парирование! ' + s.enemy.name + ' теряет равновесие.', 'good');
      return;
    }

    const base = s.enemy.atk * (0.85 + Math.random() * 0.3);
    const damage = base * mitigation(s.stats.defense);
    damagePlayer(damage, { label: s.enemy.name });
    if (s.casting) {
      SW.combatAbilities.interrupt(s);
      logLine('Способность прервана ударом.', 'bad');
    }
    if (session.fx) session.fx.spawnRing(hit.x, hit.y, 350, 60, 0.3, 3);
  }

  function abilityCtx() {
    /* Colour map: abilities describe rings by colour, effects by hue. */
    const HUES = { '#5fe8ff': 190, '#8fd8ff': 200, '#ffe08a': 45, '#ffcf6b': 40 };
    return {
      damageEnemy: damageEnemy,
      damagePlayer: damagePlayer,
      healPlayer: healPlayer,
      log: logLine,
      ai: session ? session.state.ai : null,
      kick: function (v) { if (session.fx) session.fx.kick(v); },
      ring: function (x, y, radius, color, ttl, width) {
        if (!session || !session.fx) return;
        const hue = HUES[color] != null ? HUES[color] : 190;
        session.fx.spawnRing(x, y, hue, radius, ttl, width);
      },
      bolt: function (a, b) {
        if (session && session.fx) session.fx.spawnSparks(b.x, b.y - 120, 26, 55, 1.4);
        void a;
      },
      flash: function (v) { if (session.fx) session.fx.flashScreen(v); },
      spawnFloat: function (x, y, t, kind) { if (session.fx) session.fx.spawnFloat(x, y, t, kind); }
    };
  }

  /* ---------- Rendering ---------- */

  function drawBackground(ctx, w, h, s) {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#0a1428');
    grad.addColorStop(0.55, '#101d33');
    grad.addColorStop(1, '#070c18');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    if (session.bg && session.bg.complete && session.bg.naturalWidth) {
      ctx.globalAlpha = 0.5;
      ctx.drawImage(session.bg, 0, 0, w, h);
      ctx.globalAlpha = 1;
    }

    /* Arena floor. */
    const floor = ctx.createLinearGradient(0, h * 0.62, 0, h);
    floor.addColorStop(0, 'rgba(95,232,255,0.06)');
    floor.addColorStop(1, 'rgba(0,0,0,0.55)');
    ctx.fillStyle = floor;
    ctx.fillRect(0, h * 0.62, w, h * 0.38);

    ctx.strokeStyle = 'rgba(95,232,255,0.16)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 6; i++) {
      const y = h * 0.62 + (h * 0.38) * (i / 6);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    /* Boss phase aura. */
    if (s.def.boss) {
      const aura = ctx.createRadialGradient(w * 0.72, h * 0.55, 20, w * 0.72, h * 0.55, w * 0.34);
      aura.addColorStop(0, 'rgba(255,91,110,0.12)');
      aura.addColorStop(1, 'rgba(255,91,110,0)');
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, w, h);
    }
  }

  function drawShadow(ctx, f) {
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.beginPath();
    ctx.ellipse(f.x, f.y + 6, 52, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawFighter(ctx, f, image, hue, isPlayer) {
    drawShadow(ctx, f);
    const bodyH = 132;
    const bodyW = 78;
    const x = f.x - bodyW / 2;
    const y = f.y - bodyH;

    if (image && image.complete && image.naturalWidth) {
      ctx.save();
      ctx.globalAlpha = 0.95;
      ctx.drawImage(image, x, y, bodyW, bodyH);
      ctx.restore();
    } else {
      ctx.fillStyle = isPlayer ? 'rgba(95,232,255,0.35)' : 'rgba(255,91,110,0.35)';
      ctx.fillRect(x, y, bodyW, bodyH);
    }

    if (f.hitFlash > 0) {
      ctx.globalAlpha = f.hitFlash * 3;
      ctx.fillStyle = '#ff6b7d';
      ctx.fillRect(x, y, bodyW, bodyH);
      ctx.globalAlpha = 1;
    }

    /* Stance ring. */
    if (isPlayer && f.blocking) {
      ctx.strokeStyle = 'rgba(95,232,255,0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(f.x, f.y - 70, 62, Math.PI * 0.9, Math.PI * 2.1);
      ctx.stroke();
    }
    if (f.barrier > 0) {
      ctx.strokeStyle = 'rgba(95,232,255,0.5)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(f.x, f.y - 70, 78, 0, Math.PI * 2);
      ctx.stroke();
    }
    void hue;
  }

  function drawBlade(ctx, f, hue, intensity) {
    const base = P.bladeBase(f);
    const tip = P.bladeTip(f);
    const glow = f.chargeFlash > 0 ? 1.5 : 1;
    const core = Math.max(1, (f.stagger > 0 ? 0.5 : 1) * (intensity || 1));

    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'hsla(' + hue + ',100%,60%,' + (0.28 * core) + ')';
    ctx.lineWidth = 16 * glow;
    ctx.beginPath();
    ctx.moveTo(base.x, base.y);
    ctx.lineTo(tip.x, tip.y);
    ctx.stroke();

    ctx.strokeStyle = 'hsla(' + hue + ',100%,72%,' + (0.7 * core) + ')';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(base.x, base.y);
    ctx.lineTo(tip.x, tip.y);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,' + (0.95 * core) + ')';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(base.x, base.y);
    ctx.lineTo(tip.x, tip.y);
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';

    /* Hilt. */
    ctx.fillStyle = '#c8d6e6';
    ctx.fillRect(base.x - 4, base.y - 4, 8, 8);
  }

  /*
   * The arena keeps its 16:9 stage inside any canvas: the scene is letterboxed
   * and pointer coordinates use exactly the same mapping.
   */
  function fitCanvas(canvas) {
    const cw = canvas.width || 1;
    const ch = canvas.height || 1;
    const scale = Math.min(cw / P.ARENA_W, ch / P.ARENA_H);
    return {
      scale: scale,
      ox: (cw - P.ARENA_W * scale) / 2,
      oy: (ch - P.ARENA_H * scale) / 2,
      cw: cw,
      ch: ch
    };
  }

  function mapPoint(canvas, clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(
      (rect.width || P.ARENA_W) / P.ARENA_W,
      (rect.height || P.ARENA_H) / P.ARENA_H
    ) || 1;
    const ox = ((rect.width || P.ARENA_W) - P.ARENA_W * scale) / 2;
    const oy = ((rect.height || P.ARENA_H) - P.ARENA_H * scale) / 2;
    return {
      x: (clientX - rect.left - ox) / scale,
      y: (clientY - rect.top - oy) / scale
    };
  }

  function render() {
    if (!session || !session.ctx) return;
    const s = session.state;
    const canvas = session.canvas;
    const ctx = session.ctx;
    const w = P.ARENA_W;
    const h = P.ARENA_H;
    const vp = fitCanvas(canvas);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, vp.cw, vp.ch);
    /* Letterbox: the stage stays 16:9 and never stretches. */
    ctx.fillStyle = '#070c18';
    ctx.fillRect(0, 0, vp.cw, vp.ch);
    ctx.setTransform(vp.scale, 0, 0, vp.scale, vp.ox, vp.oy);
    ctx.clearRect(0, 0, w, h);

    if (session.fx && !session.fx.reduced) {
      ctx.save();
      ctx.translate(session.fx.shake.x, session.fx.shake.y);
    }

    drawBackground(ctx, w, h, s);

    /* Fighter sprites. */
    drawFighter(ctx, s.player, session.playerImg, s.stats.sword ? hueOf(s) : 190, true);
    drawFighter(ctx, s.enemy, session.enemyImg, 350, false);

    /* Enemy telegraph: a bright ring while it winds up. */
    if (s.ai.state === 'prepare') {
      ctx.strokeStyle = 'rgba(255,91,110,0.5)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(s.enemy.x, s.enemy.y - 70, 54 + Math.sin(s.time * 18) * 4, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (session.fx) {
      session.fx.updateTrails(1 / 60, s.player, s.enemy);
      session.fx.drawTrail(ctx, session.fx.trailA, hueOf(s));
      session.fx.drawTrail(ctx, session.fx.trailB, 350);
    }

    drawBlade(ctx, s.player, hueOf(s), s.player.swingPhase === 'active' ? 1.25 : 1);
    drawBlade(ctx, s.enemy, 350, s.ai.state === 'attack' ? 1.2 : 1);

    if (session.fx) {
      session.fx.drawSparks(ctx);
      session.fx.drawRings(ctx);
      session.fx.drawFloats(ctx);
    }

    if (session.fx && !session.fx.reduced) ctx.restore();
    if (session.fx) session.fx.drawFlash(ctx, w, h);
  }

  function hueOf(s) {
    const d = SW.game.data;
    const color = d && d.player && d.player.appearance ? Number(d.player.appearance.color) : 190;
    if (isFinite(color) && color >= 0 && color <= 360) return color;
    void s;
    return 190;
  }

  /* ---------- HUD ---------- */

  function pushHud(force) {
    if (!session || !session.state) return;
    const s = session.state;
    if (!force) {
      s.hudT += STEP;
      if (s.hudT < HUD_INTERVAL) return;
      s.hudT = 0;
    }
    if (typeof session.onUpdate === 'function') {
      try { session.onUpdate(snapshot(s)); } catch (e) { console.error('[SW arena hud]', e); }
    }
  }

  function snapshot(s) {
    s = s || (session && session.state);
    if (!s) return null;
    return {
      id: s.id,
      enemyId: s.enemyId,
      name: s.def.name,
      boss: !!s.def.boss,
      level: s.def.level,
      cls: s.def.cls,
      desc: s.def.desc,
      phase: s.phase,
      hp: Math.round(s.player.hp),
      hpMax: Math.round(s.player.hpMax),
      energy: Math.round(s.player.energy),
      energyMax: Math.round(s.player.energyMax),
      enemyHp: Math.round(s.enemy.hp),
      enemyHpMax: Math.round(s.enemy.hpMax),
      enemyEnergy: Math.round(s.enemy.energy),
      enemyEnergyMax: Math.round(s.enemy.energyMax),
      enemyState: s.ai.label(),
      enemyPhase: s.ai.phase,
      moved: !!s.playerMoved,
      clashes: s.clashes,
      blocking: s.blocking,
      barrier: s.player.barrier > 0,
      casting: s.casting ? { id: s.casting.id, t: s.casting.t, total: s.casting.total } : null,
      abilities: SW.combatAbilities.panel(s),
      log: s.log.slice(-6),
      rewards: s.rewards,
      time: s.time,
      settled: s.settled,
      /* Этап 5: стойка, спутник, группа, фазы босса. */
      stance: (function () {
        const st = stanceOf(s);
        return { id: st.id, name: st.name, desc: st.desc, color: st.color };
      })(),
      companion: s.companion ? {
        name: s.companion.name,
        support: (s.companion.combat || {}).support,
        desc: (s.companion.combat || {}).desc
      } : null,
      groupSize: s.queue ? s.queue.length + 1 : 1,
      defeated: s.defeated || 0,
      bossPhaseName: s.def.boss && s.def.phases && s.bossPhase > 0
        ? s.def.phases[s.bossPhase - 1].name : null
    };
  }

  /* ---------- Loop ---------- */

  function frame(ts) {
    if (!session) return;
    const s = session.state;
    if (s.phase === 'paused') {
      session.rafId = requestAnimationFrame(frame);
      return;
    }
    const last = session.lastTs == null ? ts : session.lastTs;
    session.lastTs = ts;
    let dt = (ts - last) / 1000;
    if (!isFinite(dt) || dt < 0) dt = 0;
    dt = Math.min(dt, MAX_FRAME);

    session.acc += dt;
    let steps = 0;
    while (session.acc >= STEP && steps < MAX_SUBSTEPS) {
      step(STEP);
      session.acc -= STEP;
      steps++;
    }
    if (steps === MAX_SUBSTEPS) session.acc = 0;

    if (session.fx) session.fx.update(dt);
    render();
    session.rafId = requestAnimationFrame(frame);
  }

  /* ---------- Public API ---------- */

  RT.start = function (enemyId, options) {
    options = options || {};
    RT.stop('restart');

    const def = SW.data.world.enemy(enemyId);
    if (!def) return { ok: false, reason: 'Противник не найден.' };
    const d = SW.game.data;
    if (!d) return { ok: false, reason: 'Нет персонажа.' };
    const stats = SW.game.derived.combatStats();
    if (stats.hp <= 0) return { ok: false, reason: 'Вы без сознания. Восстановите здоровье.' };

    const canvas = options.canvas || null;
    let ctx = null;
    if (canvas && typeof canvas.getContext === 'function') {
      try { ctx = canvas.getContext('2d'); } catch (e) { ctx = null; }
    }

    const reduced = !!(SW.settings && SW.settings.data && SW.settings.data.reducedMotion) ||
      (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    const state = buildState(enemyId, options);

    session = {
      state: state,
      canvas: canvas,
      ctx: ctx,
      fx: SW.combatEffects.create({ reduced: reduced }),
      audio: SW.audio || null,
      onUpdate: options.onUpdate || null,
      rafId: null,
      lastTs: null,
      acc: 0,
      input: null,
      detachResize: null,
      bg: loadImage('assets/game/bg/arena.webp'),
      playerImg: loadImage(SW.ui.portrait(d.player)),
      enemyImg: loadImage(SW.ui.enemySprite(def.id)),
      headless: !!options.headless
    };

    if (canvas) {
      RT.resize();
      if (typeof ResizeObserver === 'function') {
        try {
          const ro = new ResizeObserver(function () { RT.resize(); });
          ro.observe(canvas);
          session.detachResize = function () { ro.disconnect(); };
        } catch (e) { /* ignore */ }
      }
    }

    if (canvas) {
      session.input = attachInput(canvas);
    }

    if (SW.audio) {
      SW.audio.hum(true);
    }

    pushHud(true);
    if (!session.headless && typeof requestAnimationFrame === 'function') {
      session.rafId = requestAnimationFrame(frame);
    }
    return { ok: true, state: state };
  };

  /* The hilt stays within arm's reach of the fighter, so the body never
     ends up detached from the blade it is holding. */
  const HAND_REACH = 250;
  const SHOULDER_DY = -95;

  function aimAt(pt) {
    if (!session || session.state.phase !== 'duel') return;
    const s = session.state;
    const p = s.player;
    if (p.stagger > 0) return;

    const ox = p.x;
    const oy = p.y + SHOULDER_DY;
    let dx = pt.x - ox;
    let dy = pt.y - oy;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist > HAND_REACH) {
      const k = HAND_REACH / dist;
      dx *= k;
      dy *= k;
    }

    p.target.x = clamp(ox + dx, 40, P.ARENA_W - 40);
    p.target.y = clamp(oy + dy, 80, P.ARENA_H - 30);
    if (Math.abs(dx) + Math.abs(dy) > 8) p.targetAngle = Math.atan2(dy, dx);
  }

  function release() {
    if (!session) return;
    const p = session.state.player;
    p.targetAngle = p.guardAngle;
  }

  /* Pointer wiring lives here so a re-render can rebind the same session. */
  function attachInput(canvas) {
    return SW.combatInput.attach({
      canvas: canvas,
      toArena: function (clientX, clientY) { return mapPoint(canvas, clientX, clientY); },
      onDown: function (pt) { aimAt(pt); },
      onMove: function (pt) { aimAt(pt); },
      onUp: function () { release(); },
      onAbility: function (index) { RT.useAbilityAt(index); },
      onPause: function () { RT.togglePause(); },
      onBlock: function (on) { RT.setBlock(on); },
      onStance: function (id) { RT.setStance(id); }
    });
  }

  /* Reattach a freshly created canvas element to the running session. */
  RT.rebind = function (canvas) {
    if (!session) return false;
    if (session.input) session.input.detach();
    session.canvas = canvas;
    session.ctx = null;
    RT.resize();
    session.input = attachInput(canvas);
    return true;
  };

  RT.stop = function (reason) {
    if (!session) return;
    const s = session;
    session = null;
    if (s.rafId != null && typeof cancelAnimationFrame === 'function') {
      try { cancelAnimationFrame(s.rafId); } catch (e) { /* ignore */ }
    }
    if (s.input) s.input.detach();
    if (s.detachResize) s.detachResize();
    if (s.fx) s.fx.clear();
    if (SW.audio) SW.audio.hum(false);
    s.state = null;
    void reason;
  };

  RT.isRunning = function () { return !!session; };
  RT.state = function () { return session ? session.state : null; };
  RT.snapshot = function () { return session ? snapshot(session.state) : null; };

  RT.pause = function () {
    if (!session) return;
    if (session.state.phase === 'duel' || session.state.phase === 'intro') {
      session.state.pausedFrom = session.state.phase;
      session.state.phase = 'paused';
      pushHud(true);
    }
  };

  RT.resume = function () {
    if (!session) return;
    const s = session.state;
    if (s.phase !== 'paused') return;
    s.phase = s.pausedFrom || 'duel';
    s.pausedFrom = null;
    session.lastTs = null;
    pushHud(true);
  };

  RT.togglePause = function () {
    if (!session) return;
    if (session.state.phase === 'paused') RT.resume();
    else RT.pause();
  };

  RT.setBlock = function (on) {
    if (!session) return;
    const s = session.state;
    s.blocking = !!on && s.phase === 'duel' && s.player.stagger <= 0;
    s.player.blocking = s.blocking;
  };

  /* Этап 5: переключение боевой стойки (клавиши 1–3 или кнопки HUD). */
  RT.setStance = function (id) {
    if (!session || !SW.combatStances) return { ok: false, reason: 'Стойки недоступны.' };
    const s = session.state;
    if (s.phase !== 'duel' && s.phase !== 'intro') return { ok: false, reason: 'Сейчас нельзя.' };
    const stance = SW.combatStances.get(id);
    if (!stance) return { ok: false, reason: 'Стойка не найдена.' };
    if (s.stanceId === stance.id) return { ok: true, stance: stance, same: true };
    s.stanceId = stance.id;
    logLine('Стойка: ' + stance.name + '.', 'system');
    pushHud(true);
    return { ok: true, stance: stance };
  };

  RT.useAbility = function (id) {
    if (!session) return { ok: false, reason: 'Бой не идёт' };
    const s = session.state;
    if (s.phase !== 'duel') return { ok: false, reason: 'Сейчас нельзя' };
    const result = SW.combatAbilities.use(s, id, abilityCtx());
    if (result.ok) s.abilitiesUsed++;
    pushHud(true);
    return result;
  };

  RT.useAbilityAt = function (index) {
    if (!session) return { ok: false };
    const panel = SW.combatAbilities.panel(session.state);
    const row = panel[index];
    if (!row) return { ok: false };
    return RT.useAbility(row.id);
  };

  RT.resize = function () {
    if (!session || !session.canvas) return;
    const canvas = session.canvas;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min((window.devicePixelRatio || 1), 2);
    const width = Math.max(1, Math.round(rect.width * dpr));
    const height = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    if (!session.ctx && canvas.getContext) {
      try { session.ctx = canvas.getContext('2d'); } catch (e) { session.ctx = null; }
    }
    render();
  };

  /* Test/debug hooks: advance the simulation without a browser loop. */
  RT._step = function (dt) {
    if (!session) return;
    step(dt || STEP);
  };
  RT._render = function () { render(); };
  RT._session = function () { return session; };

  /* Battle screen reads this flag to decide between arena and turn-based mode. */
  RT.enabled = true;
  SW.combat.realtime = RT;

  /* Auto-pause when the tab is hidden; the loop must never "catch up". */
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('visibilitychange', function () {
      if (!session) return;
      if (document.hidden) RT.pause();
    });
  }
})();
