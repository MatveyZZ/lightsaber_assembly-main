'use strict';
/* Credits, shops, buying and selling with transaction history. */
(function () {
  const SW = window.SW;
  const U = SW.util;

  const eco = SW.game.economy = {};

  function data() { return SW.game.data; }

  eco.price = function (itemId, kind) {
    const item = SW.data.item(itemId);
    if (!item) return 0;
    let price = item.price || 0;
    if (kind === 'sell') price = Math.max(1, Math.round(price * 0.5));
    return price;
  };

  eco.canAfford = function (total) {
    return !!data() && data().player.credits >= total;
  };

  eco.buy = function (itemId, qty) {
    if (!data()) return { ok: false, reason: 'Нет персонажа.' };
    const item = SW.data.item(itemId);
    if (!item) return { ok: false, reason: 'Товар не найден.' };
    const amount = Math.max(1, Math.round(qty || 1));
    const total = eco.price(itemId) * amount;
    if (!eco.canAfford(total)) return { ok: false, reason: 'Недостаточно кредитов.' };
    if (SW.game.inventory.free() < 1 && !SW.game.inventory.has(itemId, 1)) {
      return { ok: false, reason: 'В инвентаре нет места.' };
    }
    if (!SW.game.inventory.add(itemId, amount, { silent: true })) {
      return { ok: false, reason: 'Не удалось добавить предмет.' };
    }
    SW.game.addCredits(-total, 'Покупка: ' + item.name);
    SW.game.changed('buy');
    return { ok: true, total: total };
  };

  eco.sell = function (uid, qty) {
    if (!data()) return { ok: false, reason: 'Нет персонажа.' };
    const entry = SW.game.inventory.entry(uid);
    if (!entry) return { ok: false, reason: 'Предмет не найден.' };
    const item = SW.data.item(entry.id);
    if (!item) return { ok: false, reason: 'Предмет не найден.' };
    if (item.cat === 'key') return { ok: false, reason: 'Ключевые предметы нельзя продать.' };
    const amount = Math.min(entry.qty, Math.max(1, Math.round(qty || 1)));
    const total = eco.price(entry.id, 'sell') * amount;
    if (!SW.game.inventory.removeUid(uid, amount, { silent: true })) {
      return { ok: false, reason: 'Не удалось убрать предмет.' };
    }
    SW.game.addCredits(total, 'Продажа: ' + item.name);
    SW.game.changed('sell');
    return { ok: true, total: total };
  };

  eco.sellSword = function (swordId) {
    const sword = SW.workshop.save.find(swordId);
    if (!sword) return { ok: false, reason: 'Меч не найден.' };
    if (SW.workshop.save.list().length <= 1) return { ok: false, reason: 'Нельзя продать последний меч.' };
    const stats = SW.game.derived.sword(sword);
    const total = Math.round(40 + stats.damage * 3 + stats.crit * 100);
    SW.workshop.save.remove(swordId);
    SW.game.addCredits(total, 'Продажа меча: ' + sword.name);
    SW.game.changed('sell-sword');
    return { ok: true, total: total };
  };

  eco.shopStock = function (npcId) {
    const npc = SW.data.world.npc(npcId);
    if (!npc || !npc.shop) return [];
    return npc.shop.stock.map(function (id) {
      const item = SW.data.item(id);
      if (!item) return null;
      const rep = npc.faction && npc.faction !== 'neutral' ? SW.game.derived.reputation(npc.faction) : 0;
      const discount = rep >= 40 ? 0.9 : rep >= 10 ? 0.95 : 1;
      return { item: item, price: Math.round(eco.price(id) * discount) };
    }).filter(Boolean);
  };

  eco.transactions = function () {
    return data() ? data().ledger : [];
  };

  eco.repairSwordCost = function (sword) {
    return 20 + (sword ? sword.hue % 7 : 0);
  };
})();
