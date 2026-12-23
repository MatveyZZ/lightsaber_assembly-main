'use strict';
/* Inventory with categories, details, equipment, consumables and selling. */
(function () {
  const SW = window.SW;
  const U = SW.util;
  const UI = SW.ui;
  const S = SW.screens;

  const CATS = [
    { id: 'all', name: 'Всё' },
    { id: 'sword', name: 'Мечи' },
    { id: 'crystal', name: 'Кристаллы' },
    { id: 'material', name: 'Материалы' },
    { id: 'component', name: 'Компоненты' },
    { id: 'armor', name: 'Броня' },
    { id: 'tool', name: 'Инструменты' },
    { id: 'consumable', name: 'Расходники' },
    { id: 'mod', name: 'Модификации' },
    { id: 'artifact', name: 'Артефакты' },
    { id: 'key', name: 'Ключевые' }
  ];

  const viewState = { cat: 'all', sort: 'rarity', search: '', selected: null };

  function renderDetail() {
    const d = SW.game.data;
    if (!d || !viewState.selected) return '<div class="detail-empty">' + UI.icon('bag') + '<p>Выберите предмет, чтобы увидеть детали.</p></div>';

    if (viewState.selected.indexOf('sword:') === 0) {
      const sword = SW.workshop.save.find(viewState.selected.slice(6));
      if (!sword) return '<div class="detail-empty"><p>Меч не найден.</p></div>';
      const stats = SW.game.derived.sword(sword);
      const mods = SW.game.modsFor(sword.id);
      const availableMods = SW.game.inventory.category('mod');
      const equipped = d.inventory.equipped.swordId === sword.id;
      const dismantleBlock = SW.workshop.save.dismantleBlock(sword.id);
      return '<div class="detail-card">' +
        '<div class="detail-sword">' + SW.workshop.model.render(sword, { mini: true }) + '</div>' +
        '<h2>' + U.esc(sword.name) + '</h2><span class="rarity r-rare">Световой меч</span>' +
        SW.game.quality.badge(sword) +
        '<div class="stat-grid">' +
        '<span>Урон <b>' + stats.damage + '</b></span><span>Скорость <b>' + stats.speed + '</b></span>' +
        '<span>Крит <b>' + Math.round(stats.crit * 100) + '%</b></span><span>Пробивание <b>' + Math.round(stats.pierce * 100) + '%</b></span>' +
        '<span>Энергия <b>' + stats.energy + '</b></span><span>Стабильность <b>' + stats.stability + '</b></span>' +
        '</div>' +
        '<div class="effect-line"><b>' + U.esc(stats.effectName) + '</b><small>' + U.esc(stats.effectDesc) + '</small></div>' +
        '<div class="detail-actions">' +
        (equipped ? '<span class="tag active-tag">Экипирован</span>' : '<button class="metal primary" data-act="equip-sword" data-id="' + sword.id + '">Экипировать</button>') +
        '<button class="metal" data-nav="preview/' + sword.id + '">Предпросмотр</button>' +
        '<button class="metal danger" data-act="sell-sword" data-id="' + sword.id + '">Продать</button>' +
        (dismantleBlock ? '<span class="tag" title="' + U.esc(dismantleBlock) + '">Разборка недоступна</span>'
          : '<button class="metal danger" data-act="dismantle-sword" data-id="' + sword.id + '">Разобрать</button>') +
        '</div>' +
        '<h3>Модификации (' + mods.length + '/' + SW.game.derived.modSlots(sword) + ')</h3>' +
        '<div class="mod-list">' + (mods.length ? mods.map(function (id, index) {
          const item = SW.data.item(id);
          return '<span class="mod-chip">' + U.esc(item ? item.name : id) +
            '<button class="mod-remove" type="button" data-act="remove-mod" data-id="' + sword.id +
            '" data-index="' + index + '" aria-label="Снять модификацию" title="Снять модификацию">' + UI.icon('close') + '</button>' +
            '</span>';
        }).join('') : '<span class="muted">Нет установленных модов</span>') + '</div>' +
        (availableMods.length ? '<div class="mod-install"><select id="mod-pick">' + availableMods.map(function (entry) {
          const item = SW.data.item(entry.id);
          return '<option value="' + entry.id + '">' + U.esc(item.name) + ' ×' + entry.qty + '</option>';
        }).join('') + '</select><button class="metal" data-act="install-mod" data-id="' + sword.id + '">Установить</button></div>' : '') +
        '</div>';
    }

    const entry = SW.game.inventory.entry(viewState.selected);
    if (!entry) return '<div class="detail-empty"><p>Предмет не найден.</p></div>';
    const item = SW.data.item(entry.id);
    if (!item) return '<div class="detail-empty"><p>Предмет не найден.</p></div>';
    const equippedArmor = d.inventory.equipped.armorUid === entry.uid;
    const equippedTool = d.inventory.equipped.toolUid === entry.uid;
    const stats = item.stats ? Object.keys(item.stats).map(function (key) {
      return '<span>' + S.statLabel(key) + ' <b>' + (item.stats[key] > 0 ? '+' : '') + item.stats[key] + '</b></span>';
    }).join('') : '';

    return '<div class="detail-card">' +
      '<div class="detail-icon">' + S.itemMedia(item) + '</div>' +
      '<h2>' + U.esc(item.name) + '</h2><span class="rarity ' + S.rarity(item.rarity) + '">' + UI.rarityName(item.rarity) + '</span>' +
      '<p>' + U.esc(item.desc) + '</p>' +
      '<div class="detail-meta"><span>Количество: <b>' + entry.qty + '</b></span><span>Цена: <b>' + item.price + '</b></span><span>Категория: <b>' + (CATS.filter(function (c) { return c.id === item.cat; })[0] || {}).name + '</b></span></div>' +
      (stats ? '<div class="stat-grid">' + stats + '</div>' : '') +
      (item.effect ? '<div class="effect-line"><b>Эффект</b><small>' + (item.effect.heal ? '+' + item.effect.heal + ' HP ' : '') + (item.effect.energy ? '+' + item.effect.energy + ' энергии' : '') + '</small></div>' : '') +
      '<div class="detail-actions">' +
      (item.cat === 'consumable' ? '<button class="metal primary" data-act="use" data-uid="' + entry.uid + '">Использовать</button>' : '') +
      ((item.cat === 'armor' || item.cat === 'tool') ? (equippedArmor || equippedTool ? '<span class="tag active-tag">Экипировано</span>' : '<button class="metal primary" data-act="equip" data-uid="' + entry.uid + '">Экипировать</button>') : '') +
      '<button class="metal" data-act="sell" data-uid="' + entry.uid + '">Продать (' + SW.game.economy.price(entry.id, 'sell') + ')</button>' +
      (['key', 'artifact'].indexOf(item.cat) < 0 ? '<button class="metal danger" data-act="salvage" data-uid="' + entry.uid + '">Разобрать</button>' : '') +
      '</div></div>';
  }

  SW.router.add('inventory', {
    name: 'inventory', title: 'Инвентарь', className: 'app game-app fixed-scene', shell: true,
    view: function () {
      const d = SW.game.data;
      if (!d) return S.lockedPanel('Нет персонажа', 'Создайте персонажа, чтобы открыть инвентарь.', 'create');
      const list = SW.game.inventory.sorted({ category: viewState.cat, sort: viewState.sort, search: viewState.search });
      const used = SW.game.inventory.used();
      const cap = SW.game.inventory.capacity();

      const cells = list.map(function (row) {
        if (row.sword) {
          const equipped = d.inventory.equipped.swordId === row.sword.id;
          return '<button class="inv-cell sword-cell ' + (equipped ? 'equipped' : '') + ' ' + (viewState.selected === 'sword:' + row.sword.id ? 'selected' : '') + '" data-act="select" data-id="sword:' + row.sword.id + '">' +
            '<span class="inv-art">' + SW.workshop.model.render(row.sword, { mini: true }) + '</span>' +
            '<span class="inv-name">' + U.esc(row.sword.name) + '</span><span class="inv-qty">меч</span></button>';
        }
        const item = row.item;
        return '<button class="inv-cell ' + S.rarity(item.rarity) + ' ' + (viewState.selected === row.entry.uid ? 'selected' : '') + '" data-act="select" data-id="' + row.entry.uid + '">' +
          '<span class="inv-art">' + S.itemMedia(item) + '</span>' +
          '<span class="inv-name">' + U.esc(item.name) + '</span>' +
          '<span class="inv-qty">' + (row.entry.qty > 1 ? '×' + row.entry.qty : '') + '</span></button>';
      }).join('');

      return '<div class="screen inventory-screen">' +
        '<header class="screen-head"><span class="eyebrow">Инвентарь</span><h1>Снаряжение и ресурсы</h1>' +
        '<div class="inv-cap">' + UI.bar(used, cap, 'cap', 'Занято ' + used + ' из ' + cap) + '</div></header>' +
        '<div class="screen-body">' +
        '<div class="inv-layout">' +
        '<section class="inv-main">' +
        '<div class="inv-tools"><div class="inv-tabs">' + CATS.map(function (cat) {
          return '<button class="inv-tab ' + (viewState.cat === cat.id ? 'active' : '') + '" data-act="tab" data-id="' + cat.id + '">' + cat.name + '</button>';
        }).join('') + '</div>' +
        '<div class="inv-filters"><input type="search" placeholder="Поиск..." value="' + U.esc(viewState.search) + '" data-act="search" aria-label="Поиск предметов">' +
        '<select data-act="sort" aria-label="Сортировка"><option value="rarity"' + (viewState.sort === 'rarity' ? ' selected' : '') + '>По редкости</option><option value="name"' + (viewState.sort === 'name' ? ' selected' : '') + '>По имени</option><option value="qty"' + (viewState.sort === 'qty' ? ' selected' : '') + '>По количеству</option></select></div></div>' +
        '<div class="inv-grid">' + (cells || S.empty('Пусто', 'В этой категории пока нет предметов. Исследуйте планеты или посетите торговца.')) + '</div>' +
        '</section>' +
        '<aside class="inv-detail">' + renderDetail() + '</aside>' +
        '</div></div></div>';
    },
    enter: function () { S.watchGame(); },
    leave: function () { S.unwatchGame(); },
    onChange: function (event) {
      const el = event.target.closest('[data-act]');
      if (!el) return;
      if (el.dataset.act === 'sort') { viewState.sort = el.value; SW.router.rerender(); }
      if (el.dataset.act === 'search') { viewState.search = el.value; SW.router.rerender(); }
    },
    actions: {
      tab: function (el) { viewState.cat = el.dataset.id; viewState.selected = null; SW.router.rerender(); },
      select: function (el) { viewState.selected = el.dataset.id; SW.router.rerender(); },
      use: function (el) {
        if (!SW.game.inventory.use(el.dataset.uid)) return;
        SW.router.rerender();
      },
      equip: function (el) {
        SW.game.inventory.equip(el.dataset.uid);
        SW.router.rerender();
      },
      'equip-sword': function (el) {
        SW.game.inventory.equipSword(el.dataset.id);
        SW.router.rerender();
      },
      sell: function (el) {
        const entry = SW.game.inventory.entry(el.dataset.uid);
        const item = entry ? SW.data.item(entry.id) : null;
        if (!item) return;
        SW.ui.confirm('Продать предмет?', U.esc(item.name) + ' будет продан за ' + SW.game.economy.price(entry.id, 'sell') + ' кредитов.', function () {
          const result = SW.game.economy.sell(el.dataset.uid, 1);
          if (!result.ok) { SW.ui.toast(result.reason, 'danger'); return; }
          SW.ui.toast('Продано за ' + result.total + ' кредитов.', 'success');
          viewState.selected = null;
          SW.router.rerender();
        });
      },
      'sell-sword': function (el) {
        const sword = SW.workshop.save.find(el.dataset.id);
        if (!sword) return;
        SW.ui.confirm('Продать меч?', '«' + U.esc(sword.name) + '» будет удалён из мастерской. Это действие нельзя отменить.', function () {
          const result = SW.game.economy.sellSword(el.dataset.id);
          if (!result.ok) { SW.ui.toast(result.reason, 'danger'); return; }
          SW.ui.toast('Меч продан за ' + result.total + ' кредитов.', 'success');
          viewState.selected = null;
          SW.router.rerender();
        }, 'Продать', true);
      },
      'dismantle-sword': function (el) {
        S.dismantleDialog(el.dataset.id, function () {
          viewState.selected = null;
          SW.router.rerender();
        });
      },
      'remove-mod': function (el) {
        const index = Number(el.dataset.index);
        SW.ui.confirm('Снять модификацию?', 'Модификация вернётся в инвентарь, слот освободится.', function () {
          const result = SW.game.removeMod(el.dataset.id, index);
          if (!result.ok) { SW.ui.toast(result.reason, 'danger', 3200); return; }
          SW.ui.toast('Модификация снята.', 'success');
          SW.router.rerender();
        }, 'Снять', true);
      },
      salvage: function (el) {
        const entry = SW.game.inventory.entry(el.dataset.uid);
        const item = entry ? SW.data.item(entry.id) : null;
        if (!item) return;
        SW.ui.confirm('Разобрать предмет?', U.esc(item.name) + ' превратится в кредиты и металлолом.', function () {
          const result = SW.game.crafting.salvage(el.dataset.uid);
          if (!result.ok) { SW.ui.toast(result.reason, 'danger'); return; }
          SW.ui.toast('Разобрано. Получено ' + result.credits + ' кредитов.', 'success');
          viewState.selected = null;
          SW.router.rerender();
        });
      },
      'install-mod': function (el) {
        const pick = document.getElementById('mod-pick');
        if (!pick) return;
        if (SW.game.addMod(el.dataset.id, pick.value)) {
          SW.ui.toast('Модификация установлена.', 'success');
          SW.router.rerender();
        }
      }
    }
  });
})();
