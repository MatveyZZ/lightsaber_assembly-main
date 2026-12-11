'use strict';
/* Inventory: stacks, equipment, consumables and category filters. */
(function () {
  const SW = window.SW;
  const U = SW.util;

  const inv = SW.game.inventory = {};

  function data() { return SW.game.data; }

  inv.items = function () {
    return data() ? data().inventory.items : [];
  };

  inv.capacity = function () {
    return data() ? data().inventory.capacity : 0;
  };

  inv.used = function () {
    return inv.items().length;
  };

  inv.free = function () {
    return Math.max(0, inv.capacity() - inv.used());
  };

  inv.entry = function (uid) {
    return inv.items().filter(function (i) { return i.uid === uid; })[0] || null;
  };

  inv.count = function (itemId) {
    return inv.items().reduce(function (total, entry) {
      return entry.id === itemId ? total + entry.qty : total;
    }, 0);
  };

  inv.has = function (itemId, qty) {
    return inv.count(itemId) >= (qty || 1);
  };

  function markCollected(itemId) {
    const d = data();
    if (d && d.collections && !d.collections.items[itemId]) d.collections.items[itemId] = { at: U.now() };
  }

  inv.add = function (itemId, qty, options) {
    options = options || {};
    if (!data()) return false;
    const item = SW.data.item(itemId);
    if (!item) return false;
    const amount = Math.max(1, Math.round(qty || 1));
    const stackable = ['material', 'crystal', 'component', 'consumable', 'mod'].indexOf(item.cat) > -1;

    if (stackable) {
      const existing = inv.items().filter(function (i) { return i.id === itemId; })[0];
      if (existing) {
        existing.qty += amount;
        markCollected(itemId);
        SW.game.quests.progress('collect', itemId, amount);
        if (!options.silent) SW.game.changed('inventory');
        return true;
      }
    }

    if (inv.free() < 1) {
      if (!options.silent) SW.ui.toast('Инвентарь полон.', 'danger');
      return false;
    }

    data().inventory.items.push({
      uid: U.uid('item'),
      id: itemId,
      qty: amount,
      acquiredAt: U.now()
    });

    markCollected(itemId);
    SW.game.quests.progress('collect', itemId, amount);
    if (!options.silent) {
      SW.game.changed('inventory');
      if (options.toast) SW.ui.toast('Получено: ' + item.name + (amount > 1 ? ' ×' + amount : ''), 'reward', 2200);
    }
    SW.game.progress.checkAchievements();
    return true;
  };

  inv.remove = function (itemId, qty, options) {
    options = options || {};
    if (!data()) return false;
    let remaining = Math.max(1, Math.round(qty || 1));
    if (inv.count(itemId) < remaining) return false;
    const list = data().inventory.items;
    for (let i = list.length - 1; i >= 0 && remaining > 0; i--) {
      if (list[i].id !== itemId) continue;
      const take = Math.min(list[i].qty, remaining);
      list[i].qty -= take;
      remaining -= take;
      if (list[i].qty <= 0) {
        if (data().inventory.equipped.armorUid === list[i].uid) data().inventory.equipped.armorUid = null;
        if (data().inventory.equipped.toolUid === list[i].uid) data().inventory.equipped.toolUid = null;
        list.splice(i, 1);
      }
    }
    if (!options.silent) SW.game.changed('inventory');
    return true;
  };

  /* Removes from one exact stack. Other entries with the same itemId stay untouched. */
  inv.removeUid = function (uid, qty, options) {
    options = options || {};
    if (!data()) return false;
    const list = data().inventory.items;
    const index = list.findIndex(function (entry) { return entry.uid === uid; });
    if (index < 0) return false;

    const entry = list[index];
    const requested = qty == null ? entry.qty : qty;
    const amount = Math.max(1, Math.round(Number(requested) || 0));
    const take = Math.min(entry.qty, amount);
    if (take <= 0) return false;

    entry.qty -= take;
    if (entry.qty <= 0) {
      const equipped = data().inventory.equipped;
      if (equipped.armorUid === uid) equipped.armorUid = null;
      if (equipped.toolUid === uid) equipped.toolUid = null;
      list.splice(index, 1);
    }
    if (!options.silent) SW.game.changed('inventory');
    return true;
  };

  inv.category = function (cat) {
    return inv.items().filter(function (entry) {
      const item = SW.data.item(entry.id);
      return item && item.cat === cat;
    });
  };

  inv.sorted = function (options) {
    options = options || {};
    let list = inv.items().map(function (entry) {
      return { entry: entry, item: SW.data.item(entry.id) };
    }).filter(function (row) { return !!row.item; });

    if (options.category && options.category !== 'all') {
      if (options.category === 'sword') {
        return SW.workshop.save.list().map(function (sword) {
          return { sword: sword, item: { name: sword.name, cat: 'sword', rarity: 'rare', desc: 'Световой меч' } };
        });
      }
      list = list.filter(function (row) { return row.item.cat === options.category; });
    }
    if (options.search) {
      const q = options.search.toLowerCase();
      list = list.filter(function (row) { return row.item.name.toLowerCase().indexOf(q) > -1; });
    }
    const rarityOrder = { legendary: 5, epic: 4, rare: 3, uncommon: 2, common: 1 };
    if (options.sort === 'name') list.sort(function (a, b) { return a.item.name.localeCompare(b.item.name, 'ru'); });
    else if (options.sort === 'rarity') list.sort(function (a, b) { return (rarityOrder[b.item.rarity] || 0) - (rarityOrder[a.item.rarity] || 0); });
    else if (options.sort === 'qty') list.sort(function (a, b) { return (b.entry.qty || 0) - (a.entry.qty || 0); });
    else list.sort(function (a, b) { return (rarityOrder[b.item.rarity] || 0) - (rarityOrder[a.item.rarity] || 0); });
    return list;
  };

  inv.equip = function (uid) {
    if (!data()) return false;
    const entry = inv.entry(uid);
    if (!entry) return false;
    const item = SW.data.item(entry.id);
    if (!item) return false;
    if (item.cat === 'armor') data().inventory.equipped.armorUid = uid;
    else if (item.cat === 'tool') data().inventory.equipped.toolUid = uid;
    else return false;
    SW.game.quests.progress('equip', item.cat, 1);
    SW.game.changed('equip');
    SW.ui.toast('Экипировано: ' + item.name, 'success');
    return true;
  };

  inv.unequip = function (slot) {
    if (!data()) return false;
    if (slot === 'armor') data().inventory.equipped.armorUid = null;
    else if (slot === 'tool') data().inventory.equipped.toolUid = null;
    else if (slot === 'sword') {
      data().inventory.equipped.swordId = null;
      data().combat.loadout.swordId = null;
    } else return false;
    SW.game.changed('unequip');
    return true;
  };

  inv.equipSword = function (swordId) {
    if (!data()) return false;
    const sword = SW.workshop.save.find(swordId);
    if (!sword) return false;
    data().inventory.equipped.swordId = swordId;
    data().combat.loadout.swordId = swordId;
    SW.game.quests.progress('equip', 'sword', 1);
    SW.game.changed('equip-sword');
    SW.ui.toast('Экипирован меч: ' + sword.name, 'success');
    return true;
  };

  inv.use = function (uid) {
    if (!data()) return false;
    const entry = inv.entry(uid);
    if (!entry) return false;
    const item = SW.data.item(entry.id);
    if (!item || item.cat !== 'consumable' || !item.effect) return false;
    const d = SW.game.derived.player();
    if (item.effect.heal && data().vitals.hp >= d.hpMax && !item.effect.energy) {
      SW.ui.toast('Здоровье уже полное.', 'danger');
      return false;
    }
    if (item.effect.energy && data().vitals.energy >= d.energyMax && !item.effect.heal) {
      SW.ui.toast('Энергия уже полная.', 'danger');
      return false;
    }
    inv.removeUid(uid, 1, { silent: true });
    SW.game.heal(item.effect.heal || 0, item.effect.energy || 0);
    SW.ui.toast('Использовано: ' + item.name, 'success');
    SW.game.changed('use-item');
    return true;
  };

  inv.addRewards = function (list, options) {
    (list || []).forEach(function (reward) {
      inv.add(reward.id, reward.qty || 1, options);
    });
  };

  inv.equipmentLabel = function (slot) {
    if (slot === 'sword') return 'Меч';
    if (slot === 'armor') return 'Броня';
    if (slot === 'tool') return 'Инструмент';
    return slot;
  };
})();
