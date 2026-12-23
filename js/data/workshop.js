'use strict';
/* Мастерская этапа 2: ступени качества и вклад деталей в качество.
   Таблицы соответствуют STAGE-2-PLAN §4.15.1 и §6.2.1. */
(function () {
  const SW = window.SW;
  SW.data = SW.data || {};

  /* Ступени качества. Пороги по сумме очков (§6.2.2). */
  const QUALITY = [
    { id: 'normal', name: 'Обычное', min: 0, statMult: 1.00, priceMult: 1.00, extraSlots: 0 },
    { id: 'fine', name: 'Хорошее', min: 18, statMult: 1.02, priceMult: 1.10, extraSlots: 0 },
    { id: 'great', name: 'Отличное', min: 34, statMult: 1.04, priceMult: 1.25, extraSlots: 0 },
    { id: 'master', name: 'Мастерское', min: 50, statMult: 1.07, priceMult: 1.50, extraSlots: 1 },
    { id: 'legend', name: 'Легендарное', min: 68, statMult: 1.12, priceMult: 2.00, extraSlots: 2 }
  ];

  /* Вклад деталей по индексам каталога (порядок совпадает с js/data/parts.js). */
  const PART_SCORE = {
    handle: [4, 4, 6, 8, 8],
    emitter: [3, 3, 5, 7, 7],
    crystal: [2, 2, 2, 4, 4, 6, 6]
  };

  /* Улучшения мастерской: 7 помещений × 3 уровня (STAGE-2-PLAN §4.7).
     cost   — кредиты за уровни 1/2/3;
     mats   — материалы за уровни 1/2/3;
     req    — требуемый уровень мастерской за уровни 1/2/3;
     values — численный эффект текущего уровня (0 = нет улучшения). */
  const UPGRADES = [
    {
      id: 'bench', name: 'Верстак', icon: 'hammer',
      desc: 'Зона сборки: точная фиксация деталей повышает качество клинка.',
      cost: [250, 700, 1600],
      mats: [{ id: 'alloy', qty: [2, 4, 6] }, { id: 'scrap', qty: [3, 5, 8] }],
      req: [1, 2, 3],
      values: [0, 5, 10, 18],
      unit: 'очков качества',
      effectLabel: function (v) { return '+' + v + ' к очкам качества'; }
    },
    {
      id: 'light', name: 'Освещение', icon: 'bolt',
      desc: 'Ровный свет над верстаком: чаще получается бонусный результат крафта.',
      cost: [180, 500, 1100],
      mats: [{ id: 'circuit', qty: [2, 3, 5] }, { id: 'power-cell', qty: [1, 2, 3] }],
      req: [1, 2, 3],
      values: [0, 0.05, 0.10, 0.15],
      unit: '%',
      effectLabel: function (v) { return '+' + Math.round(v * 100) + '% к шансу бонуса крафта'; }
    },
    {
      id: 'tools', name: 'Инструменты', icon: 'gear',
      desc: 'Наладки и держатели: больше модификаций устанавливается в меч.',
      cost: [300, 850, 1900],
      mats: [{ id: 'alloy', qty: [3, 5, 8] }, { id: 'circuit', qty: [2, 4, 6] }],
      req: [1, 2, 3],
      values: [0, 1, 2, 3],
      unit: 'слота мода',
      effectLabel: function (v) { return '+' + v + ' слот(а) модификации'; }
    },
    {
      id: 'lab', name: 'Лаборатория кристаллов', icon: 'flask',
      desc: 'Огранка и калибровка: сильнее проявляется эффект кристалла.',
      cost: [350, 950, 2100],
      mats: [{ id: 'crystal-shard', qty: [4, 7, 10] }, { id: 'kyber-dust', qty: [1, 2, 4] }],
      req: [2, 3, 3],
      values: [0, 0.10, 0.20, 0.35],
      unit: '%',
      effectLabel: function (v) { return '+' + Math.round(v * 100) + '% к силе эффекта кристалла'; }
    },
    {
      id: 'storage', name: 'Склад', icon: 'bag',
      desc: 'Оптовые закупки: ниже цена материалов у поставщика мастерской.',
      cost: [200, 600, 1400],
      mats: [{ id: 'fiber', qty: [4, 7, 10] }, { id: 'scrap', qty: [4, 6, 10] }],
      req: [1, 2, 3],
      values: [0, 0.05, 0.10, 0.15],
      unit: '%',
      effectLabel: function (v) { return '−' + Math.round(v * 100) + '% к цене закупки'; }
    },
    {
      id: 'showcase', name: 'Витрина', icon: 'trophy',
      desc: 'Наглядная подача клинков: выше цена продажи меча.',
      cost: [280, 780, 1750],
      mats: [{ id: 'alloy', qty: [2, 4, 6] }, { id: 'fiber', qty: [3, 5, 8] }],
      req: [2, 3, 3],
      values: [0, 0.05, 0.10, 0.20],
      unit: '%',
      effectLabel: function (v) { return '+' + Math.round(v * 100) + '% к цене продажи меча'; }
    },
    {
      id: 'desk', name: 'Договорной стол', icon: 'scroll',
      desc: 'Больше контрактов ведётся одновременно.',
      cost: [320, 900, 2000],
      mats: [{ id: 'circuit', qty: [3, 5, 7] }, { id: 'alloy', qty: [2, 4, 6] }],
      req: [1, 2, 3],
      values: [0, 1, 2, 3],
      unit: 'активный заказ',
      effectLabel: function (v) { return '+' + v + ' активный заказ(а)'; }
    }
  ];

  /* Максимальный уровень мастерской: floor(сумма уровней / 3), но не выше 7. */
  const MASTER_MAX = 7;

  /* Категории заказчиков (STAGE-2-PLAN §4.14.3, §5.2.1):
     weight — вес при выборе категории; reward — множитель награды;
     minRep — минимальная репутация мастерской; minQuality — минимальная
     ступень качества меча, которую принимает категория. */
  const CLIENT_TYPES = [
    { id: 'villager', name: 'Житель', weight: 40, reward: 1.0, minRep: 0, minQuality: 0 },
    { id: 'traveler', name: 'Путешественник', weight: 22, reward: 1.3, minRep: 0, minQuality: 0 },
    { id: 'fighter', name: 'Боец', weight: 18, reward: 1.6, minRep: 0, minQuality: 1 },
    { id: 'collector', name: 'Коллекционер', weight: 10, reward: 2.2, minRep: 20, minQuality: 2 },
    { id: 'tycoon', name: 'Богач', weight: 7, reward: 3.0, minRep: 50, minQuality: 2 },
    { id: 'story', name: 'Сюжетный', weight: 0, reward: 0, minRep: 0, minQuality: 0 }
  ];

  /* Шаблоны требований заказов (§5.2.1). Сроки — в игровых днях (§4.1.3).
     Требования — только существующие сущности: качество, характеристики, моды. */
  const ORDER_TEMPLATES = [
    { id: 'simple', type: 'обычный', base: 60, days: [6, 8], req: { minQuality: 0 } },
    { id: 'urgent', type: 'срочный', base: 90, days: [4, 5], req: { minStats: { speed: 26 } } },
    { id: 'rare', type: 'редкий', base: 140, days: [7, 9], req: { minQuality: 1, minStats: { damage: 38 } } },
    { id: 'special', type: 'специальный', base: 200, days: [8, 10], req: { minQuality: 2, mods: 1 } },
    { id: 'story', type: 'сюжетный', base: 260, days: [10, 10], req: { minQuality: 0, fromQuest: true } }
  ];

  /* Пул наград за заказы: только существующие предметы (§9.2.2). */
  const ORDER_REWARD_POOL = [
    'scrap', 'fiber', 'chem', 'circuit', 'power-cell', 'crystal-shard', 'kyber-dust', 'mod-servo', 'mod-guard'
  ];

  /* Ступени репутации мастерской (§4.14.2). */
  const REP_TIERS = [
    { id: 'novice', name: 'Новичок', min: 0 },
    { id: 'known', name: 'Известный', min: 20 },
    { id: 'recognized', name: 'Признанный', min: 50 },
    { id: 'legend', name: 'Легенда', min: 80 }
  ];

  /* Поставщик мастерской (STAGE-2-PLAN §9.2.3). Только существующие предметы:
     новых ресурсов и иконок не вводится (§9.2.4). Пулы по ступеням репутации:
     базовые материалы доступны всегда, редкие — с rep 20, дорогие — с rep 50. */
  const SUPPLY = [
    {
      id: 'base', name: 'Базовые', minRep: 0,
      items: ['scrap', 'fiber', 'chem', 'coolant', 'durasteel', 'circuit', 'power-cell', 'crystal-shard', 'alloy']
    },
    {
      id: 'rare', name: 'Редкие', minRep: 20,
      items: ['kyber-dust', 'focus-lens', 'saber-core', 'nav-chip']
    },
    {
      id: 'costly', name: 'Дорогие', minRep: 50,
      items: ['ancient-relic', 'tomb-sigil']
    }
  ];

  /* Правила поставщика (§9.2.3, §4.14.3): 3 позиции в день, скидка репутации
     5% с rep 40 и 10% с rep 70, суммарно со складом не более 25%. */
  const SUPPLY_RULES = {
    perDay: 3,
    repDiscounts: [{ minRep: 70, value: 0.10 }, { minRep: 40, value: 0.05 }],
    maxDiscount: 0.25
  };

  /* Карта возврата материалов при разборке (§4.5.1). Только существующие
     предметы; новых ресурсов не вводится. Установленные моды возвращаются
     поштучно и в карте не участвуют. */
  const DISMANTLE_MAP = {
    handle: { base: [{ id: 'scrap', qty: 2 }], styles: ['obsidian', 'frost'], bonus: [{ id: 'alloy', qty: 1 }] },
    emitter: { base: [{ id: 'circuit', qty: 1 }], styles: ['obsidian', 'frost'], bonus: [{ id: 'alloy', qty: 1 }] },
    crystal: { base: [{ id: 'crystal-shard', qty: 1 }], styles: ['twin', 'classic'], bonus: [{ id: 'kyber-dust', qty: 1 }] }
  };

  /* Совместимость деталей (§4.4, [решение D4-A]): в этапе 2 правила пустые —
     все 175 комбинаций доступны и собираются. Заполняется только для новых
     деталей после поставки ассетов и отдельного согласования. */
  const COMPAT_RULES = [];

  /* Возврат деталей по карте: база + бонус за стиль (§4.5.1).
     cat: 'handle' | 'emitter' | 'crystal'; index — индекс в каталоге деталей. */
  function dismantleOf(cat, index) {
    const entry = DISMANTLE_MAP[cat];
    if (!entry) return [];
    const list = entry.base.map(function (row) { return { id: row.id, qty: row.qty }; });
    const parts = SW.data.parts;
    const table = cat === 'handle' ? parts.handles : cat === 'emitter' ? parts.emitters : parts.crystals;
    const at = Math.max(0, Math.min(table.length - 1, Math.floor(Number(index) || 0)));
    const style = (table[at] || {}).id;
    if (entry.styles.indexOf(style) > -1) {
      entry.bonus.forEach(function (row) { list.push({ id: row.id, qty: row.qty }); });
    }
    return list;
  }

  SW.data.workshop = {
    QUALITY: QUALITY,
    PART_SCORE: PART_SCORE,
    UPGRADES: UPGRADES,
    MASTER_MAX: MASTER_MAX,
    CLIENT_TYPES: CLIENT_TYPES,
    ORDER_TEMPLATES: ORDER_TEMPLATES,
    ORDER_REWARD_POOL: ORDER_REWARD_POOL,
    REP_TIERS: REP_TIERS,
    SUPPLY: SUPPLY,
    SUPPLY_RULES: SUPPLY_RULES,
    DISMANTLE_MAP: DISMANTLE_MAP,
    COMPAT_RULES: COMPAT_RULES,
    dismantleOf: dismantleOf,
    supplyPool: function (rep) {
      const value = Math.max(0, Math.min(100, Number(rep) || 0));
      return SUPPLY.filter(function (pool) { return value >= pool.minRep; });
    },
    supplyTierOf: function (itemId) {
      const pool = SUPPLY.filter(function (entry) { return entry.items.indexOf(itemId) > -1; })[0];
      return pool ? pool.id : null;
    },
    clientType: function (id) {
      return CLIENT_TYPES.filter(function (entry) { return entry.id === id; })[0] || null;
    },
    orderTemplate: function (id) {
      return ORDER_TEMPLATES.filter(function (entry) { return entry.id === id; })[0] || null;
    },
    repTier: function (value) {
      const v = Math.max(0, Math.min(100, Number(value) || 0));
      let found = REP_TIERS[0];
      REP_TIERS.forEach(function (tier) { if (v >= tier.min) found = tier; });
      return found;
    },
    upgrade: function (id) {
      return UPGRADES.filter(function (entry) { return entry.id === id; })[0] || null;
    },
    qualityTier: function (id) {
      return QUALITY.filter(function (tier) { return tier.id === id; })[0] || QUALITY[0];
    }
  };
})();
