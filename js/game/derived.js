'use strict';
/* Derived values: character stats, sword combat stats, skill bonuses, progress helpers. */
(function () {
  const SW = window.SW;
  const U = SW.util;

  const derived = SW.game.derived = {};

  function skills() {
    return (SW.game.data && SW.game.data.progression.skills) || {};
  }

  function skillRank(id) {
    return Number(skills()[id]) || 0;
  }

  function skillEffect(key) {
    let total = 0;
    SW.data.progress.skills.forEach(function (skill) {
      const rank = skillRank(skill.id);
      if (!rank) return;
      const value = skill.effects && skill.effects[key];
      if (typeof value === 'number') total += value * rank;
    });
    return total;
  }

  derived.skillRank = skillRank;
  derived.skillEffect = skillEffect;

  /* Раса и специализация дают пассивные бонусы, которые должны работать. */
  function raceBonus(key) {
    const data = SW.game.data;
    if (!data) return 0;
    const race = SW.data.world.races.filter(function (r) { return r.id === data.player.race; })[0];
    return race && race.bonus && typeof race.bonus[key] === 'number' ? race.bonus[key] : 0;
  }

  function specValue(key) {
    const data = SW.game.data;
    if (!data) return 0;
    const spec = SW.data.world.specs.filter(function (s) { return s.id === data.player.spec; })[0];
    return spec && typeof spec[key] === 'number' ? spec[key] : 0;
  }

  function raceHp() {
    const data = SW.game.data;
    if (!data) return 0;
    const race = SW.data.world.races.filter(function (r) { return r.id === data.player.race; })[0];
    return race && typeof race.hp === 'number' ? race.hp : 0;
  }

  derived.raceBonus = raceBonus;
  derived.specValue = specValue;

  derived.player = function () {
    const data = SW.game.data;
    if (!data) {
      return {
        level: 1, xp: 0, xpNext: SW.game.xpToNext(1), statPoints: 0, skillPoints: 0, stats: {},
        hp: 0, hpMax: 0, energy: 0, energyMax: 0, credits: 0,
        attack: 0, defense: 0, crit: 0, dodge: 0, block: 0,
        damageBonus: 0, speedBonus: 0, pierceBonus: 0, energyRegen: 0, damageTaken: 0
      };
    }
    const p = data.progression;
    const s = p.stats;
    const level = p.level;
    const eq = derived.equipmentBonus();
    const hpMax = Math.round(70 + s.endurance * 9 + level * 6 + skillEffect('hp') + raceHp() + specValue('hp'));
    const energyMax = Math.round(35 + s.focus * 6 + level * 3 + skillEffect('energy') + raceBonus('energy') + specValue('energy') + eq.energy);
    const attack = Math.round(6 + s.strength * 1.6 + s.saber * 1.2 + level * 1.2);
    const defense = Math.round(2 + s.endurance * 0.9 + level * 0.5);
    const crit = U.clamp(0.05 + s.agility * 0.006 + s.focus * 0.004 + skillEffect('crit'), 0, 0.75);
    const dodge = U.clamp(0.02 + s.agility * 0.005 + skillEffect('dodge'), 0, 0.6);
    const block = U.clamp(0.2 + s.endurance * 0.006 + skillEffect('block'), 0, 0.8);

    return {
      level: level,
      xp: p.xp,
      xpNext: SW.game.xpToNext(level),
      statPoints: p.statPoints,
      skillPoints: p.skillPoints,
      stats: s,
      hp: data.vitals.hp,
      hpMax: hpMax,
      energy: data.vitals.energy,
      energyMax: energyMax,
      credits: data.player.credits,
      attack: attack,
      defense: defense,
      crit: crit,
      dodge: dodge,
      block: block,
      damageBonus: skillEffect('damage'),
      speedBonus: skillEffect('speed'),
      pierceBonus: skillEffect('pierce'),
      energyRegen: skillEffect('energyRegen'),
      damageTaken: skillEffect('damageTaken')
    };
  };

  derived.modSlots = function (sword) {
    const tier = SW.game.quality ? SW.game.quality.tier(sword) : null;
    const tools = SW.game.upgrades ? SW.game.upgrades.value('tools') : 0;
    return 1 + Math.floor(skillEffect('modSlots')) + tools + (tier ? tier.extraSlots : 0);
  };

  derived.sword = function (sword) {
    if (!sword) return null;
    const parts = SW.data.parts;
    const h = parts.handleStats[sword.handle] || parts.handleStats[0];
    const e = parts.emitterStats[sword.emitter] || parts.emitterStats[0];
    const c = parts.crystalStats[sword.crystal] || parts.crystalStats[0];
    const skillDamage = skillEffect('damage');
    const skillSpeed = skillEffect('speed');
    const skillCrit = skillEffect('crit');
    const skillPierce = skillEffect('pierce');

    let damage = Math.round(12 + c.damage * 2 + h.power + e.power);
    let speed = Math.round(10 + c.speed + h.speed + e.focus * 0.3);
    let crit = 0.05 + c.crit * 0.01 + e.crit * 0.008 + skillCrit;
    let pierce = c.pierce * 0.01 + e.pierce * 0.008 + skillPierce;
    let energy = Math.round(6 + c.energy + e.energy * 0.4);
    let stability = Math.round(40 + c.stability * 4 + h.stability * 2 + e.focus);

    /* Crystal special effects. Лаборатория кристаллов усиливает только
       численные эффекты (§4.7); крит не масштабируется (§4.3). */
    const labBoost = 1 + (SW.game.upgrades ? SW.game.upgrades.value('lab') : 0);
    if (c.effect === 'fast') speed = Math.round(speed * (1 + 0.2 * labBoost));
    if (c.effect === 'heavy') damage = Math.round(damage * (1 + 0.25 * labBoost));
    if (c.effect === 'balanced') {
      damage = Math.round(damage * (1 + 0.1 * labBoost));
      stability += Math.round(10 * labBoost);
    }
    if (c.effect === 'pierce') pierce += 0.25 * labBoost;
    if (c.effect === 'focus') crit += 0.08;
    if (c.effect === 'stable') energy = Math.round(energy * (1 - 0.25 * labBoost));

    /* Player skill damage applies to the weapon. */
    damage = Math.round(damage * (1 + skillDamage));
    speed = Math.round(speed * (1 + skillSpeed));

    /* Качество изготовления: умеренный множитель только для урона, скорости
       и стабильности. crit и pierce не масштабируются (STAGE-2-PLAN §4.3). */
    const tier = SW.game.quality ? SW.game.quality.tier(sword) : null;
    if (tier && tier.statMult !== 1) {
      damage = Math.round(damage * tier.statMult);
      speed = Math.round(speed * tier.statMult);
      stability = Math.round(stability * tier.statMult);
    }

    crit = U.clamp(crit, 0.01, 0.8);
    pierce = U.clamp(pierce, 0, 0.9);

    /* Installed mods. */
    const mods = SW.game.modsFor(sword.id);
    mods.forEach(function (modId) {
      const item = SW.data.item(modId);
      if (!item || !item.mod) return;
      if (item.mod.stat === 'damage') damage = Math.round(damage * (1 + item.mod.value));
      if (item.mod.stat === 'speed') speed = Math.round(speed * (1 + item.mod.value));
      if (item.mod.stat === 'crit') crit = U.clamp(crit + item.mod.value, 0, 0.85);
      if (item.mod.stat === 'pierce') pierce = U.clamp(pierce + item.mod.value, 0, 0.95);
      if (item.mod.stat === 'stability') stability = Math.round(stability * (1 + item.mod.value));
      if (item.mod.stat === 'energy') energy = Math.round(energy * (1 + item.mod.value));
    });

    return {
      damage: damage,
      speed: speed,
      crit: crit,
      pierce: pierce,
      energy: Math.max(1, energy),
      stability: stability,
      effect: c.effect,
      effectName: c.effectName,
      effectDesc: c.desc,
      mods: mods.slice(),
      quality: tier,
      qualityName: tier ? tier.name : 'Обычное',
      handleName: (parts.handles[sword.handle] || {}).name,
      emitterName: (parts.emitters[sword.emitter] || {}).name,
      crystalName: (parts.crystals[sword.crystal] || {}).name
    };
  };

  derived.equippedSword = function () {
    const data = SW.game.data;
    if (!data) return null;
    const id = data.inventory.equipped.swordId;
    if (!id) return null;
    return SW.workshop.save.find(id);
  };

  derived.equippedStats = function () {
    return derived.sword(derived.equippedSword());
  };

  derived.armor = function () {
    const data = SW.game.data;
    if (!data || !data.inventory.equipped.armorUid) return null;
    const entry = data.inventory.items.filter(function (i) { return i.uid === data.inventory.equipped.armorUid; })[0];
    if (!entry) return null;
    return SW.data.item(entry.id);
  };

  derived.tool = function () {
    const data = SW.game.data;
    if (!data || !data.inventory.equipped.toolUid) return null;
    const entry = data.inventory.items.filter(function (i) { return i.uid === data.inventory.equipped.toolUid; })[0];
    if (!entry) return null;
    return SW.data.item(entry.id);
  };

  derived.equipmentBonus = function () {
    const bonus = { def: 0, energy: 0, dodge: 0, speed: 0, craft: 0, explore: 0, salvage: 0, crit: 0, xp: 0 };
    [derived.armor(), derived.tool()].forEach(function (item) {
      if (!item || !item.stats) return;
      Object.keys(item.stats).forEach(function (key) {
        if (bonus[key] != null) bonus[key] += item.stats[key];
      });
    });
    return bonus;
  };

  derived.combatStats = function () {
    if (!SW.game.data) {
      return {
        hp: 0, hpMax: 0, energy: 0, energyMax: 0, attack: 0, damage: 0, speed: 0,
        crit: 0, pierce: 0, defense: 0, dodge: 0, block: 0, energyRegen: 0,
        damageTaken: 0, energyCost: 0, stability: 0, sword: null
      };
    }
    const p = derived.player();
    const sword = derived.equippedStats();
    const eq = derived.equipmentBonus();
    /* Этапы 3–4: щиты и орудия корабля, бонус спутника. */
    const shipShield = SW.game.ship ? SW.game.ship.shieldBonus() : 0;
    const shipWeapon = SW.game.ship ? SW.game.ship.weaponBonus() : 0;
    const compShield = SW.game.story ? SW.game.story.companionBonus('shield') : 0;
    const power = sword ? sword.damage : Math.round(p.attack * 0.6);
    return {
      hp: p.hp,
      hpMax: p.hpMax,
      energy: p.energy,
      energyMax: p.energyMax,
      attack: Math.round(p.attack + power * 0.5),
      damage: Math.round((sword ? sword.damage : 8) * (1 + shipWeapon)),
      speed: (sword ? sword.speed : 10) + eq.speed,
      crit: U.clamp(p.crit + (sword ? sword.crit : 0) + eq.crit * 0.01, 0, 0.85),
      pierce: U.clamp(p.pierceBonus + (sword ? sword.pierce : 0), 0, 0.95),
      defense: Math.round(p.defense + eq.def),
      dodge: U.clamp(p.dodge + eq.dodge * 0.01, 0, 0.6),
      block: p.block,
      energyRegen: p.energyRegen,
      damageTaken: U.clamp(p.damageTaken - shipShield - compShield, -0.6, 1),
      energyCost: sword ? sword.energy : 5,
      stability: sword ? sword.stability : 50,
      sword: sword
    };
  };

  derived.reputation = function (factionId) {
    const data = SW.game.data;
    return data ? Number(data.reputation[factionId]) || 0 : 0;
  };

  derived.skillAvailable = function (skill) {
    const data = SW.game.data;
    if (!data) return false;
    if (!skill.req) return true;
    return skillRank(skill.req.id) >= skill.req.rank;
  };

  derived.canBuySkill = function (skill) {
    const data = SW.game.data;
    if (!data) return false;
    if (!derived.skillAvailable(skill)) return false;
    if (skillRank(skill.id) >= skill.max) return false;
    return data.progression.skillPoints > 0;
  };

  derived.planetAvailable = function (planet) {
    const data = SW.game.data;
    if (!data || !planet) return { ok: false, reason: 'Нет персонажа' };
    if (data.galaxy.unlocked.indexOf(planet.id) > -1) return { ok: true };
    const req = planet.unlock || {};
    if (req.level && data.progression.level < req.level) {
      return { ok: false, reason: 'Нужен ' + req.level + ' уровень' };
    }
    if (req.quest) {
      const done = data.quests.completed[req.quest];
      if (!done) {
        const quest = SW.data.progress.quest(req.quest);
        return { ok: false, reason: 'Нужно задание «' + (quest ? quest.name : req.quest) + '»' };
      }
    }
    return { ok: true, unlock: true };
  };
})();
