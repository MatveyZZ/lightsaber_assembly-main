'use strict';
/* Items, modifications and crafting recipes. */
(function () {
  const SW = window.SW;
  SW.data = SW.data || {};

  const list = [
    /* Materials */
    { id: 'scrap', name: 'Металлолом', cat: 'material', rarity: 'common', price: 8, icon: 'ore', desc: 'Ржавые обломки. Основа для простых сплавов.' },
    { id: 'durasteel', name: 'Дюрасталь', cat: 'material', rarity: 'uncommon', price: 22, icon: 'ore', desc: 'Прочный сплав, пригодный для корпусов и брони.' },
    { id: 'fiber', name: 'Волокно', cat: 'material', rarity: 'common', price: 6, icon: 'fiber', desc: 'Эластичные нити для тканей и изоляции.' },
    { id: 'circuit', name: 'Схема', cat: 'material', rarity: 'uncommon', price: 18, icon: 'tech', desc: 'Миниатюрная плата с уцелевшей логикой.' },
    { id: 'power-cell', name: 'Энергоячейка', cat: 'material', rarity: 'uncommon', price: 25, icon: 'tech', desc: 'Компактный источник питания.' },
    { id: 'crystal-shard', name: 'Осколок кристалла', cat: 'crystal', rarity: 'uncommon', price: 20, icon: 'crystal', desc: 'Мутный осколок, отзывающийся на энергию.' },
    { id: 'kyber-dust', name: 'Кибер-пыль', cat: 'crystal', rarity: 'rare', price: 45, icon: 'crystal', desc: 'Светящаяся пыль, усиливающая фокусировку.' },
    { id: 'alloy', name: 'Сплав', cat: 'material', rarity: 'uncommon', price: 30, icon: 'ore', desc: 'Очищенный сплав для точных деталей.' },
    { id: 'focus-lens', name: 'Фокусирующая линза', cat: 'component', rarity: 'rare', price: 60, icon: 'tech', desc: 'Собирает энергию клинка в тонкий луч.' },
    { id: 'coolant', name: 'Хладагент', cat: 'material', rarity: 'common', price: 10, icon: 'tech', desc: 'Охлаждает перегретые узлы.' },
    { id: 'chem', name: 'Химикат', cat: 'material', rarity: 'common', price: 7, icon: 'med', desc: 'Сырьё для стимуляторов и медикаментов.' },
    { id: 'ancient-relic', name: 'Древняя реликвия', cat: 'material', rarity: 'epic', price: 180, icon: 'artifact', desc: 'Фрагмент технологии забытой эпохи.' },
    { id: 'ice-core', name: 'Ледяное ядро', cat: 'material', rarity: 'rare', price: 70, icon: 'crystal', desc: 'Вечно холодный кристалл с Илума.' },
    { id: 'tomb-sigil', name: 'Печать гробницы', cat: 'material', rarity: 'epic', price: 150, icon: 'artifact', desc: 'Знак древних лордов ситхов.' },
    { id: 'nav-chip', name: 'Навигационный чип', cat: 'material', rarity: 'rare', price: 90, icon: 'tech', desc: 'Открывает забытые гиперпространственные маршруты.' },
    { id: 'saber-core', name: 'Сердце меча', cat: 'component', rarity: 'rare', price: 120, icon: 'saber', desc: 'Готовая связка эмиттера и контура питания.' },

    /* Consumables */
    { id: 'medkit', name: 'Медпак', cat: 'consumable', rarity: 'common', price: 35, icon: 'med', desc: 'Восстанавливает 40 здоровья.', effect: { heal: 40 } },
    { id: 'stim', name: 'Стимулятор', cat: 'consumable', rarity: 'uncommon', price: 45, icon: 'med', desc: 'Восстанавливает 25 здоровья и 20 энергии.', effect: { heal: 25, energy: 20 } },
    { id: 'energy-cell', name: 'Боевая энергоячейка', cat: 'consumable', rarity: 'uncommon', price: 30, icon: 'tech', desc: 'Восстанавливает 30 энергии.', effect: { energy: 30 } },
    { id: 'repair-kit', name: 'Ремкомплект', cat: 'consumable', rarity: 'common', price: 28, icon: 'tool', desc: 'Восстанавливает 25 здоровья и снимает усталость.', effect: { heal: 25 } },

    /* Armor */
    { id: 'armor-pad', name: 'Бронепластина', cat: 'armor', rarity: 'uncommon', price: 80, icon: 'armor', desc: 'Простая нагрудная пластина.', stats: { def: 6 } },
    { id: 'jedi-robe', name: 'Мантия странника', cat: 'armor', rarity: 'rare', price: 140, icon: 'armor', desc: 'Лёгкая мантия, помогающая потоку энергии.', stats: { def: 4, energy: 15 } },
    { id: 'scout-vest', name: 'Жилет разведчика', cat: 'armor', rarity: 'rare', price: 120, icon: 'armor', desc: 'Не стесняет движений.', stats: { def: 3, dodge: 5 } },
    { id: 'heavy-plate', name: 'Тяжёлая броня', cat: 'armor', rarity: 'epic', price: 220, icon: 'armor', desc: 'Максимальная защита ценой скорости.', stats: { def: 12, speed: -4 } },

    /* Tools */
    { id: 'tool-kit', name: 'Набор инструментов', cat: 'tool', rarity: 'uncommon', price: 90, icon: 'tool', desc: 'Позволяет точнее работать с деталями.', stats: { craft: 10 } },
    { id: 'scanner', name: 'Сканер', cat: 'tool', rarity: 'rare', price: 110, icon: 'tool', desc: 'Находит скрытые тайники.', stats: { explore: 12 } },
    { id: 'salvage-rig', name: 'Переработчик', cat: 'tool', rarity: 'rare', price: 130, icon: 'tool', desc: 'Больше ресурсов при разборе.', stats: { salvage: 20 } },

    /* Artifacts */
    { id: 'artifact-holocron', name: 'Голокрон', cat: 'artifact', rarity: 'epic', price: 300, icon: 'artifact', desc: 'Хранит знания древних мастеров.', stats: { xp: 10 } },
    { id: 'artifact-compass', name: 'Компас галактики', cat: 'artifact', rarity: 'epic', price: 260, icon: 'artifact', desc: 'Указывает безопасные маршруты.', stats: { explore: 15 } },
    { id: 'artifact-shard', name: 'Грань предков', cat: 'artifact', rarity: 'rare', price: 220, icon: 'artifact', desc: 'Тёплый осколок с забытой планеты.', stats: { crit: 4 } },

    /* Keys */
    { id: 'key-temple', name: 'Ключ храма', cat: 'key', rarity: 'rare', price: 0, icon: 'key', desc: 'Открывает внутренние залы храма Тайтона.' },
    { id: 'key-tomb', name: 'Ключ гробницы', cat: 'key', rarity: 'epic', price: 0, icon: 'key', desc: 'Снимает печать с гробницы Коррибана.' },
    { id: 'key-station', name: 'Пропуск станции', cat: 'key', rarity: 'uncommon', price: 0, icon: 'key', desc: 'Даёт доступ к командному уровню Цитадели.' },

    /* Modifications */
    { id: 'mod-overcharge', name: 'Мод: перегрузка', cat: 'mod', rarity: 'rare', price: 120, icon: 'mod', desc: 'Увеличивает урон меча на 12%.', mod: { stat: 'damage', value: 0.12 } },
    { id: 'mod-servo', name: 'Мод: сервопривод', cat: 'mod', rarity: 'rare', price: 110, icon: 'mod', desc: 'Увеличивает скорость меча на 12%.', mod: { stat: 'speed', value: 0.12 } },
    { id: 'mod-prism', name: 'Мод: призма', cat: 'mod', rarity: 'epic', price: 160, icon: 'mod', desc: 'Добавляет 8% к шансу крита.', mod: { stat: 'crit', value: 0.08 } },
    { id: 'mod-guard', name: 'Мод: стабилизатор', cat: 'mod', rarity: 'uncommon', price: 90, icon: 'mod', desc: 'Повышает стабильность на 15%.', mod: { stat: 'stability', value: 0.15 } },
    { id: 'mod-pierce', name: 'Мод: пробиватель', cat: 'mod', rarity: 'epic', price: 170, icon: 'mod', desc: 'Добавляет 15% пробивания защиты.', mod: { stat: 'pierce', value: 0.15 } },
    { id: 'mod-focus', name: 'Мод: фокусировка', cat: 'mod', rarity: 'rare', price: 130, icon: 'mod', desc: 'Снижает расход энергии на 10%.', mod: { stat: 'energy', value: -0.1 } }
  ];

  const byId = {};
  list.forEach(function (item) { byId[item.id] = item; });

  const recipes = [
    { id: 'r-alloy', name: 'Плавить сплав', cat: 'material', known: true, credits: 5, inputs: [{ id: 'durasteel', qty: 2 }, { id: 'scrap', qty: 1 }], output: { id: 'alloy', qty: 1 }, desc: 'Очищает дюрасталь для точных работ.' },
    { id: 'r-power-cell', name: 'Собрать энергоячейку', cat: 'component', known: true, credits: 6, inputs: [{ id: 'scrap', qty: 2 }, { id: 'crystal-shard', qty: 1 }], output: { id: 'power-cell', qty: 1 }, desc: 'Компактный источник питания.' },
    { id: 'r-medkit', name: 'Собрать медпак', cat: 'consumable', known: true, credits: 4, inputs: [{ id: 'fiber', qty: 2 }, { id: 'chem', qty: 1 }], output: { id: 'medkit', qty: 1 }, desc: 'Полевая аптечка.' },
    { id: 'r-focus-lens', name: 'Шлифовать линзу', cat: 'component', known: false, credits: 12, inputs: [{ id: 'crystal-shard', qty: 1 }, { id: 'circuit', qty: 1 }], output: { id: 'focus-lens', qty: 1 }, desc: 'Точная оптика для эмиттера.' },
    { id: 'r-saber-core', name: 'Собрать сердце меча', cat: 'component', known: false, credits: 25, inputs: [{ id: 'focus-lens', qty: 1 }, { id: 'power-cell', qty: 2 }, { id: 'alloy', qty: 1 }], output: { id: 'saber-core', qty: 1 }, desc: 'Основа для продвинутых модификаций.' },
    { id: 'r-stim', name: 'Смешать стимулятор', cat: 'consumable', known: false, credits: 8, inputs: [{ id: 'chem', qty: 2 }, { id: 'fiber', qty: 1 }], output: { id: 'stim', qty: 1 }, desc: 'Быстрое восстановление сил.' },
    { id: 'r-energy-cell', name: 'Зарядить боевую ячейку', cat: 'consumable', known: false, credits: 6, inputs: [{ id: 'power-cell', qty: 1 }, { id: 'coolant', qty: 1 }], output: { id: 'energy-cell', qty: 1 }, desc: 'Ячейка для боя.' },
    { id: 'r-armor-pad', name: 'Собрать бронепластину', cat: 'armor', known: false, credits: 15, inputs: [{ id: 'alloy', qty: 2 }, { id: 'fiber', qty: 1 }], output: { id: 'armor-pad', qty: 1 }, desc: 'Базовая защита.' },
    { id: 'r-scout-vest', name: 'Сшить жилет разведчика', cat: 'armor', known: false, credits: 20, inputs: [{ id: 'fiber', qty: 4 }, { id: 'armor-pad', qty: 1 }], output: { id: 'scout-vest', qty: 1 }, desc: 'Лёгкая броня.' },
    { id: 'r-tool-kit', name: 'Собрать набор инструментов', cat: 'tool', known: false, credits: 18, inputs: [{ id: 'alloy', qty: 1 }, { id: 'circuit', qty: 2 }], output: { id: 'tool-kit', qty: 1 }, desc: 'Помогает в крафте.' },
    { id: 'r-mod-overcharge', name: 'Мод: перегрузка', cat: 'mod', known: false, credits: 30, inputs: [{ id: 'alloy', qty: 1 }, { id: 'focus-lens', qty: 1 }, { id: 'power-cell', qty: 2 }], output: { id: 'mod-overcharge', qty: 1 }, desc: 'Усиливает урон.' },
    { id: 'r-mod-servo', name: 'Мод: сервопривод', cat: 'mod', known: false, credits: 28, inputs: [{ id: 'fiber', qty: 2 }, { id: 'circuit', qty: 1 }, { id: 'power-cell', qty: 1 }], output: { id: 'mod-servo', qty: 1 }, desc: 'Ускоряет клинок.' },
    { id: 'r-mod-prism', name: 'Мод: призма', cat: 'mod', known: false, credits: 35, inputs: [{ id: 'kyber-dust', qty: 1 }, { id: 'focus-lens', qty: 1 }], output: { id: 'mod-prism', qty: 1 }, desc: 'Повышает крит.' },
    { id: 'r-mod-guard', name: 'Мод: стабилизатор', cat: 'mod', known: false, credits: 25, inputs: [{ id: 'alloy', qty: 1 }, { id: 'coolant', qty: 2 }], output: { id: 'mod-guard', qty: 1 }, desc: 'Стабилизирует клинок.' },
    { id: 'r-mod-pierce', name: 'Мод: пробиватель', cat: 'mod', known: false, credits: 38, inputs: [{ id: 'kyber-dust', qty: 1 }, { id: 'alloy', qty: 2 }], output: { id: 'mod-pierce', qty: 1 }, desc: 'Пробивает защиту.' },
    { id: 'r-mod-focus', name: 'Мод: фокусировка', cat: 'mod', known: false, credits: 32, inputs: [{ id: 'focus-lens', qty: 1 }, { id: 'power-cell', qty: 1 }, { id: 'circuit', qty: 1 }], output: { id: 'mod-focus', qty: 1 }, desc: 'Снижает расход энергии.' },
    { id: 'r-scanner', name: 'Собрать сканер', cat: 'tool', known: false, credits: 24, inputs: [{ id: 'circuit', qty: 2 }, { id: 'crystal-shard', qty: 1 }], output: { id: 'scanner', qty: 1 }, desc: 'Ищет тайники.' },
    { id: 'r-repair-kit', name: 'Собрать ремкомплект', cat: 'consumable', known: false, credits: 5, inputs: [{ id: 'scrap', qty: 2 }, { id: 'coolant', qty: 1 }], output: { id: 'repair-kit', qty: 1 }, desc: 'Полевой ремонт.' }
  ];

  const recipeById = {};
  recipes.forEach(function (r) { recipeById[r.id] = r; });

  SW.data.items = { list: list, byId: byId, recipes: recipes, recipeById: recipeById };

  SW.data.item = function (id) { return byId[id] || null; };
  SW.data.recipe = function (id) { return recipeById[id] || null; };
})();
