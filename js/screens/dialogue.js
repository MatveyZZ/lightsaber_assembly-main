'use strict';
/* NPC dialogue and shop screens. */
(function () {
  const SW = window.SW;
  const U = SW.util;
  const UI = SW.ui;
  const S = SW.screens;

  let node = 'root';
  let shopTab = 'buy';

  function npcOf() { return SW.data.world.npc(SW.router.params.npcId); }

  function handleAction(option, npc) {
    const action = option.action || '';
    if (!action) return true;
    if (action === 'end') return false;
    if (action === 'shop') {
      SW.router.navigate('shop/' + npc.id);
      return false;
    }
    const parts = action.split(':');
    if (parts[0] === 'flag') {
      SW.game.flag(parts[1], true);
      SW.ui.toast('Новое знание записано в журнал.', 'success');
    } else if (parts[0] === 'rep') {
      SW.game.rep(parts[1], Number(parts[2]) || 0);
    } else if (parts[0] === 'quest' && parts[1] === 'start') {
      const result = SW.game.quests.start(parts[2]);
      if (!result.ok) SW.ui.toast(result.reason, 'danger', 3200);
      else {
        SW.ui.toast('Новое задание: ' + (SW.data.progress.quest(parts[2]) || {}).name, 'reward', 3200);
        /* Разговор с выдавшим задание уже случился — сразу закрываем цель «talk». */
        SW.game.quests.progress('talk', npc.id, 1);
      }
    }
    return true;
  }

  SW.router.add('dialogue/:npcId', {
    name: 'dialogue', title: 'Разговор', className: 'app game-app fixed-scene', shell: true,
    view: function (ctx) {
      const d = SW.game.data;
      if (!d) return S.frame('dialogue-screen', S.lockedPanel('Нет персонажа', 'Сначала создайте персонажа.', 'create'));
      const npc = SW.data.world.npc(ctx.params.npcId);
      if (!npc) return S.frame('dialogue-screen', S.lockedPanel('NPC не найден', 'Такого персонажа нет в галактике.', 'galaxy'));

      const dialogue = npc.dialogue || { root: { text: 'Молчание.', options: [{ text: 'Уйти.', action: 'end' }] } };
      const current = dialogue[node] || dialogue.root;
      const planet = SW.data.world.planet(npc.planet);
      const location = SW.data.world.location(npc.location);

      return '<div class="screen dialogue-screen"><div class="screen-body">' +
        '<aside class="dialogue-portrait" style="--npc-tint:' + ((SW.data.world.factions.filter(function (f) { return f.id === npc.faction; })[0] || {}).color || '#5fe8ff') + '">' +
        '<img src="' + U.esc(npc.portrait) + '" alt="">' +
        '<div class="npc-info"><span class="eyebrow">' + U.esc(npc.role) + '</span><h1>' + U.esc(npc.name) + '</h1>' +
        '<p>' + U.esc(npc.desc) + '</p>' +
        '<div class="tag-row"><span class="tag">' + U.esc(planet ? planet.name : '') + '</span>' +
        (location ? '<span class="tag">' + U.esc(location.name) + '</span>' : '') +
        (npc.shop ? '<span class="tag">' + UI.icon('coin') + 'торговец</span>' : '') +
        '</div></div></aside>' +
        '<section class="dialogue-box">' +
        '<div class="dialogue-text"><p>' + U.esc(current.text) + '</p></div>' +
        /* Сюжетные решения (этап 4): доступны, когда активен этап задания с целью story-choice. */
        (function () {
          const choices = SW.game.story.availableChoices();
          if (!choices.length) return '';
          return '<div class="story-choices">' + choices.map(function (row) {
            return '<div class="story-choice" data-choice="' + row.id + '">' +
              '<p class="story-prompt">' + UI.icon('star') + U.esc(row.choice.prompt) + '</p>' +
              '<div class="dialogue-options">' + row.choice.options.map(function (opt) {
                return '<button class="dialogue-option" data-act="story-choice" data-id="' + row.id + '" data-opt="' + opt.id + '">' +
                  UI.icon('arrow') + '<span>' + U.esc(opt.text) + '</span></button>';
              }).join('') + '</div></div>';
          }).join('') + '</div>';
        })() +
        '<div class="dialogue-options">' + (current.options || []).map(function (option, index) {
          return '<button class="dialogue-option" data-act="option" data-index="' + index + '">' + UI.icon('arrow') + '<span>' + U.esc(option.text) + '</span></button>';
        }).join('') + '</div>' +
        '<div class="dialogue-foot">' +
        '<button class="metal" data-nav="planet/' + (d.galaxy.current || 'tython') + '">Осмотреться</button>' +
        '<button class="metal" data-act="leave">Покинуть разговор</button>' +
        '</div></section></div></div>';
    },
    enter: function (ctx) {
      node = 'root';
      const d = SW.game.data;
      /* npcs.met — словарь «id: true», а не массив (см. baseGame в state.js). */
      if (d && d.npcs && d.npcs.met && !d.npcs.met[ctx.params.npcId]) {
        d.npcs.met[ctx.params.npcId] = true;
        SW.game.changed('npc-met');
      }
      /* Цели «поговорить с NPC» закрываются фактом разговора. */
      if (d) SW.game.quests.progress('talk', ctx.params.npcId, 1);
      S.watchGame();
    },
    leave: function () {
      S.unwatchGame();
      node = 'root';
    },
    actions: {
      'story-choice': function (el) {
        const result = SW.game.story.choose(el.dataset.id, el.dataset.opt);
        if (!result.ok) { SW.ui.toast(result.reason, 'danger', 3200); return; }
        SW.ui.toast('Решение принято. Мир запомнит его.', 'reward', 3200);
        /* Выбор может открыть реплику в диалоге NPC (option.next). */
        const opt = result.option;
        const dialogue = npcOf().dialogue || {};
        if (opt && opt.next && dialogue[opt.next]) node = opt.next;
        SW.router.rerender();
      },
      option: function (el) {
        const npc = SW.data.world.npc(SW.router.params.npcId);
        if (!npc) return;
        const dialogue = npc.dialogue || {};
        const current = dialogue[node] || dialogue.root;
        const option = (current.options || [])[Number(el.dataset.index)];
        if (!option) return;
        const goOn = handleAction(option, npc);
        if (!goOn) return;
        if (option.next && option.next !== 'end' && dialogue[option.next]) node = option.next;
        else if (option.next === 'end') {
          SW.router.navigate('planet/' + (SW.game.data.galaxy.current || 'tython'));
          return;
        }
        SW.router.rerender();
      },
      leave: function () {
        SW.router.navigate('planet/' + (SW.game.data.galaxy.current || 'tython'));
      }
    }
  });

  /* ---------- Shop ---------- */

  SW.router.add('shop/:npcId', {
    name: 'shop', title: 'Лавка', className: 'app game-app fixed-scene', shell: true,
    view: function (ctx) {
      const d = SW.game.data;
      if (!d) return S.frame('shop-screen', S.lockedPanel('Нет персонажа', 'Сначала создайте персонажа.', 'create'));
      const npc = SW.data.world.npc(ctx.params.npcId);
      if (!npc || !npc.shop) return S.frame('shop-screen', S.lockedPanel('Торговец не найден', 'У этого NPC нет лавки.', 'galaxy'));
      const stock = SW.game.economy.shopStock(npc.id);
      const sellable = SW.game.inventory.sorted({ category: 'all', sort: 'rarity' }).filter(function (row) { return !row.sword; });

      return '<div class="screen shop-screen"><div class="screen-body">' +
        '<header class="shop-header">' +
        '<div class="shop-header-main">' +
        '<span class="eyebrow">' + U.esc(npc.role) + '</span>' +
        '<h1 class="shop-title">' + U.esc(npc.name) + '</h1>' +
        '</div>' +
        '<div class="shop-header-actions">' +
        '<span class="shop-credits">' + UI.icon('coin') + U.fmt(d.player.credits) + '</span>' +
        '<button class="metal" data-nav="dialogue/' + npc.id + '">К разговору</button>' +
        '</div>' +
        '</header>' +
        '<nav class="shop-tabs">' +
        '<button class="inv-tab ' + (shopTab === 'buy' ? 'active' : '') + '" data-act="tab" data-id="buy">' +
        UI.icon('bag') + 'Купить</button>' +
        '<button class="inv-tab ' + (shopTab === 'sell' ? 'active' : '') + '" data-act="tab" data-id="sell">' +
        UI.icon('coin') + 'Продать</button>' +
        '</nav>' +
        (shopTab === 'buy'
          ? '<div class="shop-grid">' + stock.map(function (row) {
            return '<article class="shop-card ' + S.rarity(row.item.rarity) + '">' +
              '<div class="shop-art">' + S.itemMedia(row.item) + '</div>' +
              '<div class="shop-card-info">' +
              '<b class="shop-card-name">' + U.esc(row.item.name) + '</b>' +
              '<small class="shop-card-desc">' + U.esc(row.item.desc) + '</small>' +
              '</div>' +
              '<div class="shop-card-foot">' +
              '<span class="shop-price">' + UI.icon('coin') + row.price + '</span>' +
              '<button class="metal primary" data-act="buy" data-id="' + row.item.id + '">Купить</button>' +
              '</div></article>';
          }).join('') + '</div>'
          : '<div class="shop-grid">' + (sellable.length ? sellable.map(function (row) {
            return '<article class="shop-card ' + S.rarity(row.item.rarity) + '">' +
              '<div class="shop-art">' + S.itemMedia(row.item) + '</div>' +
              '<div class="shop-card-info">' +
              '<b class="shop-card-name">' + U.esc(row.item.name) + ' ×' + row.entry.qty + '</b>' +
              '<small class="shop-card-desc">' + U.esc(row.item.desc) + '</small>' +
              '</div>' +
              '<div class="shop-card-foot">' +
              '<span class="shop-price">' + UI.icon('coin') + SW.game.economy.price(row.item.id, 'sell') + '</span>' +
              '<button class="metal" data-act="sell" data-uid="' + row.entry.uid + '">Продать</button>' +
              '</div></article>';
          }).join('') : S.empty('Нечего продавать', 'В инвентаре нет предметов для продажи.')) + '</div>') +
        '</div></div>';
    },
    enter: function () { shopTab = 'buy'; S.watchGame(); },
    leave: function () { S.unwatchGame(); },
    actions: {
      tab: function (el) { shopTab = el.dataset.id; SW.router.rerender(); },
      buy: function (el) {
        const result = SW.game.economy.buy(el.dataset.id, 1);
        if (!result.ok) { SW.ui.toast(result.reason, 'danger', 3200); return; }
        SW.ui.toast('Куплено: ' + (SW.data.item(el.dataset.id) || {}).name, 'success');
        SW.router.rerender();
      },
      sell: function (el) {
        const result = SW.game.economy.sell(el.dataset.uid, 1);
        if (!result.ok) { SW.ui.toast(result.reason, 'danger', 3200); return; }
        SW.ui.toast('Продано за ' + result.total + ' кредитов.', 'success');
        SW.router.rerender();
      }
    }
  });
})();
