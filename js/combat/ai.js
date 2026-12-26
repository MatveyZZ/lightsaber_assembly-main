'use strict';
/*
 * SABER WORKSHOP — enemy AI for real-time duels.
 * The AI never touches HP directly: it only moves its hand and blade, so every
 * hit goes through the same physical contact test the player uses.
 */
(function () {
  const SW = window.SW;
  const P = SW.combatPhysics;
  const AI = SW.combatAI = SW.combatAI || {};

  const GROUND = P.GROUND_Y;

  const ARCHETYPES = {
    training: { aggression: 0.22, defense: 0.10, reaction: 0.46, windup: 0.66, strike: 0.17, recover: 0.80, preferred: 300, speed: 0.5, parry: 0.02, combo: 1, label: 'Учебный' },
    fast: { aggression: 0.78, defense: 0.20, reaction: 0.24, windup: 0.30, strike: 0.13, recover: 0.44, preferred: 245, speed: 1.25, parry: 0.16, combo: 2, label: 'Стремительный' },
    heavy: { aggression: 0.62, defense: 0.45, reaction: 0.34, windup: 0.56, strike: 0.19, recover: 0.62, preferred: 300, speed: 0.7, parry: 0.12, combo: 1, label: 'Тяжёлый' },
    guardian: { aggression: 0.42, defense: 0.72, reaction: 0.30, windup: 0.44, strike: 0.16, recover: 0.50, preferred: 285, speed: 0.85, parry: 0.32, combo: 1, label: 'Стойкий' },
    mixed: { aggression: 0.66, defense: 0.35, reaction: 0.27, windup: 0.40, strike: 0.15, recover: 0.50, preferred: 300, speed: 1.0, parry: 0.22, combo: 2, label: 'Универсал' },
    counter: { aggression: 0.46, defense: 0.60, reaction: 0.26, windup: 0.35, strike: 0.15, recover: 0.45, preferred: 270, speed: 1.05, parry: 0.36, combo: 2, label: 'Контратака' },
    tank: { aggression: 0.52, defense: 0.82, reaction: 0.40, windup: 0.60, strike: 0.20, recover: 0.70, preferred: 320, speed: 0.6, parry: 0.16, combo: 1, label: 'Броня' },
    ranged: { aggression: 0.38, defense: 0.40, reaction: 0.22, windup: 0.42, strike: 0.16, recover: 0.52, preferred: 380, speed: 0.8, parry: 0.10, combo: 1, label: 'Дальнобойный' },
    boss: { aggression: 0.80, defense: 0.58, reaction: 0.21, windup: 0.34, strike: 0.15, recover: 0.40, preferred: 290, speed: 1.12, parry: 0.30, combo: 2, label: 'Босс' }
  };

  const BY_ENEMY = {
    'training-droid': 'training',
    'scav-beast': 'fast',
    'raider': 'heavy',
    'temple-guardian': 'guardian',
    'ice-stalker': 'fast',
    'sith-acolyte': 'mixed',
    'bounty-hunter': 'counter',
    'war-droid': 'tank',
    /* Этап 5: новые архетипы противников. */
    'swift-stalker': 'fast',
    'siege-droid': 'heavy',
    'aegis-frame': 'guardian',
    'sniper-droid': 'ranged',
    'force-adept': 'mixed',
    'boss-inquisitor': 'boss',
    'boss-warlord': 'heavy',
    'boss-guardian': 'guardian',
    'boss-overseer': 'mixed'
  };

  /* Deterministic RNG so AI behaviour can be reproduced in tests. */
  function mulberry(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function archetypeFor(enemyId) {
    return BY_ENEMY[enemyId] || 'mixed';
  }

  function create(options) {
    options = options || {};
    const def = options.def || {};
    const fighter = options.fighter;
    const enemyId = def.id || options.enemyId || 'training-droid';
    const archetypeName = archetypeFor(enemyId);
    const base = ARCHETYPES[archetypeName] || ARCHETYPES.mixed;
    const rng = options.rng || mulberry(1337 + enemyId.length * 977);
    const levelDiff = Math.max(0, (def.level || 1) - (options.playerLevel || 1));

    const profile = Object.assign({}, base, {
      reaction: Math.max(0.10, base.reaction - levelDiff * 0.012),
      windup: Math.max(0.20, base.windup - levelDiff * 0.010),
      aggression: Math.min(0.95, base.aggression + levelDiff * 0.03)
    });

    const ai = {
      enemyId: enemyId,
      archetype: archetypeName,
      profile: profile,
      state: 'idle',
      stateT: 0,
      decisionT: 0.3,
      comboLeft: 0,
      phase: 1,
      phaseT: 0,
      rng: rng,
      debug: !!options.debug,
      lastAction: 'none',
      blocks: 0,
      attacks: 0,
      parries: 0
    };

    const minX = 470;
    const maxX = 850;

    function guardPose() {
      return {
        hand: { x: fighter.x - 62, y: GROUND - 132 },
        angle: Math.PI - 0.62
      };
    }

    function readyPose() {
      return {
        hand: { x: fighter.x + 16, y: GROUND - 196 },
        angle: Math.PI - 1.15
      };
    }

    function strikePose(dir) {
      const up = dir === 'low';
      return {
        hand: { x: fighter.x - 138, y: GROUND - (up ? 76 : 128) },
        angle: Math.PI - (up ? 0.22 : -0.18)
      };
    }

    function blockPose() {
      return {
        hand: { x: fighter.x - 96, y: GROUND - 168 },
        angle: Math.PI - 1.5
      };
    }

    function applyPose(pose) {
      fighter.target.x = P.clamp(pose.hand.x, 60, P.ARENA_W - 40);
      fighter.target.y = P.clamp(pose.hand.y, 80, P.ARENA_H - 30);
      fighter.targetAngle = pose.angle;
    }

    function setState(name) {
      if (ai.state === name) return;
      ai.state = name;
      ai.stateT = 0;
    }

    function facePlayer(player) {
      /* Keep the enemy on its side of the arena and mirror the player's range. */
      const desired = P.clamp(player.x + profile.preferred, minX, maxX);
      const dx = desired - fighter.x;
      /* Velocity target, not an acceleration spike: no oscillation around the goal. */
      const target = P.clamp(dx * 6, -620 * profile.speed, 620 * profile.speed);
      fighter.vx += (target - fighter.vx) * 0.18;
    }

    function incomingRisk(player) {
      const speed = P.tipSpeed(player);
      const dx = fighter.x - player.x;
      const dy = (fighter.y - 100) - (player.y - 100);
      const dist = Math.sqrt(dx * dx + dy * dy) || 1;
      const tip = P.bladeTip(player);
      const toEnemy = { x: fighter.x - tip.x, y: (fighter.y - 100) - tip.y };
      const align = (toEnemy.x * dx + toEnemy.y * dy) / (dist * (Math.sqrt(toEnemy.x * toEnemy.x + toEnemy.y * toEnemy.y) || 1));
      const phaseBoost = player.swingPhase === 'active' ? 1.4 : player.swingPhase === 'windup' ? 1.1 : 0.6;
      return P.clamp((speed / 1400) * (0.4 + 0.6 * Math.max(0, align)) * phaseBoost, 0, 1.4);
    }

    function updatePhase() {
      if (!def.boss) return;
      const ratio = fighter.hp / fighter.hpMax;
      const next = ratio > 0.66 ? 1 : ratio > 0.33 ? 2 : 3;
      if (next !== ai.phase) {
        ai.phase = next;
        ai.phaseT = 0;
        fighter.invuln = Math.max(fighter.invuln, 0.8);
        fighter.stagger = 0;
        fighter.hitFlash = 0.4;
        setState('recover');
        ai.stateT = -0.5;
      }
      const bonus = ai.phase === 3 ? 1.35 : ai.phase === 2 ? 1.15 : 1;
      fighter.energyMax = fighter.energyMax;
      ai.phaseBonus = bonus;
    }

    ai.update = function (dt, ctx) {
      ai.stateT += dt;
      updatePhase();

      const player = ctx.player;
      const speedScale = (ai.phaseBonus || 1) * profile.speed;

      if (fighter.dead) { setState('defeated'); return; }

      if (fighter.stagger > 0) {
        setState('stagger');
        applyPose(guardPose());
        return;
      }

      facePlayer(player);

      const risk = incomingRisk(player);
      const hpRatio = fighter.hp / fighter.hpMax;

      switch (ai.state) {
        case 'idle': {
          applyPose(guardPose());
          ai.decisionT -= dt;
          if (ai.decisionT <= 0) {
            ai.decisionT = profile.reaction + rng() * 0.18;
            const distance = Math.abs(fighter.x - player.x);
            if (hpRatio < 0.3 && profile.defense > 0.5 && rng() < 0.35) { setState('retreat'); break; }
            if (risk > 0.55 && rng() < profile.parry) { setState('defend'); break; }
            if (distance > profile.preferred + 90) { setState('approach'); break; }
            if (rng() < profile.aggression) { setState('prepare'); break; }
            if (risk > 0.7) { setState('defend'); break; }
            ai.decisionT = 0.14 + rng() * 0.2;
          }
          break;
        }
        case 'approach': {
          applyPose(readyPose());
          if (Math.abs(fighter.x - player.x) <= profile.preferred + 24 || ai.stateT > 1.4) setState('prepare');
          break;
        }
        case 'prepare': {
          applyPose(readyPose());
          const windup = profile.windup / speedScale;
          if (ai.stateT >= windup) {
            ai.comboLeft = profile.combo > 1 && rng() < 0.55 ? profile.combo : 1;
            setState('attack');
            ai.attacks++;
          }
          break;
        }
        case 'attack': {
          const dir = rng() < 0.5 ? 'low' : 'high';
          applyPose(strikePose(dir));
          if (ai.stateT >= profile.strike / speedScale) {
            ai.comboLeft--;
            if (ai.comboLeft > 0) {
              setState('prepare');
              ai.stateT = -profile.windup * 0.45;
            } else {
              setState('recover');
            }
          }
          break;
        }
        case 'defend': {
          applyPose(blockPose());
          fighter.blocking = true;
          ai.blocks++;
          if (ai.stateT > 0.42 || risk < 0.18) {
            fighter.blocking = false;
            setState('recover');
          }
          break;
        }
        case 'retreat': {
          applyPose(guardPose());
          fighter.vx += (-420 - fighter.vx) * 0.2;
          if (ai.stateT > 0.9) setState('idle');
          break;
        }
        case 'recover': {
          applyPose(guardPose());
          if (ai.stateT >= profile.recover / speedScale) setState('idle');
          break;
        }
        case 'stagger': {
          applyPose(guardPose());
          /* The stun timer is decremented by the engine; leave as soon as it ends. */
          if (fighter.stagger <= 0 && ai.stateT > 0.12) setState('idle');
          break;
        }
        default:
          setState('idle');
      }
    };

    ai.notifyParry = function () { ai.parries++; };
    ai.notifyStagger = function (seconds) {
      fighter.stagger = Math.max(fighter.stagger, seconds);
      fighter.blocking = false;
      setState('stagger');
    };
    ai.notifyBlocked = function () {
      if (rng() < profile.parry) {
        setState('defend');
        ai.parries++;
      }
    };

    ai.label = function () {
      const map = {
        idle: 'Наблюдает',
        approach: 'Сближается',
        prepare: 'Готовит удар',
        attack: 'Атакует',
        defend: 'Блокирует',
        retreat: 'Отступает',
        recover: 'Восстанавливается',
        stagger: 'Оглушён',
        defeated: 'Повержен'
      };
      const base = map[ai.state] || 'В бою';
      /* The arena HUD shows the boss phase separately, so keep this short. */
      return base;
    };

    return ai;
  }

  AI.create = create;
  AI.ARCHETYPES = ARCHETYPES;
  AI.BY_ENEMY = BY_ENEMY;
  AI.archetypeFor = archetypeFor;
  AI.mulberry = mulberry;
})();
