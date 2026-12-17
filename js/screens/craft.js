'use strict';
/* Crafting screen. */
(function () {
  const SW = window.SW;
  const U = SW.util;
  const UI = SW.ui;
  const S = SW.screens;

  let filter = 'all';
  const FILTERS = [
    { id: 'all', name: 'Все' }, { id: 'material', name: 'Материалы' }, { id: 'component', name: 'Компоненты' },
    { id: 'consumable', name: 'Расходники' }, { id: 'armor', name: 'Броня' }, { id: 'tool', name: 'Инструменты' }, { id: 'mod', name: 'Моды' }
  ];

  SW.router.add('craft', {
    name: 'craft', title: 'Крафт', className: 'app game-app fixed-scene', shell: true,
    view: function () {
      const d = SW.game.data;
      if (!d) return S.frame('craft-screen', S.lockedPanel('Нет персонажа', 'Создайте персонажа, чтобы открыть крафт.', 'create'));
      const recipes = SW.game.crafting.recipes(filter);
      const known = SW.game.crafting.known();
      const all = SW.data.items.recipes;

      return '<div class="screen craft-screen"><div class="screen-body">' +
        '<header class="screen-head"><span class="eyebrow">Верстак</span><h1>Крафт и рецепты</h1>' +
        '<p>Создавайте компоненты, расходники, броню и модификации. Рецепты открываются через задания, NPC и находки.</p>' +
        '<div class="tag-row"><span class="tag">' + UI.icon('hammer') + known.length + ' из ' + all.length + ' рецептов</span><span class="tag">' + UI.icon('coin') + U.fmt(d.player.credits) + ' кредитов</span></div></header>' +
        (!d.flags.craftUnlocked ? '<div class="notice-banner">' + UI.icon('lock') + '<span>Базовый верстак доступен. Продвинутые рецепты откроет мастер Вен на Тайтоне.</span><button class="mini-btn" data-nav="dialogue/master-vehn">Найти мастера</button></div>' : '') +
        '<div class="inv-tabs craft-tabs">' + FILTERS.map(function (f) {
          return '<button class="inv-tab ' + (filter === f.id ? 'active' : '') + '" data-act="filter" data-id="' + f.id + '">' + f.name + '</button>';
        }).join('') + '</div>' +
        '<div class="recipe-grid">' + recipes.map(function (recipe) {
          const check = SW.game.crafting.canCraft(recipe);
          const output = SW.data.item(recipe.output.id);
          return '<article class="recipe-card ' + (check.ok ? 'ready' : '') + '">' +
            '<div class="recipe-head">' + S.itemMedia(output) + '<div><b>' + U.esc(recipe.name) + '</b><small>' + U.esc(recipe.desc) + '</small></div></div>' +
            '<div class="recipe-output">Получится: <b>' + U.esc(output ? output.name : recipe.output.id) + '</b> ×' + recipe.output.qty + '</div>' +
            '<ul class="recipe-inputs">' + recipe.inputs.map(function (input) {
              const item = SW.data.item(input.id);
              const have = SW.game.inventory.count(input.id);
              return '<li class="' + (have >= input.qty ? 'ok' : 'missing') + '">' + UI.icon(have >= input.qty ? 'check' : 'close') + U.esc(item ? item.name : input.id) + ' <b>' + have + '/' + input.qty + '</b></li>';
            }).join('') + '</ul>' +
            '<div class="recipe-foot"><span>' + UI.icon('coin') + (recipe.credits || 0) + '</span>' +
            '<button class="metal primary" data-act="craft" data-id="' + recipe.id + '" ' + (check.ok ? '' : 'disabled title="' + U.esc(check.reason || '') + '"') + '>Создать</button></div>' +
            '</article>';
        }).join('') + '</div>' +
        '<div class="craft-foot"><p class="muted">Неизученные рецепты: ' + (all.length - known.length) + '. Ищите наставников, исследуйте локации и выполняйте задания.</p>' +
        '<button class="metal" data-nav="inventory">' + UI.icon('bag') + 'Инвентарь</button></div>' +
        '</div></div>';
    },
    enter: function () { S.watchGame(); },
    leave: function () { S.unwatchGame(); },
    actions: {
      filter: function (el) { filter = el.dataset.id; SW.router.rerender(); },
      craft: function (el) {
        const result = SW.game.crafting.craft(el.dataset.id);
        if (!result.ok) { SW.ui.toast(result.reason, 'danger', 3200); return; }
        SW.router.rerender();
      }
    }
  });
})();
