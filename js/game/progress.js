'use strict';
/* Achievements, collections and global progress checks. */
(function () {
  const SW = window.SW;
  const U = SW.util;

  const progress = SW.game.progress = {};
  let checking = false;

  function data() { return SW.game.data; }

  progress.metrics = function () {
    const d = data();
    if (!d) return {};
    const swords = SW.workshop.save.list();
    const distinctItems = Object.keys(d.collections.items || {}).length;
    const crystalItems = SW.data.items.list.filter(function (item) {
      return item.cat === 'crystal' && SW.game.inventory.has(item.id, 1);
    }).length;
    const crystalParts = {};
    swords.forEach(function (s) { crystalParts[s.crystal] = true; });
    const maxRep = Math.max(
      Number(d.reputation.order) || 0,
      Number(d.reputation.syndicate) || 0,
      Number(d.reputation.dominion) || 0
    );
    let modCount = 0;
    Object.keys(d.mods || {}).forEach(function (key) { modCount += (d.mods[key] || []).length; });
    return {
      swords: swords.length,
      wins: d.combat.record.wins,
      bosses: d.combat.record.bossesDefeated.length,
      planets: d.galaxy.visited.length,
      quests: Object.keys(d.quests.completed).length,
      crafted: d.crafting.crafted,
      credits: d.player.credits,
      level: d.progression.level,
      mods: modCount,
      items: distinctItems,
      enemies: Object.keys(d.collections.enemies || {}).length,
      locations: Object.keys(d.exploration.locations || {}).length,
      crystals: Math.max(crystalItems, Object.keys(crystalParts).length),
      rep: maxRep,
      /* Сданные заказы (STAGE-2-PLAN §5.2): используется достижениями и тестами. */
      ordersDone: d.workshopUp ? d.workshopUp.delivered || 0 : 0
    };
  };

  progress.conditionMet = function (achievement) {
    const m = progress.metrics();
    const cond = achievement.cond || {};
    if (cond.type === 'combo') {
      return SW.workshop.save.list().some(function (s) {
        return s.handle === cond.handle && s.emitter === cond.emitter && s.crystal === cond.crystal;
      });
    }
    return (m[cond.type] || 0) >= (cond.value || 0);
  };

  progress.checkAchievements = function () {
    const d = data();
    if (!d || checking) return;
    checking = true;
    try {
      SW.data.progress.achievements.forEach(function (achievement) {
        if (d.achievements.unlocked[achievement.id]) return;
        if (!progress.conditionMet(achievement)) return;
        d.achievements.unlocked[achievement.id] = { at: U.now() };
        const reward = achievement.reward || {};
        if (reward.credits) SW.game.addCredits(reward.credits, 'Достижение: ' + achievement.name);
        if (reward.xp) SW.game.addXp(reward.xp);
        SW.ui.toast('Достижение: ' + achievement.name, 'reward', 4200);
        SW.events.emit('achievement:unlocked', { id: achievement.id });
      });
    } finally {
      checking = false;
    }
    SW.game.save.schedule();
  };

  progress.achievementList = function () {
    const d = data();
    return SW.data.progress.achievements.map(function (achievement) {
      return {
        def: achievement,
        unlocked: !!(d && d.achievements.unlocked[achievement.id]),
        at: d && d.achievements.unlocked[achievement.id] ? d.achievements.unlocked[achievement.id].at : null
      };
    });
  };

  const collections = SW.game.collections = {};

  collections.syncWorkshop = function () {
    const d = data();
    if (!d) return;
    const parts = SW.data.parts;
    SW.workshop.save.list().forEach(function (sword) {
      d.collections.swords[sword.id] = d.collections.swords[sword.id] || { at: U.now(), name: sword.name };
      d.collections.swords[sword.id].name = sword.name;
      const h = parts.handles[sword.handle];
      const e = parts.emitters[sword.emitter];
      const c = parts.crystals[sword.crystal];
      if (h) d.collections.parts['handle:' + sword.handle] = { at: U.now(), name: h.name };
      if (e) d.collections.parts['emitter:' + sword.emitter] = { at: U.now(), name: e.name };
      if (c) d.collections.crystals['crystal:' + sword.crystal] = { at: U.now(), name: c.name };
    });
  };

  collections.progress = function (kind) {
    const d = data();
    if (!d) return { have: 0, total: 0 };
    const c = d.collections;
    if (kind === 'swords') return { have: Object.keys(c.swords).length, total: SW.config.maxSwords };
    if (kind === 'parts') {
      const handles = SW.data.parts.handles.filter(function (x, i) { return c.parts['handle:' + i]; }).length;
      const emitters = SW.data.parts.emitters.filter(function (x, i) { return c.parts['emitter:' + i]; }).length;
      return { have: handles + emitters, total: 10 };
    }
    if (kind === 'crystals') {
      const parts = Object.keys(c.crystals).length;
      const items = SW.data.items.list.filter(function (i) { return i.cat === 'crystal' && SW.game.inventory.has(i.id, 1); }).length;
      return { have: Math.max(parts, items), total: 10 };
    }
    if (kind === 'items') {
      return { have: Object.keys(c.items).length, total: SW.data.items.list.length };
    }
    if (kind === 'enemies') {
      return { have: Object.keys(c.enemies).length, total: SW.data.world.enemies.length };
    }
    if (kind === 'planets') {
      return { have: Object.keys(c.planets).length, total: SW.data.world.planets.length };
    }
    if (kind === 'locations') {
      return { have: Object.keys(c.locations).length, total: SW.data.world.locations.length };
    }
    return { have: 0, total: 0 };
  };
})();
