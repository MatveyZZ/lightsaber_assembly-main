'use strict';
/* Система заказов мастерской (STAGE-2-PLAN §5.2): предложения, приём, сдача,
   просрочка и репутация мастерской (§4.14). Игровой день — §4.1.1.
   Инвентарь, конструктор и архитектура боя не затрагиваются. */
(function () {
  const SW = window.SW;
  const U = SW.util;

  const orders = SW.game.orders = {};

  /* Индекс ступени «Мастерское» в QUALITY (награда +6 за качество не ниже неё). */
  const MASTER_TIER = 3;

  function data() { return SW.game.data; }

  /* ---------- Основные выборки ---------- */

  orders.day = function () { return SW.game.day.current(); };

  /* Базовый лимит активных заказов 2 + улучшения договорного стола (§4.7, §5.2.2). */
  orders.activeLimit = function () {
    return 2 + (SW.game.upgrades ? SW.game.upgrades.value('desk') : 0);
  };

  /* Репутация мастерской: 0..100 и ступень (§4.14.2). */
  orders.rep = function () {
    const d = data();
    const value = d ? U.clamp(Number(d.workshopUp.rep) || 0, 0, 100) : 0;
    return { value: value, tier: SW.data.workshop.repTier(value) };
  };

  orders.clientStat = function (clientId) {
    const d = data();
    const stat = d && d.orders.clients ? d.orders.clients[clientId] : null;
    return stat && typeof stat === 'object'
      ? { done: stat.done || 0, failed: stat.failed || 0, permanent: !!stat.permanent }
      : { done: 0, failed: 0, permanent: false };
  };

  orders.offers = function () {
    const d = data();
    return d ? d.orders.offers.slice() : [];
  };

  orders.offer = function (id) {
    const d = data();
    if (!d) return null;
    return d.orders.offers.filter(function (o) { return o.id === id; })[0] || null;
  };

  orders.active = function () {
    const d = data();
    if (!d) return [];
    return Object.keys(d.orders.active).map(function (key) { return d.orders.active[key]; });
  };

  orders.order = function (id) {
    const d = data();
    return d && d.orders.active ? d.orders.active[id] || null : null;
  };

  orders.history = function () {
    const d = data();
    return d ? d.orders.history.slice() : [];
  };

  /* ---------- Генерация предложений (§4.2) ---------- */

  function pickPlanet() {
    const d = data();
    const visited = (d.galaxy.visited || []).filter(function (id) { return !!SW.data.world.planet(id); });
    const pool = visited.length ? visited : SW.data.world.planets.map(function (p) { return p.id; });
    return U.pick(pool);
  }

  /* 0..2 позиции наград из пула существующих предметов (§9.2.2). */
  function rewardItems() {
    const count = U.rand(0, 2);
    const items = [];
    const pool = SW.data.workshop.ORDER_REWARD_POOL;
    for (let i = 0; i < count; i++) {
      const id = U.pick(pool);
      if (items.some(function (x) { return x.id === id; })) continue;
      items.push({ id: id, qty: U.rand(1, 2) });
    }
    return items;
  }

  function makeOffer(clientTypeId, template, day) {
    const client = SW.data.workshop.clientType(clientTypeId) || { reward: 1, minQuality: 0 };
    const permanent = orders.clientStat(clientTypeId).permanent;
    const req = Object.assign({}, template.req);
    if (req.minStats) req.minStats = Object.assign({}, req.minStats);
    /* Минимальное качество: максимум из шаблона и категории заказчика. */
    req.minQuality = Math.max(req.minQuality || 0, client.minQuality || 0);
    /* Постоянный клиент: повышенный интерес (§4.17) — конкретная деталь,
       конкретный кристалл, минимальное качество, узкий оттенок. */
    if (permanent) {
      req.handle = U.rand(0, 4);
      req.crystal = U.rand(0, 6);
      req.minQuality = Math.max(req.minQuality, 1);
      const center = U.rand(40, 320);
      req.hue = [center - 30, center + 30];
    }
    const days = U.rand(template.days[0], template.days[1]);
    const reward = {
      credits: Math.round(template.base * client.reward * (permanent ? 1.2 : 1)),
      xp: 0,
      items: rewardItems()
    };
    reward.xp = Math.round(reward.credits * 0.6);
    return {
      id: U.uid('order'),
      clientId: clientTypeId,
      clientType: clientTypeId,
      planet: pickPlanet(),
      templateId: template.id,
      type: template.type,
      req: req,
      days: days,
      reward: reward,
      state: 'offer',
      createdAt: U.now(),
      day: day,
      dueDay: null,
      permanent: permanent
    };
  }

  /* Предложения фиксируются на игровой день: повторный вызов в тот же день
     ничего не меняет (§4.2, риск «бесконечный переклик» §5.6). */
  orders.refreshOffers = function () {
    const d = data();
    if (!d) return [];
    const day = orders.day();
    if (d.orders.offersDay === day) return d.orders.offers;

    d.orders.offers = [];
    d.orders.offersDay = day;

    /* При достигнутом лимите активных новые предложения не генерируются. */
    if (orders.active().length >= orders.activeLimit()) {
      SW.game.changed('orders');
      return [];
    }

    const templates = SW.data.workshop.ORDER_TEMPLATES.filter(function (t) { return t.id !== 'story'; });
    const clients = SW.data.workshop.CLIENT_TYPES.filter(function (c) {
      return c.weight > 0 && orders.rep().value >= c.minRep;
    });
    if (!clients.length || !templates.length) return [];

    const used = {};
    const offers = [];
    let guard = 0;
    /* 3 предложения: категория по весам, шаблон случайно; пара не повторяется. */
    while (offers.length < 3 && guard < 60) {
      guard++;
      const clientId = U.weighted(clients.map(function (c) { return [c.id, c.weight]; }));
      const template = U.pick(templates);
      const key = clientId + '|' + template.id;
      if (used[key]) continue;
      used[key] = true;
      offers.push(makeOffer(clientId, template, day));
    }

    /* Постоянный клиент приводит одно дополнительное предложение (§4.2, §4.17). */
    const permanentIds = Object.keys(d.orders.clients).filter(function (id) {
      return d.orders.clients[id] && d.orders.clients[id].permanent && SW.data.workshop.clientType(id);
    });
    if (permanentIds.length) {
      offers.push(makeOffer(U.pick(permanentIds), U.pick(templates), day));
    }

    d.orders.offers = offers;
    SW.game.changed('orders');
    return offers;
  };

  /* ---------- Приём и отказ ---------- */

  orders.accept = function (id) {
    const d = data();
    if (!d) return { ok: false, reason: 'Нет персонажа.' };
    const offer = orders.offer(id);
    if (!offer) return { ok: false, reason: 'Предложение не найдено.' };
    if (orders.active().length >= orders.activeLimit()) {
      return { ok: false, reason: 'Достигнут лимит активных заказов.' };
    }
    /* Каталог полон: сдать будущий меч не из чего, приём блокируется (§5.6). */
    if (SW.workshop.save.list().length >= SW.config.maxSwords) {
      return { ok: false, reason: 'Каталог мечей полон. Освободите слот, чтобы принять заказ.' };
    }
    const order = Object.assign({}, offer, {
      state: 'active',
      req: Object.assign({}, offer.req),
      reward: Object.assign({}, offer.reward),
      acceptedDay: orders.day(),
      dueDay: orders.day() + offer.days
    });
    d.orders.offers = d.orders.offers.filter(function (o) { return o.id !== id; });
    d.orders.active[order.id] = order;
    SW.game.changed('orders');
    SW.events.emit('order:accepted', { id: order.id });
    return { ok: true, order: order };
  };

  /* Отказ не меняет репутацию (§4.14.2). */
  orders.decline = function (id) {
    const d = data();
    if (!d) return { ok: false, reason: 'Нет персонажа.' };
    const offer = orders.offer(id);
    if (!offer) return { ok: false, reason: 'Предложение не найдено.' };
    d.orders.offers = d.orders.offers.filter(function (o) { return o.id !== id; });
    pushHistory(d, offer, 'declined', null, 0);
    d.workshopUp.declined = (d.workshopUp.declined || 0) + 1;
    SW.game.changed('orders');
    SW.events.emit('order:declined', { id: id });
    return { ok: true };
  };

  /* ---------- Проверка требований (§5.2.2) ---------- */

  function tierName(index) {
    const tier = SW.data.workshop.QUALITY[U.int(index, 0, SW.data.workshop.QUALITY.length - 1)];
    return tier ? tier.name : 'Обычное';
  }

  orders.check = function (order, sword) {
    const issues = [];
    if (!order || !sword) return { ok: false, issues: ['Меч не найден.'] };
    const req = order.req || {};
    const stats = SW.game.derived.sword(sword);
    const mods = SW.game.modsFor(sword.id);
    const parts = SW.data.parts;

    if (req.minQuality != null && (sword.quality || 0) < req.minQuality) {
      issues.push('Качество ниже «' + tierName(req.minQuality) + '»: у меча «' + tierName(sword.quality) + '».');
    }
    if (req.minStats) {
      if (req.minStats.damage != null && stats.damage < req.minStats.damage) {
        issues.push('Урон ниже ' + req.minStats.damage + ': у меча ' + stats.damage + '.');
      }
      if (req.minStats.speed != null && stats.speed < req.minStats.speed) {
        issues.push('Скорость ниже ' + req.minStats.speed + ': у меча ' + stats.speed + '.');
      }
      if (req.minStats.stability != null && stats.stability < req.minStats.stability) {
        issues.push('Стабильность ниже ' + req.minStats.stability + ': у меча ' + stats.stability + '.');
      }
    }
    if (req.mods != null && mods.length < req.mods) {
      issues.push('Нужно модов: ' + req.mods + ', у меча ' + mods.length + '.');
    }
    if (req.handle != null && sword.handle !== req.handle) {
      issues.push('Нужна рукоять «' + ((parts.handles[req.handle] || {}).name || req.handle) + '».');
    }
    if (req.emitter != null && sword.emitter !== req.emitter) {
      issues.push('Нужен эмиттер «' + ((parts.emitters[req.emitter] || {}).name || req.emitter) + '».');
    }
    if (req.crystal != null && sword.crystal !== req.crystal) {
      issues.push('Нужен кристалл «' + ((parts.crystals[req.crystal] || {}).name || req.crystal) + '».');
    }
    if (req.hue && (sword.hue < req.hue[0] || sword.hue > req.hue[1])) {
      issues.push('Оттенок вне диапазона ' + req.hue[0] + '°–' + req.hue[1] + '°: у меча ' + sword.hue + '°.');
    }
    return { ok: issues.length === 0, issues: issues };
  };

  /* ---------- Сдача (§5.2.2) ---------- */

  /* Итоговая награда по формуле §9.2.2: качество сданного меча и статус
     постоянного клиента. Репутация на размер награды не влияет. */
  function finalReward(order, sword) {
    const template = SW.data.workshop.orderTemplate(order.templateId) || { base: 60 };
    const client = SW.data.workshop.clientType(order.clientId) || { reward: 1 };
    const tier = U.int(sword.quality, 0, SW.data.workshop.QUALITY.length - 1);
    const credits = Math.round(template.base * client.reward * (1 + tier * 0.25) * (order.permanent ? 1.2 : 1));
    return { credits: credits, xp: Math.round(credits * 0.6) };
  }

  /* Резерв меча под активный заказ (§4.9): экран фиксирует выбранный меч,
     разборка такого меча блокируется. Аддитивно: поле swordId в active-заказе.
     changed() не вызывается: резерв не влияет на отрисовку экрана заказов,
     а перерисовка сбрасывала бы выбор меча в списке. */
  orders.reserve = function (orderId, swordId) {
    const d = data();
    if (!d || !d.orders.active[orderId]) return false;
    d.orders.active[orderId].swordId = swordId || null;
    return true;
  };

  orders.deliver = function (orderId, swordId) {
    const d = data();
    if (!d) return { ok: false, reason: 'Нет персонажа.' };
    const order = d.orders.active[orderId];
    if (!order) return { ok: false, reason: 'Заказ не найден или уже закрыт.' };
    if (order.state === 'done') return { ok: false, reason: 'Заказ уже сдан.' };
    /* Просроченный заказ сначала уходит в историю (§4.1.4), награда не выдаётся. */
    if (orders.day() > order.dueDay) {
      orders.expire({ toast: false });
      return { ok: false, reason: 'Заказ просрочен.' };
    }
    const sword = SW.workshop.save.find(swordId);
    if (!sword) return { ok: false, reason: 'Меч не найден.' };
    /* Экипированный меч сдать нельзя: игрок должен сначала его снять. */
    if (d.inventory.equipped.swordId === swordId) {
      return { ok: false, reason: 'Сначала снимите меч с экипировки.' };
    }
    const check = orders.check(order, sword);
    if (!check.ok) return { ok: false, reason: check.issues[0], issues: check.issues };

    const reward = finalReward(order, sword);
    /* Репутация: +8 за сюжетный, +6 при качестве не ниже Мастерского, иначе +4. */
    let repDelta = 4;
    if (order.templateId === 'story') repDelta = 8;
    else if ((sword.quality || 0) >= MASTER_TIER) repDelta = 6;

    SW.workshop.save.remove(swordId);
    SW.game.addCredits(reward.credits, 'Заказ: ' + order.type);
    SW.game.addXp(reward.xp);
    if (order.reward.items && order.reward.items.length) {
      SW.game.inventory.addRewards(order.reward.items, { silent: true });
    }

    d.workshopUp.rep = U.clamp((d.workshopUp.rep || 0) + repDelta, 0, 100);
    d.workshopUp.delivered = (d.workshopUp.delivered || 0) + 1;

    const stat = orders.clientStat(order.clientId);
    stat.done++;
    if (stat.done >= 3 && !stat.permanent) {
      stat.permanent = true;
      const client = SW.data.workshop.clientType(order.clientId);
      SW.ui.toast('Постоянный клиент: ' + (client ? client.name : order.clientId), 'reward', 3600);
    }
    d.orders.clients[order.clientId] = stat;

    pushHistory(d, order, 'done', sword, reward.credits);
    delete d.orders.active[orderId];

    SW.game.changed('orders');
    SW.events.emit('order:delivered', { id: orderId, credits: reward.credits, rep: repDelta });
    return { ok: true, credits: reward.credits, xp: reward.xp, rep: repDelta };
  };

  /* ---------- Просрочка (§4.1.3) ---------- */

  /* Предметы, кредиты и мечи не отнимаются; репутация −2 (не ниже 0).
     Тосты показываются только по действию игрока или на входе на экран,
     но не при загрузке (§5.2.2). */
  orders.expire = function (options) {
    const d = data();
    if (!d) return { ok: true, expired: 0 };
    options = options || {};
    const day = orders.day();
    let expired = 0;
    Object.keys(d.orders.active).forEach(function (id) {
      const order = d.orders.active[id];
      if (!order || order.state !== 'active' || day <= order.dueDay) return;
      d.workshopUp.rep = U.clamp((d.workshopUp.rep || 0) - 2, 0, 100);
      d.workshopUp.expired = (d.workshopUp.expired || 0) + 1;
      const stat = orders.clientStat(order.clientId);
      stat.failed++;
      d.orders.clients[order.clientId] = stat;
      pushHistory(d, order, 'expired', null, 0);
      delete d.orders.active[id];
      expired++;
      if (options.toast) {
        const client = SW.data.workshop.clientType(order.clientId);
        SW.ui.toast('Заказ просрочен: ' + (client ? client.name : order.clientId) + '. Репутация −2.', 'danger', 3600);
      }
    });
    if (expired) {
      SW.game.changed('orders');
      SW.events.emit('order:expired', { count: expired });
    }
    return { ok: true, expired: expired };
  };

  /* ---------- Служебное ---------- */

  function pushHistory(d, order, state, sword, credits) {
    d.orders.history.unshift({
      id: order.id,
      clientId: order.clientId,
      clientType: order.clientId,
      templateId: order.templateId,
      type: order.type,
      state: state,
      day: orders.day(),
      reward: order.reward,
      credits: credits || 0,
      swordName: sword ? sword.name : null,
      permanent: !!order.permanent
    });
    d.orders.history = d.orders.history.slice(0, 30);
  }

  /* ---------- Поставщик мастерской (§9.2.3) ----------
     Отдельный поставщик, существующие NPC-магазины не затрагиваются.
     Ассортимент — 3 позиции в игровой день, обновляется при смене дня;
     редкие позиции доступны с репутации 20, дорогие — с 50.
     Скидка: репутация 5% с 40 и 10% с 70, склад −5/−10/−15%,
     суммарно не более −25%. Покупка — через economy.buy(). */

  const supply = orders.supply = {};

  const RULES = SW.data.workshop.SUPPLY_RULES;

  function supplyState() {
    const d = data();
    if (!d) return null;
    if (!d.orders.supply || typeof d.orders.supply !== 'object') d.orders.supply = { day: 0, items: [] };
    if (!Array.isArray(d.orders.supply.items)) d.orders.supply.items = [];
    return d.orders.supply;
  }

  /* Доступные сейчас позиции поставщика (пул по репутации). */
  supply.pool = function () {
    const list = [];
    SW.data.workshop.supplyPool(orders.rep().value).forEach(function (tier) {
      tier.items.forEach(function (id) { if (SW.data.item(id)) list.push(id); });
    });
    return list;
  };

  /* Ступень позиции: base / rare / costly или null для предмета вне пула. */
  supply.tier = function (itemId) {
    const id = SW.data.workshop.supplyTierOf(itemId);
    if (!id) return null;
    const pool = SW.data.workshop.SUPPLY.filter(function (entry) { return entry.id === id; })[0];
    return orders.rep().value >= (pool ? pool.minRep : 0) ? id : null;
  };

  /* Скидка поставщика: скидка репутации отдельно, склада отдельно, итог ≤ 25%. */
  supply.discount = function () {
    const storage = SW.game.upgrades ? SW.game.upgrades.value('storage') : 0;
    const repValue = orders.rep().value;
    let repDiscount = 0;
    RULES.repDiscounts.forEach(function (rule) {
      if (repValue >= rule.minRep && rule.value > repDiscount) repDiscount = rule.value;
    });
    const raw = storage + repDiscount;
    const total = Math.min(raw, RULES.maxDiscount);
    return { storage: storage, rep: repDiscount, total: total, capped: raw > RULES.maxDiscount };
  };

  /* Итоговая цена позиции поставщика (базовая цена предмета со скидками). */
  supply.price = function (itemId) {
    const item = SW.data.item(itemId);
    if (!item) return 0;
    const discount = supply.discount();
    const mult = Math.max(1 - RULES.maxDiscount, 1 - discount.total);
    return Math.max(1, Math.round((item.price || 0) * mult));
  };

  /* Сегодняшний ассортимент (только чтение; генерация — supply.refresh()). */
  supply.items = function () {
    const state = supplyState();
    return state ? state.items.slice() : [];
  };

  supply.onOffer = function (itemId) {
    return supply.items().indexOf(itemId) > -1;
  };

  /* Предложения поставщика для экрана. */
  supply.offers = function () {
    return supply.items().map(function (id) {
      const item = SW.data.item(id);
      if (!item) return null;
      return {
        id: id,
        item: item,
        base: item.price || 0,
        price: supply.price(id),
        tier: SW.data.workshop.supplyTierOf(id) || 'base'
      };
    }).filter(Boolean);
  };

  /* Генерация ассортимента на день. Идемпотентна: повторный вызов в тот же
     день возвращает тот же список. Одна базовая позиция входит всегда,
     остальные две — из доступного по репутации пула без повторов. */
  supply.refresh = function () {
    const d = data();
    const state = supplyState();
    if (!d || !state) return [];
    const day = orders.day();
    if (state.day === day) return state.items;

    state.day = day;
    const basePool = (SW.data.workshop.SUPPLY[0] || { items: [] }).items.filter(function (id) { return !!SW.data.item(id); });
    const pool = supply.pool();
    const picked = [];
    if (basePool.length) picked.push(U.pick(basePool));
    let guard = 0;
    while (picked.length < RULES.perDay && pool.length && guard < 80) {
      guard++;
      const id = U.pick(pool);
      if (picked.indexOf(id) === -1) picked.push(id);
    }
    state.items = picked;
    SW.game.changed('orders');
    return state.items.slice();
  };

  /* Покупка у поставщика: позиция дня, кредиты, место в инвентаре. */
  supply.buy = function (itemId, qty) {
    const d = data();
    if (!d) return { ok: false, reason: 'Нет персонажа.' };
    const item = SW.data.item(itemId);
    if (!item) return { ok: false, reason: 'Товар не найден.' };
    if (!supply.onOffer(itemId)) return { ok: false, reason: 'Этой позиции нет в сегодняшней поставке.' };
    if (!supply.tier(itemId)) return { ok: false, reason: 'Позиция недоступна при текущей репутации.' };
    const amount = Math.max(1, Math.round(qty || 1));
    const unit = supply.price(itemId);
    const result = SW.game.economy.buy(itemId, amount, { price: unit, reason: 'Поставщик: ' + item.name });
    if (!result.ok) return result;
    return { ok: true, itemId: itemId, qty: amount, unit: unit, total: result.total };
  };

  /* Сводка поставщика для экрана. */
  supply.summary = function () {
    return {
      day: orders.day(),
      items: supply.offers(),
      discount: supply.discount(),
      pools: SW.data.workshop.SUPPLY.map(function (entry) {
        return {
          id: entry.id,
          name: entry.name,
          minRep: entry.minRep,
          open: orders.rep().value >= entry.minRep,
          count: entry.items.length
        };
      })
    };
  };

  /* Сводка для экрана заказов. */
  orders.summary = function () {
    const rep = orders.rep();
    return {
      day: orders.day(),
      rep: rep.value,
      repTier: rep.tier,
      active: orders.active().length,
      limit: orders.activeLimit(),
      offers: orders.offers(),
      activeOrders: orders.active(),
      history: orders.history(),
      supply: supply.summary()
    };
  };
})();