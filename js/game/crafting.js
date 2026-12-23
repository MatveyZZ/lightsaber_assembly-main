'use strict';
/* Crafting: recipe checks, output generation, salvaging. */
(function () {
  const SW = window.SW;
  const U = SW.util;

  const craft = SW.game.crafting = {};

  function data() { return SW.game.data; }

  craft.known = function () {
    return data() ? data().crafting.known : [];
  };

  craft.isKnown = function (recipeId) {
    return craft.known().indexOf(recipeId) > -1;
  };

  craft.recipes = function (filter) {
    const list = SW.data.items.recipes.filter(function (r) { return craft.isKnown(r.id); });
    if (!filter || filter === 'all') return list;
    return list.filter(function (r) { return r.cat === filter; });
  };

  craft.canCraft = function (recipe) {
    if (!data() || !recipe) return { ok: false, reason: 'Рецепт недоступен.' };
    if (!craft.isKnown(recipe.id)) return { ok: false, reason: 'Рецепт не изучен.' };
    if (data().player.credits < (recipe.credits || 0)) return { ok: false, reason: 'Недостаточно кредитов.' };
    for (let i = 0; i < recipe.inputs.length; i++) {
      const input = recipe.inputs[i];
      if (!SW.game.inventory.has(input.id, input.qty)) {
        const item = SW.data.item(input.id);
        return { ok: false, reason: 'Не хватает: ' + (item ? item.name : input.id) };
      }
    }
    if (SW.game.inventory.free() < 1 && !SW.game.inventory.has(recipe.output.id, 1)) {
      return { ok: false, reason: 'В инвентаре нет места.' };
    }
    return { ok: true };
  };

  craft.craft = function (recipeId) {
    const recipe = SW.data.recipe(recipeId);
    if (!recipe) return { ok: false, reason: 'Рецепт не найден.' };
    const check = craft.canCraft(recipe);
    if (!check.ok) return check;

    recipe.inputs.forEach(function (input) {
      SW.game.inventory.remove(input.id, input.qty, { silent: true });
    });
    if (recipe.credits) SW.game.addCredits(-recipe.credits, 'Крафт: ' + recipe.name);

    const eq = SW.game.derived.equipmentBonus();
    /* Освещение мастерской добавляет к шансу бонусного результата (§4.7). */
    const bonusChance = SW.game.derived.skillEffect('craft') + eq.craft * 0.01 +
      (SW.game.upgrades ? SW.game.upgrades.value('light') : 0);
    const bonus = U.chance(bonusChance) ? 1 : 0;
    SW.game.inventory.add(recipe.output.id, recipe.output.qty + bonus, { silent: true });

    data().crafting.crafted++;
    SW.game.quests.progress('craft', recipe.output.id, 1);
    /* Крафт тратит игровой день (STAGE-2-PLAN §4.1.1). */
    SW.game.day.next();
    SW.game.changed('craft');
    SW.game.progress.checkAchievements();

    const item = SW.data.item(recipe.output.id);
    SW.ui.toast('Создано: ' + (item ? item.name : recipe.output.id) + (bonus ? ' (+1 бонус)' : ''), 'reward', 2600);
    return { ok: true, bonus: bonus, item: item };
  };

  craft.salvage = function (uid) {
    if (!data()) return { ok: false, reason: 'Нет персонажа.' };
    const entry = SW.game.inventory.entry(uid);
    if (!entry) return { ok: false, reason: 'Предмет не найден.' };
    const item = SW.data.item(entry.id);
    if (!item) return { ok: false, reason: 'Предмет не найден.' };
    if (item.cat === 'key' || item.cat === 'artifact') return { ok: false, reason: 'Этот предмет нельзя разобрать.' };

    const base = Math.max(3, Math.round((item.price || 10) * 0.35));
    const bonus = 1 + SW.game.derived.skillEffect('salvage') + SW.game.derived.equipmentBonus().salvage * 0.01;
    const credits = Math.round(base * bonus);
    SW.game.inventory.removeUid(uid, 1, { silent: true });
    SW.game.addCredits(credits, 'Переработка: ' + item.name);
    if (U.chance(0.5)) SW.game.inventory.add('scrap', 1, { silent: true });
    SW.game.changed('salvage');
    return { ok: true, credits: credits };
  };

  craft.unlockAllForDebug = function () {
    if (!data()) return;
    SW.data.items.recipes.forEach(function (r) {
      if (data().crafting.known.indexOf(r.id) < 0) data().crafting.known.push(r.id);
    });
    SW.game.changed('recipes');
  };
})();
