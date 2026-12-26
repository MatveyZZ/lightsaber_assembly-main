'use strict';
/* Экран заказов мастерской (STAGE-2-PLAN §5.2.3): предложения, активные заказы
   и история. Только чтение данных и действия через SW.game.orders. */
(function () {
  const SW = window.SW;
  const U = SW.util;
  const UI = SW.ui;
  const S = SW.screens;

  let tab = 'offers';

  const TABS = [
    { id: 'offers', name: 'Предложения' },
    { id: 'active', name: 'Активные' },
    { id: 'supply', name: 'Снабжение' },
    { id: 'history', name: 'История' }
  ];

  const STATE_LABEL = { done: 'Сдан', expired: 'Просрочен', declined: 'Отклонён' };

  function clientName(id) {
    const client = SW.data.workshop.clientType(id);
    return client ? client.name : id;
  }

  function planetName(id) {
    const planet = SW.data.world.planet(id);
    return planet ? planet.name : id;
  }

  /* Требования заказа человеческим языком (§5.2.1). */
  function reqLines(req) {
    const lines = [];
    const parts = SW.data.parts;
    const QUALITY = SW.data.workshop.QUALITY;
    if (req.minQuality) lines.push('Качество не ниже «' + ((QUALITY[req.minQuality] || {}).name || '') + '»');
    if (req.minStats) {
      if (req.minStats.damage) lines.push('Урон не ниже ' + req.minStats.damage);
      if (req.minStats.speed) lines.push('Скорость не ниже ' + req.minStats.speed);
      if (req.minStats.stability) lines.push('Стабильность не ниже ' + req.minStats.stability);
    }
    if (req.mods) lines.push('Модов не меньше ' + req.mods);
    if (req.handle != null) lines.push('Рукоять: «' + ((parts.handles[req.handle] || {}).name || req.handle) + '»');
    if (req.emitter != null) lines.push('Эмиттер: «' + ((parts.emitters[req.emitter] || {}).name || req.emitter) + '»');
    if (req.crystal != null) lines.push('Кристалл: «' + ((parts.crystals[req.crystal] || {}).name || req.crystal) + '»');
    if (req.hue) lines.push('Оттенок ' + req.hue[0] + '°–' + req.hue[1] + '°');
    if (!lines.length) lines.push('Любой меч');
    return lines;
  }

  function rewardLines(reward) {
    const lines = [
      '<span class="ord-r">' + UI.icon('coin') + '<b>' + U.fmt(reward.credits) + '</b></span>',
      '<span class="ord-r">' + UI.icon('star') + '<b>' + reward.xp + '</b></span>'
    ];
    (reward.items || []).forEach(function (item) {
      const def = SW.data.item(item.id);
      lines.push('<span class="ord-r">' + UI.icon('bag') + U.esc(def ? def.name : item.id) + ' ×' + item.qty + '</span>');
    });
    return lines;
  }

  /* Метки постоянного клиента со счётчиком сданных заказов (§4.17). */
  function permanentTag(clientId, permanent) {
    if (!permanent) return '';
    const done = SW.game.orders.clientStat(clientId).done;
    return '<span class="ord-perm" title="Этот клиент уже не раз заказывал клинки">' +
      UI.icon('star') + 'Постоянный клиент · сдано ' + done + '</span>';
  }

  function offerCard(offer, canAccept, acceptHint) {
    return '<article class="ord-card">' +
      '<div class="ord-head">' + UI.icon('user') + '<b>' + U.esc(clientName(offer.clientId)) + '</b>' +
      '<span class="ord-type">' + U.esc(offer.type) + '</span>' +
      '<span class="ord-planet">' + UI.icon('planet') + U.esc(planetName(offer.planet)) + '</span></div>' +
      permanentTag(offer.clientId, offer.permanent) +
      '<ul class="ord-req">' + reqLines(offer.req).map(function (line) { return '<li>' + U.esc(line) + '</li>'; }).join('') + '</ul>' +
      '<div class="ord-days">Срок: <b>' + offer.days + '</b> игровых дней</div>' +
      '<div class="ord-reward">' + rewardLines(offer.reward).join('') + '</div>' +
      '<div class="ord-foot">' +
      '<button class="metal primary" data-act="accept" data-id="' + U.esc(offer.id) + '" ' +
      (canAccept ? '' : 'disabled title="' + U.esc(acceptHint) + '"') + '>Принять</button>' +
      '<button class="metal" data-act="decline" data-id="' + U.esc(offer.id) + '">Отклонить</button>' +
      '</div></article>';
  }

  function swordOptions(reservedId) {
    const swords = SW.workshop.save.list();
    if (!swords.length) return '';
    const QUALITY = SW.data.workshop.QUALITY;
    return swords.map(function (sword) {
      const tier = (QUALITY[U.int(sword.quality, 0, QUALITY.length - 1)] || {}).name || 'Обычное';
      /* Зарезервированный меч выбран в списке: иначе разборка блокируется
         для одного меча, а экран показывает другой. */
      const selected = reservedId && sword.id === reservedId ? ' selected' : '';
      return '<option value="' + U.esc(sword.id) + '"' + selected + '>' +
        U.esc(sword.name) + ' · ' + U.esc(tier) + '</option>';
    }).join('');
  }

  function activeCard(order) {
    const day = SW.game.orders.day();
    const left = order.dueDay - day;
    const swords = SW.workshop.save.list();
    const hasSwords = swords.length > 0;
    return '<article class="ord-card ord-active">' +
      '<div class="ord-head">' + UI.icon('user') + '<b>' + U.esc(clientName(order.clientId)) + '</b>' +
      '<span class="ord-type">' + U.esc(order.type) + '</span></div>' +
      permanentTag(order.clientId, order.permanent) +
      '<div class="ord-due ' + (left <= 1 ? 'ord-due-warn' : '') + '">' +
      (left <= 0 ? 'Срок истёк' : left === 1 ? 'Остался 1 день' : 'Осталось ' + left + ' дн.') + '</div>' +
      '<ul class="ord-req">' + reqLines(order.req).map(function (line) { return '<li>' + U.esc(line) + '</li>'; }).join('') + '</ul>' +
      '<div class="ord-reward">' + rewardLines(order.reward).join('') + '</div>' +
      (hasSwords
        ? '<div class="ord-sword"><label for="ord-sword-' + U.esc(order.id) + '">Меч из каталога</label>' +
          '<select id="ord-sword-' + U.esc(order.id) + '">' + swordOptions(order.swordId) + '</select></div>' +
          '<div class="ord-foot">' +
          '<button class="metal" data-act="check" data-id="' + U.esc(order.id) + '">Проверить меч</button>' +
          '<button class="metal primary" data-act="deliver" data-id="' + U.esc(order.id) + '">Сдать</button>' +
          '</div>'
        : '<p class="ord-note">Мечей нет. Соберите клинок в каталоге, чтобы сдать заказ.</p>') +
      '</article>';
  }

  /* ---------- Вкладка «Снабжение» (§9.2.3) ---------- */

  const TIER_NAMES = { base: 'Базовые', rare: 'Редкие', costly: 'Дорогие' };

  function discountLine(discount) {
    const parts = [];
    if (discount.rep) parts.push('репутация −' + Math.round(discount.rep * 100) + '%');
    if (discount.storage) parts.push('склад −' + Math.round(discount.storage * 100) + '%');
    const total = '−' + Math.round(discount.total * 100) + '%';
    return '<div class="sup-discount">' + UI.icon('coin') +
      '<span>Скидка поставщика: <b>' + total + '</b>' +
      (parts.length ? ' (' + parts.join(' + ') + ')' : '') +
      (discount.capped ? ' — упор в максимум 25%' : '') + '</span></div>';
  }

  function supplyCard(row) {
    const discounted = row.price < row.base;
    return '<article class="ord-card sup-card">' +
      '<div class="ord-head">' + UI.icon('bag') + '<b>' + U.esc(row.item.name) + '</b>' +
      '<span class="ord-type">' + U.esc(TIER_NAMES[row.tier] || 'Базовые') + '</span></div>' +
      '<p class="ord-note">' + U.esc(row.item.desc) + '</p>' +
      '<div class="ord-reward"><span class="ord-r">' + UI.icon('coin') +
      (discounted ? '<s class="sup-base">' + U.fmt(row.base) + '</s> ' : '') +
      '<b>' + U.fmt(row.price) + '</b> кредитов</span></div>' +
      '<div class="ord-foot">' +
      '<button class="metal primary" data-act="buy" data-id="' + U.esc(row.id) + '">Купить</button>' +
      '</div></article>';
  }

  function supplyBody(summary) {
    const pools = summary.pools.map(function (pool) {
      return '<span class="sup-pool ' + (pool.open ? 'sup-pool-open' : 'sup-pool-locked') + '" ' +
        'title="' + (pool.open ? 'Доступно' : 'Нужна репутация ' + pool.minRep) + '">' +
        (pool.open ? UI.icon('check') : UI.icon('lock')) + U.esc(pool.name) +
        (pool.open ? '' : ' · реп. ' + pool.minRep) + '</span>';
    }).join('');
    return discountLine(summary.discount) +
      '<div class="sup-pools">' + pools + '</div>' +
      (summary.items.length
        ? '<div class="orders-grid">' + summary.items.map(supplyCard).join('') + '</div>'
        : S.empty('Поставка на сегодня распродана', 'Новые позиции приходят в начале следующего игрового дня.')) +
      '<p class="orders-note">Поставщик мастерской не связан с магазинами NPC: базовые материалы доступны всегда, ' +
      'редкие позиции открываются с репутацией 20, дорогие — с 50.</p>';
  }

  function historyRow(entry) {
    return '<div class="ord-history">' +
      '<span class="ord-h-state ord-h-' + U.esc(entry.state) + '">' + U.esc(STATE_LABEL[entry.state] || entry.state) + '</span>' +
      '<span class="ord-h-client">' + UI.icon('user') + U.esc(clientName(entry.clientId)) + '</span>' +
      '<span class="ord-h-type">' + U.esc(entry.type) + '</span>' +
      '<span class="ord-h-day">День ' + entry.day + '</span>' +
      (entry.swordName ? '<span class="ord-h-sword">' + U.esc(entry.swordName) + '</span>' : '') +
      (entry.state === 'done' ? '<span class="ord-h-reward">' + UI.icon('coin') + U.fmt(entry.credits) + '</span>' : '') +
      '</div>';
  }

  function head(summary) {
    const repPct = U.clamp(summary.rep, 0, 100);
    return '<header class="screen-head orders-head">' +
      '<span class="eyebrow">Мастерская</span><h1>Заказы</h1>' +
      '<p>Клиенты платят за готовые клинки. Сроки идут по игровым дням: исследование, перелёт, отдых и крафт тратят день.</p>' +
      '<div class="orders-meta">' +
      '<span class="tag big">' + UI.icon('scroll') + 'День ' + summary.day + '</span>' +
      '<span class="tag ' + (summary.active >= summary.limit ? 'danger' : '') + '">' + UI.icon('bag') +
      'Активные ' + summary.active + '/' + summary.limit + '</span>' +
      '<span class="tag">' + UI.icon('star') + U.esc(summary.repTier.name) + '</span>' +
      '</div>' +
      '<div class="orders-rep">' + UI.bar(repPct, 100, 'rep', 'Репутация мастерской: ' + summary.rep + '/100') + '</div>' +
      '</header>';
  }

  function tabs() {
    return '<div class="inv-tabs orders-tabs">' + TABS.map(function (item) {
      return '<button class="inv-tab ' + (tab === item.id ? 'active' : '') + '" data-act="tab" data-id="' + item.id + '">' + item.name + '</button>';
    }).join('') + '</div>';
  }

  function body() {
    const d = SW.game.data;
    if (!d) return S.lockedPanel('Нет персонажа', 'Создайте персонажа, чтобы принимать заказы.', 'create');

    const summary = SW.game.orders.summary();
    const canAccept = summary.active < summary.limit && SW.workshop.save.list().length < SW.config.maxSwords;
    const acceptHint = summary.active >= summary.limit
      ? 'Достигнут лимит активных заказов'
      : 'Каталог мечей полон';

    let content = '';
    if (tab === 'offers') {
      content = summary.offers.length
        ? '<div class="orders-grid">' + summary.offers.map(function (offer) { return offerCard(offer, canAccept, acceptHint); }).join('') + '</div>'
        : S.empty('Предложений нет', 'Новые предложения приходят в начале следующего игрового дня. Либо примите один из активных заказов.');
    } else if (tab === 'active') {
      content = summary.activeOrders.length
        ? '<div class="orders-grid">' + summary.activeOrders.map(activeCard).join('') + '</div>'
        : S.empty('Активных заказов нет', 'Примите предложение на вкладке «Предложения».');
    } else if (tab === 'supply') {
      content = supplyBody(summary.supply);
    } else {
      content = summary.history.length
        ? '<div class="orders-history">' + summary.history.map(historyRow).join('') + '</div>'
        : S.empty('История пуста', 'Сданные, отклонённые и просроченные заказы появятся здесь.');
    }

    return head(summary) + tabs() + content +
      '<div class="orders-foot"><p class="muted">' +
      (tab === 'supply'
        ? 'Покупка у поставщика не влияет на репутацию. Три NPC-магазина работают как раньше.'
        : tab === 'offers'
          /* Правило качества указано один раз здесь, а не на каждой карточке. */
          ? 'Награда растёт на 25% за каждую ступень качества выше Обычного. Отказ не снижает репутацию.'
          : 'Отказ не снижает репутацию. Просрочка отнимает 2 очка репутации, но не забирает предметы и кредиты.') +
      '</p>' +
      '<button class="metal" data-nav="catalog">' + UI.icon('sword') + 'Каталог</button></div>';
  }

  function selectedSword(orderId) {
    const pick = document.getElementById('ord-sword-' + orderId);
    if (!pick || !pick.value) {
      SW.ui.toast('Выберите меч из каталога.', 'danger', 2600);
      return null;
    }
    return SW.workshop.save.find(pick.value);
  }

  function issueDialog(title, issues) {
    SW.ui.dialog({
      title: title,
      body: issues && issues.length
        ? '<ul class="ord-issues">' + issues.map(function (line) { return '<li>' + U.esc(line) + '</li>'; }).join('') + '</ul>'
        : '<p>Меч подходит под требования заказа.</p>',
      actions: [{ label: 'Понятно', cls: 'primary' }]
    });
  }

  SW.router.add('orders', {
    name: 'orders', title: 'Заказы', className: 'app game-app fixed-scene orders-app', shell: true,
    view: function () { return S.frame('orders-screen', body()); },
    enter: function () {
      /* Сначала подписка: expire/refreshOffers вызывают changed('orders'),
         а перерисовка экрана идёт через подписчика (S.watchGame). */
      S.watchGame();
      /* Просрочка и новые предложения — только на входе на экран, не при загрузке. */
      SW.game.orders.expire({ toast: true });
      SW.game.orders.refreshOffers();
      /* Ассортимент поставщика обновляется при смене дня (идемпотентно). */
      SW.game.orders.supply.refresh();
    },
    leave: function () { S.unwatchGame(); },
    onChange: function (event) {
      const el = event.target;
      if (!el.id || el.id.indexOf('ord-sword-') !== 0) return;
      /* Выбор меча резервирует его под заказ: разборка блокируется (§4.9). */
      if (el.value) SW.game.orders.reserve(el.id.slice('ord-sword-'.length), el.value);
    },
    actions: {
      tab: function (el) { tab = el.dataset.id; SW.router.rerender(); },
      buy: function (el) {
        const result = SW.game.orders.supply.buy(el.dataset.id, 1);
        if (!result.ok) { SW.ui.toast(result.reason, 'danger', 3000); return; }
        const item = SW.data.item(result.itemId);
        SW.ui.toast('Куплено: ' + (item ? item.name : result.itemId) + ' ×' + result.qty + ' за ' + result.total + ' кр.', 'success', 2600);
        SW.router.rerender();
      },
      accept: function (el) {
        const result = SW.game.orders.accept(el.dataset.id);
        if (!result.ok) { SW.ui.toast(result.reason, 'danger', 3200); return; }
        SW.ui.toast('Заказ принят: срок ' + result.order.days + ' дн.', 'success', 3000);
        SW.router.rerender();
      },
      decline: function (el) {
        const result = SW.game.orders.decline(el.dataset.id);
        if (!result.ok) { SW.ui.toast(result.reason, 'danger', 3200); return; }
        SW.ui.toast('Предложение отклонено.', 'success', 2400);
        SW.router.rerender();
      },
      check: function (el) {
        const order = SW.game.orders.order(el.dataset.id);
        const sword = selectedSword(el.dataset.id);
        if (!order || !sword) return;
        issueDialog('Проверка меча', SW.game.orders.check(order, sword).issues);
      },
      deliver: function (el) {
        const sword = selectedSword(el.dataset.id);
        if (!sword) return;
        const result = SW.game.orders.deliver(el.dataset.id, sword.id);
        if (!result.ok) {
          if (result.issues) issueDialog('Заказ не принят', result.issues);
          else SW.ui.toast(result.reason, 'danger', 3200);
          SW.router.rerender();
          return;
        }
        SW.ui.toast('Заказ сдан: +' + result.credits + ' кредитов, +' + result.xp + ' опыта, репутация +' + result.rep + '.', 'reward', 3800);
        SW.router.rerender();
      }
    }
  });
})();