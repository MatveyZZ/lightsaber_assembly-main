'use strict';
/* Этап 3: данные мира — точки интереса, подземелья, корабль, путешествия,
   погода и время суток. Все награды используют существующие предметы
   (js/data/items.js); новые валюты не вводятся. */
(function () {
  const SW = window.SW;
  SW.data = SW.data || {};

  /* ---------- Точки интереса (POI) ----------
     x/y — проценты сцены локации. kind определяет действие:
     loot — ящик/тайник, terminal — терминал (взлом), salvage — обломки,
     signal — сигнал (аномалия), cache — схрон, relic — реликвия.
     max — сколько раз можно получить награду (0 = одноразовая). */
  const poi = [
    /* Тайтон */
    { id: 'poi-grove-cache', loc: 'tython-grove', name: 'Замшелый ящик', x: 22, y: 62, kind: 'loot', desc: 'Старый ящик среди корней.', reward: { items: [['fiber', 2]], credits: [5, 15] }, max: 2, energy: 5 },
    { id: 'poi-grove-signal', loc: 'tython-grove', name: 'Тонкий сигнал', x: 71, y: 38, kind: 'signal', desc: 'Что-то повторяет короткий сигнал из-под земли.', reward: { items: [['crystal-shard', 1]], credits: [10, 20] }, max: 1, energy: 8 },
    { id: 'poi-temple-terminal', loc: 'tython-temple', name: 'Терминал храма', x: 48, y: 55, kind: 'terminal', desc: 'Древняя панель всё ещё горит тусклым светом.', reward: { items: [['circuit', 1]], credits: [15, 30] }, max: 2, energy: 6 },
    { id: 'poi-temple-relic', loc: 'tython-temple', name: 'Алтарь мастера', x: 80, y: 66, kind: 'relic', desc: 'Алтарь с выцарапанными именами клинков.', reward: { items: [['focus-lens', 1]], credits: [20, 40] }, max: 1, energy: 8 },
    { id: 'poi-ruins-salvage', loc: 'tython-ruins', name: 'Обломки стены', x: 30, y: 70, kind: 'salvage', desc: 'Камень сложён так, что внутри слышен металл.', reward: { items: [['scrap', 2], ['durasteel', 1]], credits: [10, 25] }, max: 3, energy: 6 },
    { id: 'poi-ruins-cache', loc: 'tython-ruins', name: 'Схрон разведчика', x: 66, y: 44, kind: 'cache', desc: 'Прятки старого разведчика. Не все ушли.', reward: { items: [['medkit', 1]], credits: [15, 35] }, max: 1, energy: 6 },

    /* Дантуин */
    { id: 'poi-plains-cache', loc: 'dantooine-plains', name: 'Нор фермера', x: 25, y: 68, kind: 'cache', desc: 'Заброшенный загон. Следы скота свежи.', reward: { items: [['fiber', 2], ['chem', 1]], credits: [10, 20] }, max: 2, energy: 5 },
    { id: 'poi-plains-signal', loc: 'dantooine-plains', name: 'Мигающий маяк', x: 74, y: 35, kind: 'signal', desc: 'Старый передатчик повторяет одно имя.', reward: { items: [['nav-chip', 1]], credits: [25, 50] }, max: 1, energy: 8 },
    { id: 'poi-ruins-relic', loc: 'dantooine-ruins', name: 'Круг камней', x: 50, y: 50, kind: 'relic', desc: 'Камни выстроены так, что свет собирается в центре.', reward: { items: [['crystal-shard', 2]], credits: [20, 40] }, max: 1, energy: 8 },
    { id: 'poi-ruins-terminal', loc: 'dantooine-ruins', name: 'Панель святилища', x: 20, y: 60, kind: 'terminal', desc: 'Панель реагирует на прикосновение.', reward: { items: [['circuit', 2]], credits: [15, 30] }, max: 2, energy: 6 },
    { id: 'poi-cave-salvage', loc: 'dantooine-cave', name: 'Кристаллическая жила', x: 35, y: 65, kind: 'salvage', desc: 'Жила светится тусклым светом.', reward: { items: [['crystal-shard', 1], ['kyber-dust', 1]], credits: [20, 45] }, max: 2, energy: 7 },
    { id: 'poi-cave-cache', loc: 'dantooine-cave', name: 'Сумка мародёров', x: 70, y: 58, kind: 'cache', desc: 'Оставлена в спешке. Не проверена.', reward: { items: [['scrap', 3]], credits: [10, 25] }, max: 1, energy: 5 },

    /* Нар-Шаддаа */
    { id: 'poi-market-terminal', loc: 'nar-market', name: 'Торговый терминал', x: 30, y: 55, kind: 'terminal', desc: 'Чужой терминал с открытой сессией.', reward: { items: [['circuit', 1], ['power-cell', 1]], credits: [20, 40] }, max: 2, energy: 6 },
    { id: 'poi-market-cache', loc: 'nar-market', name: 'Закрытый лоток', x: 68, y: 62, kind: 'cache', desc: 'Товар без владельца. Обычно так не бывает.', reward: { items: [['stim', 1]], credits: [15, 30] }, max: 2, energy: 5 },
    { id: 'poi-undercity-salvage', loc: 'nar-undercity', name: 'Тоннельный лом', x: 28, y: 70, kind: 'salvage', desc: 'Гора деталей чужих кораблей.', reward: { items: [['scrap', 3], ['circuit', 1]], credits: [15, 35] }, max: 3, energy: 6 },
    { id: 'poi-undercity-relic', loc: 'nar-undercity', name: 'Спрятанный сейф', x: 75, y: 45, kind: 'relic', desc: 'Сейф с старой гравировкой Синдиката.', reward: { items: [['tomb-sigil', 1]], credits: [40, 80] }, max: 1, energy: 8 },
    { id: 'poi-docks-signal', loc: 'nar-docks', name: 'Помехи на частоте', x: 55, y: 40, kind: 'signal', desc: 'Сигнал бедствия, записанный лет двадцать назад.', reward: { items: [['nav-chip', 1], ['coolant', 1]], credits: [30, 60] }, max: 1, energy: 8 },

    /* Илум */
    { id: 'poi-field-salvage', loc: 'ilum-field', name: 'Ледяной грот', x: 32, y: 60, kind: 'salvage', desc: 'Внутри грота — следы старого кемпа.', reward: { items: [['ice-core', 1]], credits: [25, 50] }, max: 2, energy: 7 },
    { id: 'poi-field-cache', loc: 'ilum-field', name: 'Снежная заноска', x: 70, y: 66, kind: 'cache', desc: 'Что-то торчит из-под льда.', reward: { items: [['crystal-shard', 2]], credits: [20, 40] }, max: 2, energy: 6 },
    { id: 'poi-cave-relic', loc: 'ilum-cave', name: 'Поющий кристалл', x: 50, y: 45, kind: 'relic', desc: 'Кристалл отвечает на прикосновение звуком.', reward: { items: [['kyber-dust', 2]], credits: [35, 70] }, max: 1, energy: 8 },
    { id: 'poi-forge-terminal', loc: 'ilum-forge', name: 'Кузнечный терминал', x: 40, y: 58, kind: 'terminal', desc: 'Управляет старыми верстаками кузницы.', reward: { items: [['alloy', 1], ['focus-lens', 1]], credits: [30, 60] }, max: 2, energy: 7 },

    /* Коррибан */
    { id: 'poi-valley-relic', loc: 'korriban-valley', name: 'Статуя лорда', x: 30, y: 55, kind: 'relic', desc: 'Лицо стёрто, но рука сжимает печать.', reward: { items: [['tomb-sigil', 1]], credits: [30, 60] }, max: 2, energy: 7 },
    { id: 'poi-valley-cache', loc: 'korriban-valley', name: 'Песчаная нора', x: 68, y: 68, kind: 'cache', desc: 'Схрон тех, кто не хотел лишних находок.', reward: { items: [['ancient-relic', 1]], credits: [50, 100] }, max: 1, energy: 8 },
    { id: 'poi-tomb-terminal', loc: 'korriban-tomb', name: 'Печать на двери', x: 50, y: 50, kind: 'terminal', desc: 'Древний замок ждёт ключ или взлом.', reward: { items: [['kyber-dust', 1]], credits: [40, 80] }, max: 2, energy: 8 },
    { id: 'poi-academy-salvage', loc: 'korriban-academy', name: 'Склад офицера', x: 35, y: 62, kind: 'salvage', desc: 'Ящики с маркировкой Доминиона.', reward: { items: [['power-cell', 2], ['circuit', 1]], credits: [25, 50] }, max: 2, energy: 6 },

    /* Цитадель */
    { id: 'poi-hangar-salvage', loc: 'citadel-hangar', name: 'Топливный шланг', x: 30, y: 65, kind: 'salvage', desc: 'Обрыв шланга можно пустить в дело.', reward: { items: [['coolant', 1], ['scrap', 1]], credits: [10, 20] }, max: 3, energy: 4 },
    { id: 'poi-market-cache', loc: 'citadel-market', name: 'Забытый груз', x: 60, y: 55, kind: 'cache', desc: 'Грузовой пай без накладной.', reward: { items: [['medkit', 1], ['stim', 1]], credits: [15, 30] }, max: 2, energy: 4 },
    { id: 'poi-command-terminal', loc: 'citadel-command', name: 'Навигационный стенд', x: 50, y: 45, kind: 'terminal', desc: 'Стенд показывает маршруты, которых нет на картах.', reward: { items: [['nav-chip', 1]], credits: [30, 60] }, max: 2, energy: 5 }
  ];

  /* ---------- Подземелья: 5 типов ----------
     Комнаты генерируются детерминированно по seed (см. game/explore.js).
     reward — награда за зачистку подземелья целиком (одноразовая). */
  const dungeonTypes = {
    ruins: { name: 'Руины', desc: 'Обрушенные залы и провалы между этажами.', roomWeights: { combat: 3, loot: 2, trap: 2, event: 2, terminal: 1, rest: 1 } },
    cave: { name: 'Пещеры', desc: 'Узкие тоннели, кристаллы и неизвестные звуки.', roomWeights: { combat: 3, loot: 2, trap: 3, event: 1, rest: 1 } },
    base: { name: 'Заброшенная база', desc: 'Чужие терминалы, гермодвери и следы эвакуации.', roomWeights: { combat: 2, loot: 2, trap: 1, event: 2, terminal: 3 } },
    temple: { name: 'Храмовый комплекс', desc: 'Залы с испытаниями древних мастеров.', roomWeights: { combat: 2, loot: 1, trap: 2, event: 3, terminal: 1, rest: 1 } },
    lab: { name: 'Исследовательская лаборатория', desc: 'Разбитые колбы, записки и что-то, что всё ещё работает.', roomWeights: { combat: 2, loot: 2, trap: 2, event: 2, terminal: 3 } }
  };

  const dungeons = [
    {
      id: 'dgn-tython-ruins', name: 'Подземные залы Тайтона', type: 'ruins',
      planet: 'tython', loc: 'tython-ruins', danger: 2, level: 2, rooms: 6, seed: 7301,
      enemies: ['scav-beast', 'training-droid', 'temple-guardian'],
      reward: { items: [['crystal-shard', 2], ['focus-lens', 1]], credits: 120, xp: 120 }
    },
    {
      id: 'dgn-dantooine-cave', name: 'Глубокие пещеры Дантуина', type: 'cave',
      planet: 'dantooine', loc: 'dantooine-cave', danger: 3, level: 3, rooms: 7, seed: 4212,
      enemies: ['scav-beast', 'ice-stalker', 'raider'],
      reward: { items: [['kyber-dust', 1], ['durasteel', 2]], credits: 180, xp: 180 }
    },
    {
      id: 'dgn-nar-base', name: 'Брошенная база Синдиката', type: 'base',
      planet: 'nar-shaddaa', loc: 'nar-docks', danger: 4, level: 4, rooms: 8, seed: 9117,
      enemies: ['bounty-hunter', 'war-droid', 'raider'],
      reward: { items: [['nav-chip', 1], ['power-cell', 2]], credits: 260, xp: 260 }
    },
    {
      id: 'dgn-ilum-temple', name: 'Ледяной храм Илума', type: 'temple',
      planet: 'ilum', loc: 'ilum-forge', danger: 5, level: 5, rooms: 8, seed: 5530,
      enemies: ['ice-stalker', 'temple-guardian', 'sith-acolyte'],
      reward: { items: [['ice-core', 1], ['mod-prism', 1]], credits: 340, xp: 340 }
    },
    {
      id: 'dgn-korriban-lab', name: 'Лаборатория Коррибана', type: 'lab',
      planet: 'korriban', loc: 'korriban-academy', danger: 6, level: 6, rooms: 9, seed: 6874,
      enemies: ['sith-acolyte', 'war-droid', 'boss-guardian'],
      reward: { items: [['ancient-relic', 1], ['tomb-sigil', 1]], credits: 450, xp: 450 }
    }
  ];

  /* Шаблоны комнат: текст, весовые модификаторы и таблицы наград. */
  const roomKinds = {
    combat: { label: 'Бой', desc: 'Из темноты выходит противник.' },
    loot: { label: 'Припасы', desc: 'Ящики с чужими припасами.' },
    trap: { label: 'Ловушка', desc: 'Что-то щёлкает под ногами.' },
    event: { label: 'Находка', desc: 'Странный след среди обломков.' },
    terminal: { label: 'Терминал', desc: 'Рабочая панель всё ещё горит.' },
    rest: { label: 'Передышка', desc: 'Относительно безопасное место.' },
    exit: { label: 'Выход', desc: 'Наружные двери подземелья.' }
  };

  /* Награды за комнату зависят от опасности подземелья. */
  const roomLoot = [
    { id: 'scrap', min: 1, max: 3 }, { id: 'circuit', min: 1, max: 2 },
    { id: 'crystal-shard', min: 1, max: 2 }, { id: 'power-cell', min: 1, max: 2 },
    { id: 'durasteel', min: 1, max: 2 }, { id: 'coolant', min: 1, max: 2 },
    { id: 'medkit', min: 1, max: 1 }, { id: 'chem', min: 1, max: 2 }
  ];
  const roomLootRare = [
    { id: 'kyber-dust', min: 1, max: 1 }, { id: 'nav-chip', min: 1, max: 1 },
    { id: 'ice-core', min: 1, max: 1 }, { id: 'focus-lens', min: 1, max: 1 },
    { id: 'tomb-sigil', min: 1, max: 1 }, { id: 'ancient-relic', min: 1, max: 1 }
  ];

  const roomEvents = [
    { text: 'Старый дневник исследователя. Последние страницы оборваны на полуслове.', reward: { xp: 20 } },
    { text: 'Следы чьего-то лагеря: костёр ещё тёплый, но лагерь пуст.', reward: { credits: [15, 40] } },
    { text: 'Схема помещения с отмеченным тайником. Метка совпадает со стеной.', reward: { items: [['scrap', 2]] } },
    { text: 'Тихий гул из глубины. На секунду становится спокойно — потом снова тревожно.', reward: { xp: 15 } },
    { text: 'Целый ящик, который никто не трогал. Слишком легко.', reward: { items: [['medkit', 1]], credits: [10, 20] } }
  ];

  /* ---------- Корабль: улучшения ---------- */
  const shipUpgrades = [
    {
      id: 'engine', name: 'Двигатель', icon: 'bolt',
      desc: 'Мощнее двигатели — короче и дешевле перелёты.',
      levels: [
        { cost: 250, mats: [['alloy', 2], ['power-cell', 1]], label: '-20% стоимость перелёта' },
        { cost: 600, mats: [['alloy', 3], ['power-cell', 2]], label: '-35% стоимость перелёта' },
        { cost: 1200, mats: [['alloy', 4], ['power-cell', 3], ['nav-chip', 1]], label: '-50% стоимость перелёта' }
      ]
    },
    {
      id: 'shields', name: 'Щиты', icon: 'shield',
      desc: 'Щиты гасят часть урона в бою.',
      levels: [
        { cost: 300, mats: [['alloy', 2], ['circuit', 2]], label: '+5% защита в бою' },
        { cost: 700, mats: [['alloy', 3], ['circuit', 3]], label: '+10% защита в бою' },
        { cost: 1400, mats: [['alloy', 4], ['circuit', 4], ['ice-core', 1]], label: '+15% защита в бою' }
      ]
    },
    {
      id: 'nav', name: 'Навигация', icon: 'compass',
      desc: 'Навигация чаще находит аномалии и сигналы в пути.',
      levels: [
        { cost: 200, mats: [['circuit', 2], ['nav-chip', 1]], label: '+15% шанс событий в пути' },
        { cost: 500, mats: [['circuit', 3], ['nav-chip', 1]], label: '+30% шанс событий в пути' },
        { cost: 1000, mats: [['circuit', 4], ['nav-chip', 2]], label: '+50% шанс событий в пути' }
      ]
    },
    {
      id: 'cargo', name: 'Грузовой отсек', icon: 'bag',
      desc: 'Больше места — больше добычи из находок.',
      levels: [
        { cost: 220, mats: [['durasteel', 2], ['fiber', 2]], label: '+25% предметов из исследования' },
        { cost: 520, mats: [['durasteel', 3], ['fiber', 3]], label: '+50% предметов из исследования' },
        { cost: 1050, mats: [['durasteel', 4], ['fiber', 4], ['coolant', 2]], label: '+75% предметов из исследования' }
      ]
    },
    {
      id: 'weapon', name: 'Орудия корабля', icon: 'sword',
      desc: 'Корабельные орудия помогают в бою с абордажниками.',
      levels: [
        { cost: 350, mats: [['alloy', 2], ['focus-lens', 1]], label: '+5% урон в бою' },
        { cost: 800, mats: [['alloy', 3], ['focus-lens', 1]], label: '+10% урон в бою' },
        { cost: 1500, mats: [['alloy', 4], ['focus-lens', 2], ['kyber-dust', 1]], label: '+15% урон в бою' }
      ]
    }
  ];

  /* ---------- События путешествий ----------
     weight — вес; kind: loot | battle | signal | anomaly | calm.
     эффекты применяются движком (js/game/ship.js). */
  const travelEvents = [
    { id: 'tev-anomaly', weight: 22, kind: 'anomaly', text: 'На пути вспыхивает аномалия: обломок спутника идёт курсом на корабль.', effect: { credits: [20, 60], items: [['scrap', 2]] } },
    { id: 'tev-distress', weight: 16, kind: 'signal', text: 'Слабый сигнал бедствия с близкого курса. Можно помочь — или обойти.', effect: { battle: 'raider', credits: [40, 90], items: [['medkit', 1]] } },
    { id: 'tev-derelict', weight: 14, kind: 'loot', text: 'Мёртвый корабль дрейфует с погашенными двигателями. Грузовые отсеки целы.', effect: { credits: [30, 80], items: [['power-cell', 1], ['circuit', 1]] } },
    { id: 'tev-storm', weight: 12, kind: 'calm', text: 'Гравитационная буря. Корабль уходит с курса, но цел.', effect: { energy: -10 } },
    { id: 'tev-pirate', weight: 14, kind: 'battle', text: 'Пираты требуют транспорт. Ответ — клинок.', effect: { battle: 'bounty-hunter', credits: [60, 120], items: [['nav-chip', 1]] } },
    { id: 'tev-derelict2', weight: 10, kind: 'loot', text: 'Стыковочный контейнер пристёгнут к астероиду. Чей-то забытый запас.', effect: { items: [['durasteel', 2], ['coolant', 1]], credits: [15, 40] } },
    { id: 'tev-signal2', weight: 12, kind: 'signal', text: 'Повторяющийся сигнал: координаты старой обсерватории. Можно сверить маршруты.', effect: { xp: 30 } }
  ];

  /* ---------- Погода и время суток ----------
     Погода детерминирована от игрового дня (календарь этапа 2 не меняется).
     Время суток — от реальных часов; оба только модифицируют исследование. */
  const weatherTypes = {
    clear: { name: 'Ясно', desc: 'Чистое небо. Отличные условия для исследования.', loot: 0, encounter: 0, energy: 0 },
    storm: { name: 'Буря', desc: 'Вихрь и помехи сканерам. Опасно, но в буре прячутся редкие находки.', loot: 0.25, encounter: 0.12, energy: 3 },
    fog: { name: 'Туман', desc: 'Видимость упала. Кто-то может подойти незамеченным.', loot: -0.1, encounter: 0.15, energy: 1 },
    calm: { name: 'Штиль', desc: 'Тихий день. Энергия тратится с запасом.', loot: 0, encounter: -0.05, energy: -2 },
    rain: { name: 'Дожди', desc: 'Металл покрывается плесенью, зато химикаты можно собрать.', loot: 0.1, encounter: 0.05, energy: 2 }
  };

  const planetWeather = {
    'tython': ['clear', 'calm', 'rain', 'fog'],
    'dantooine': ['calm', 'storm', 'clear', 'rain'],
    'nar-shaddaa': ['fog', 'calm', 'fog', 'storm'],
    'ilum': ['storm', 'clear', 'storm', 'fog'],
    'korriban': ['storm', 'clear', 'calm', 'storm'],
    'citadel': ['clear', 'clear', 'calm', 'clear']
  };

  const timePhases = [
    { id: 'night', name: 'Ночь', from: 0, to: 6, desc: 'Тёмное время. Наблюдательнее, но и противники смелее.', encounter: 0.08, loot: 0 },
    { id: 'morning', name: 'Утро', from: 6, to: 12, desc: 'Бодрое утро. Энергия тратится экономно.', encounter: 0, energy: -1 },
    { id: 'day', name: 'День', from: 12, to: 18, desc: 'Обычное светлое время.', encounter: 0, loot: 0.05 },
    { id: 'evening', name: 'Вечер', from: 18, to: 24, desc: 'Сумерки. Тени скрывают движения.', encounter: 0.05, loot: 0.05 }
  ];

  function poiForLocation(locationId) {
    return poi.filter(function (p) { return p.loc === locationId; });
  }

  function dungeonForLocation(locationId) {
    return dungeons.filter(function (d) { return d.loc === locationId; })[0] || null;
  }

  function dungeonForPlanet(planetId) {
    return dungeons.filter(function (d) { return d.planet === planetId; })[0] || null;
  }

  SW.data.explore = {
    poi: poi,
    poiForLocation: poiForLocation,
    dungeonTypes: dungeonTypes,
    dungeons: dungeons,
    dungeonForLocation: dungeonForLocation,
    dungeonForPlanet: dungeonForPlanet,
    dungeon: function (id) { return dungeons.filter(function (d) { return d.id === id; })[0] || null; },
    roomKinds: roomKinds,
    roomLoot: roomLoot,
    roomLootRare: roomLootRare,
    roomEvents: roomEvents,
    shipUpgrades: shipUpgrades,
    shipUpgrade: function (id) { return shipUpgrades.filter(function (u) { return u.id === id; })[0] || null; },
    travelEvents: travelEvents,
    weatherTypes: weatherTypes,
    planetWeather: planetWeather,
    timePhases: timePhases
  };
})();