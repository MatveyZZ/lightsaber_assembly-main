'use strict';
/* Galaxy, locations, enemies, NPCs, factions and character options. */
(function () {
  const SW = window.SW;
  SW.data = SW.data || {};

  const races = [
    {
      id: 'human', name: 'Человек', desc: 'Универсалы галактики. Быстро учатся и легко находят общий язык.',
      stats: { focus: 1, saber: 1 }, bonus: { xp: 0.05 }, hp: 0,
      portraits: ['assets/game/portraits/portrait-human-1.webp', 'assets/game/portraits/portrait-human-2.webp']
    },
    {
      id: 'miraluka', name: 'Миралука', desc: 'Видят сквозь Силу. Сильны в концентрации и исследовании.',
      stats: { focus: 2, saber: 1 }, bonus: { explore: 0.1 }, hp: 0,
      portraits: ['assets/game/portraits/portrait-miraluka-1.webp', 'assets/game/portraits/portrait-miraluka-2.webp']
    },
    {
      id: 'zabrak', name: 'Забрак', desc: 'Стойкие воины с высоким болевым порогом.',
      stats: { endurance: 2, strength: 1 }, bonus: {}, hp: 12,
      portraits: ['assets/game/portraits/portrait-zabrak-1.webp']
    },
    {
      id: 'droid', name: 'Дроид', desc: 'Собранный мастером помощник. Не устаёт и быстро считает.',
      stats: { intellect: 2, focus: 1 }, bonus: { energy: 10 }, hp: -6,
      portraits: ['assets/game/portraits/portrait-droid-1.webp']
    }
  ];

  const specs = [
    { id: 'guardian', name: 'Хранитель', desc: 'Тяжёлый клинок, высокая стойкость.', stats: { strength: 2, endurance: 1 }, hp: 15, energy: 0 },
    { id: 'sentinel', name: 'Страж', desc: 'Скорость, точность и уклонение.', stats: { agility: 2, saber: 1 }, hp: 0, energy: 5 },
    { id: 'consular', name: 'Консул', desc: 'Сила, энергия и способности.', stats: { focus: 2, intellect: 1 }, hp: -5, energy: 20 }
  ];

  const planets = [
    {
      id: 'tython', name: 'Тайтон', system: 'Система Тайтон', type: 'Мир храмов', danger: 1, level: '1–3',
      desc: 'Древняя колыбель Ордена. Леса скрывают руины, а в храме всё ещё горит свет наставников.',
      art: 'assets/game/locations/loc-forest.webp', icon: 'assets/game/planets/planet-tython.webp',
      resources: ['fiber', 'chem', 'scrap'], faction: 'order',
      locations: ['tython-grove', 'tython-temple', 'tython-ruins'], npcs: ['master-vehn'], quests: ['q-awakening', 'q-first-blade'],
      unlock: null
    },
    {
      id: 'dantooine', name: 'Дантуин', system: 'Система Дантуин', type: 'Равнины и руины', danger: 2, level: '2–5',
      desc: 'Ветреные равнины, старые фермы и забытые святилища. Здесь легко найти следы древних мастеров.',
      art: 'assets/game/locations/loc-plains.webp', icon: 'assets/game/planets/planet-dantooine.webp',
      resources: ['durasteel', 'fiber', 'crystal-shard'], faction: 'order',
      locations: ['dantooine-plains', 'dantooine-ruins', 'dantooine-cave'], npcs: ['explorer-sana'], quests: ['q-lost-signal'],
      unlock: { quest: 'q-awakening' }
    },
    {
      id: 'nar-shaddaa', name: 'Нар-Шаддаа', system: 'Система Йавин', type: 'Город-луна', danger: 3, level: '3–7',
      desc: 'Неоновые улицы, чёрный рынок и долги. Здесь продают всё, включая чужие секреты.',
      art: 'assets/game/locations/loc-city.webp', icon: 'assets/game/planets/planet-nar-shaddaa.webp',
      resources: ['circuit', 'power-cell', 'chem'], faction: 'syndicate',
      locations: ['nar-market', 'nar-undercity', 'nar-docks'], npcs: ['trader-mira', 'syndicate-voss'], quests: ['q-syndicate-debt'],
      unlock: { quest: 'q-first-blade' }
    },
    {
      id: 'ilum', name: 'Илум', system: 'Система Илум', type: 'Ледяной мир', danger: 4, level: '4–8',
      desc: 'Ледяные пустоши и кристаллические пещеры. Здесь рождаются лучшие клинки Ордена.',
      art: 'assets/game/locations/loc-ice.webp', icon: 'assets/game/planets/planet-ilum.webp',
      resources: ['crystal-shard', 'kyber-dust', 'ice-core'], faction: 'order',
      locations: ['ilum-field', 'ilum-cave', 'ilum-forge'], npcs: ['archivist-orn'], quests: ['q-crystal-hunt'],
      unlock: { quest: 'q-first-blade', level: 4 }
    },
    {
      id: 'korriban', name: 'Коррибан', system: 'Система Коррибан', type: 'Мир гробниц', danger: 5, level: '6–10',
      desc: 'Красные пески, гробницы древних лордов и тени, которые не хотят оставаться в прошлом.',
      art: 'assets/game/locations/loc-desert.webp', icon: 'assets/game/planets/planet-korriban.webp',
      resources: ['tomb-sigil', 'kyber-dust', 'ancient-relic'], faction: 'dominion',
      locations: ['korriban-valley', 'korriban-tomb', 'korriban-academy'], npcs: ['officer-drave'], quests: ['q-tomb-of-echoes'],
      unlock: { quest: 'q-crystal-hunt', level: 6 }
    },
    {
      id: 'citadel', name: 'Цитадель', system: 'Орбитальная станция', type: 'Космическая станция', danger: 0, level: '—',
      desc: 'Нейтральный узел галактики. Здесь можно починить корабль, торговать и услышать последние слухи.',
      art: 'assets/game/locations/loc-station.webp', icon: 'assets/game/planets/planet-citadel.webp',
      resources: ['circuit', 'coolant', 'nav-chip'], faction: 'neutral',
      locations: ['citadel-hangar', 'citadel-market', 'citadel-command'], npcs: ['engineer-kex', 'droid-echo'], quests: ['q-forge-master', 'q-galaxy-map'],
      unlock: { level: 2 }
    }
  ];

  const locations = [
    {
      id: 'tython-grove', planet: 'tython', name: 'Лесная роща', type: 'Лес', danger: 1,
      art: 'assets/game/locations/loc-forest.webp',
      desc: 'Тихая роща у подножия храма. В траве блестят осколки и снуют мелкие звери.',
      resources: ['fiber', 'chem', 'scrap'], enemies: ['scav-beast', 'training-droid'], npcs: [], secret: 'crystal-shard'
    },
    {
      id: 'tython-temple', planet: 'tython', name: 'Храм Тайтона', type: 'Храм', danger: 1,
      art: 'assets/game/locations/loc-temple.webp',
      desc: 'Светлые залы и старые тренировочные площадки. Здесь ждёт мастер Вен.',
      resources: ['fiber', 'circuit'], enemies: ['training-droid'], npcs: ['master-vehn'], secret: 'key-temple'
    },
    {
      id: 'tython-ruins', planet: 'tython', name: 'Забытые руины', type: 'Руины', danger: 2,
      art: 'assets/game/locations/loc-ruins.webp',
      desc: 'Полуразрушенные стены и подземные ходы. Слишком тихо даже для Тайтона.',
      resources: ['scrap', 'crystal-shard'], enemies: ['temple-guardian'], npcs: [], secret: 'ancient-relic'
    },
    {
      id: 'dantooine-plains', planet: 'dantooine', name: 'Ветреные равнины', type: 'Равнины', danger: 2,
      art: 'assets/game/locations/loc-plains.webp',
      desc: 'Трава по пояс, одинокие фермы и следы старых боёв.',
      resources: ['fiber', 'durasteel'], enemies: ['raider', 'scav-beast'], npcs: ['explorer-sana'], secret: 'nav-chip'
    },
    {
      id: 'dantooine-ruins', planet: 'dantooine', name: 'Святилище Дантуина', type: 'Руины', danger: 3,
      art: 'assets/game/locations/loc-ruins.webp',
      desc: 'Круг камней и вход в подземелье. Отсюда шёл потерянный сигнал.',
      resources: ['durasteel', 'crystal-shard'], enemies: ['temple-guardian', 'raider'], npcs: [], secret: 'artifact-holocron'
    },
    {
      id: 'dantooine-cave', planet: 'dantooine', name: 'Пещеры под равнинами', type: 'Пещера', danger: 3,
      art: 'assets/game/locations/loc-cave.webp',
      desc: 'Влажные тоннели с кристаллическими жилами и чужими следами.',
      resources: ['crystal-shard', 'kyber-dust', 'chem'], enemies: ['scav-beast', 'ice-stalker'], npcs: [], secret: 'kyber-dust'
    },
    {
      id: 'nar-market', planet: 'nar-shaddaa', name: 'Верхний рынок', type: 'Город', danger: 2,
      art: 'assets/game/locations/loc-city.webp',
      desc: 'Реклама, лотки и толпа. Здесь можно купить почти всё, если хватит кредитов.',
      resources: ['circuit', 'power-cell'], enemies: ['raider'], npcs: ['trader-mira'], secret: 'mod-focus'
    },
    {
      id: 'nar-undercity', planet: 'nar-shaddaa', name: 'Нижний город', type: 'Город', danger: 4,
      art: 'assets/game/locations/loc-undercity.webp',
      desc: 'Тёмные уровни, где закон заканчивается на входе.',
      resources: ['scrap', 'circuit', 'chem'], enemies: ['bounty-hunter', 'raider'], npcs: ['syndicate-voss'], secret: 'tomb-sigil'
    },
    {
      id: 'nar-docks', planet: 'nar-shaddaa', name: 'Доки', type: 'Станция', danger: 3,
      art: 'assets/game/locations/loc-docks.webp',
      desc: 'Ржавые платформы и корабли без опознавательных знаков.',
      resources: ['power-cell', 'coolant', 'nav-chip'], enemies: ['war-droid', 'bounty-hunter'], npcs: [], secret: 'key-station'
    },
    {
      id: 'ilum-field', planet: 'ilum', name: 'Ледяное поле', type: 'Ледник', danger: 4,
      art: 'assets/game/locations/loc-field.webp',
      desc: 'Ветер, снег и синие отблески под коркой льда.',
      resources: ['ice-core', 'crystal-shard'], enemies: ['ice-stalker', 'scav-beast'], npcs: [], secret: 'ice-core'
    },
    {
      id: 'ilum-cave', planet: 'ilum', name: 'Кристаллическая пещера', type: 'Пещера', danger: 5,
      art: 'assets/game/locations/loc-cave.webp',
      desc: 'Стены поют от энергии. Кристаллы растут прямо из камня.',
      resources: ['kyber-dust', 'crystal-shard', 'ice-core'], enemies: ['ice-stalker', 'temple-guardian'], npcs: [], secret: 'mod-prism'
    },
    {
      id: 'ilum-forge', planet: 'ilum', name: 'Древняя кузница', type: 'Храм', danger: 4,
      art: 'assets/game/locations/loc-forge.webp',
      desc: 'Заброшенная кузница Ордена. Здесь архивист Орн хранит знания.',
      resources: ['alloy', 'focus-lens'], enemies: ['temple-guardian'], npcs: ['archivist-orn'], secret: 'artifact-shard'
    },
    {
      id: 'korriban-valley', planet: 'korriban', name: 'Долина лордов', type: 'Пустыня', danger: 5,
      art: 'assets/game/locations/loc-valley.webp',
      desc: 'Красный песок и статуи, чьи лица стёрты временем.',
      resources: ['tomb-sigil', 'scrap'], enemies: ['sith-acolyte', 'raider'], npcs: [], secret: 'tomb-sigil'
    },
    {
      id: 'korriban-tomb', planet: 'korriban', name: 'Гробница Эха', type: 'Гробница', danger: 6,
      art: 'assets/game/locations/loc-tomb.webp',
      desc: 'Глубокие залы, печати на дверях и тяжёлое дыхание тьмы.',
      resources: ['tomb-sigil', 'ancient-relic', 'kyber-dust'], enemies: ['sith-acolyte', 'boss-guardian'], npcs: [], secret: 'ancient-relic'
    },
    {
      id: 'korriban-academy', planet: 'korriban', name: 'Академия Доминиона', type: 'База', danger: 5,
      art: 'assets/game/locations/loc-academy.webp',
      desc: 'Бетон, красные флаги и офицеры, которые не любят вопросы.',
      resources: ['circuit', 'power-cell'], enemies: ['war-droid', 'sith-acolyte'], npcs: ['officer-drave'], secret: 'key-tomb'
    },
    {
      id: 'citadel-hangar', planet: 'citadel', name: 'Гангар', type: 'Станция', danger: 0,
      art: 'assets/game/locations/loc-hangar.webp',
      desc: 'Ремонтные краны, топливные шланги и вечный запах озона.',
      resources: ['scrap', 'coolant'], enemies: [], npcs: ['engineer-kex'], secret: 'circuit'
    },
    {
      id: 'citadel-market', planet: 'citadel', name: 'Торговая палуба', type: 'Станция', danger: 0,
      art: 'assets/game/locations/loc-market.webp',
      desc: 'Нейтральная территория. Здесь не задают лишних вопросов.',
      resources: ['circuit', 'power-cell', 'medkit'], enemies: [], npcs: [], secret: 'stim'
    },
    {
      id: 'citadel-command', planet: 'citadel', name: 'Командный уровень', type: 'Станция', danger: 1,
      art: 'assets/game/locations/loc-command.webp',
      desc: 'Экраны, карты и дроид-эхо, который помнит слишком много.',
      resources: ['nav-chip', 'circuit'], enemies: ['war-droid'], npcs: ['droid-echo'], secret: 'key-station'
    }
  ];

  const enemyAbilities = {
    slash: { name: 'Удар', power: 1, cost: 0, cd: 0 },
    heavy: { name: 'Тяжёлый удар', power: 1.55, cost: 10, cd: 2 },
    beam: { name: 'Энергетический луч', power: 1.3, cost: 12, cd: 2, pierce: 25 },
    heal: { name: 'Восстановление', power: 0, cost: 15, cd: 4, heal: 0.28 },
    shield: { name: 'Щит', power: 0, cost: 10, cd: 3, block: 0.5 },
    frenzy: { name: 'Серия ударов', power: 0.75, cost: 15, cd: 3, hits: 2 },
    drain: { name: 'Вытягивание сил', power: 1.1, cost: 14, cd: 3, drain: 0.3 },
    poison: { name: 'Токсин', power: 0.7, cost: 8, cd: 2, effect: 'poison' },
    /* Этап 5: новые архетипы — дальнобойный, силовой, тяжёлый, защитный. */
    snipe: { name: 'Точный выстрел', power: 1.25, cost: 14, cd: 3, pierce: 40, telegraph: true },
    push: { name: 'Толчок Силой', power: 0.8, cost: 12, cd: 3, effect: 'push' },
    lightning: { name: 'Молния', power: 1.45, cost: 18, cd: 4, pierce: 30 },
    guard: { name: 'Барьер', power: 0, cost: 12, cd: 4, block: 0.7 }
  };

  const enemies = [
    { id: 'training-droid', name: 'Тренировочный дроид', cls: 'normal', level: 1, hp: 45, energy: 20, atk: 8, def: 2, speed: 6, xp: 25, credits: 18, drops: [{ id: 'scrap', chance: 0.7, qty: 1 }], abilities: ['slash'], desc: 'Старый спарринг-дроид с тупым клинком.', planet: 'tython' },
    { id: 'scav-beast', name: 'Падальщик', cls: 'normal', level: 2, hp: 55, energy: 15, atk: 10, def: 3, speed: 9, xp: 30, credits: 15, drops: [{ id: 'fiber', chance: 0.6, qty: 1 }, { id: 'chem', chance: 0.3, qty: 1 }], abilities: ['slash', 'poison'], desc: 'Хищник, привыкший к запаху металла.', planet: 'tython' },
    { id: 'raider', name: 'Налётчик', cls: 'normal', level: 3, hp: 70, energy: 30, atk: 12, def: 4, speed: 8, xp: 40, credits: 30, drops: [{ id: 'scrap', chance: 0.7, qty: 2 }, { id: 'circuit', chance: 0.3, qty: 1 }], abilities: ['slash', 'heavy'], desc: 'Вооружённый мародёр с чужим клинком.', planet: 'dantooine', group: ['raider', 'swift-stalker'] },
    { id: 'temple-guardian', name: 'Храмовый страж', cls: 'elite', level: 4, hp: 120, energy: 50, atk: 15, def: 7, speed: 7, xp: 70, credits: 60, drops: [{ id: 'alloy', chance: 0.5, qty: 1 }, { id: 'crystal-shard', chance: 0.4, qty: 1 }], abilities: ['slash', 'shield', 'beam'], desc: 'Древний автомат, всё ещё охраняющий залы.', planet: 'tython' },
    { id: 'ice-stalker', name: 'Ледяной охотник', cls: 'elite', level: 5, hp: 130, energy: 40, atk: 17, def: 6, speed: 11, xp: 80, credits: 70, drops: [{ id: 'ice-core', chance: 0.45, qty: 1 }, { id: 'fiber', chance: 0.5, qty: 2 }], abilities: ['slash', 'frenzy', 'poison'], desc: 'Быстрый зверь, сливающийся со снегом.', planet: 'ilum' },
    { id: 'sith-acolyte', name: 'Ситх-послушник', cls: 'elite', level: 6, hp: 110, energy: 60, atk: 16, def: 5, speed: 9, xp: 75, credits: 80, drops: [{ id: 'kyber-dust', chance: 0.4, qty: 1 }, { id: 'tomb-sigil', chance: 0.2, qty: 1 }], abilities: ['slash', 'beam', 'drain'], desc: 'Ученик, слишком уверенный в своей силе.', planet: 'korriban' },
    { id: 'bounty-hunter', name: 'Охотник за головами', cls: 'elite', level: 5, hp: 140, energy: 55, atk: 18, def: 8, speed: 10, xp: 90, credits: 110, drops: [{ id: 'power-cell', chance: 0.6, qty: 1 }, { id: 'nav-chip', chance: 0.2, qty: 1 }], abilities: ['slash', 'heavy', 'shield'], desc: 'Профессионал. Ничего личного.', planet: 'nar-shaddaa' },
    { id: 'war-droid', name: 'Боевой дроид', cls: 'elite', level: 6, hp: 160, energy: 40, atk: 16, def: 12, speed: 5, xp: 85, credits: 90, drops: [{ id: 'alloy', chance: 0.6, qty: 1 }, { id: 'circuit', chance: 0.5, qty: 1 }], abilities: ['heavy', 'beam', 'shield'], desc: 'Тяжёлая машина с армейской прошивкой.', planet: 'nar-shaddaa' },
    { id: 'boss-inquisitor', name: 'Инквизитор Вейл', cls: 'boss', level: 7, hp: 260, energy: 90, atk: 20, def: 9, speed: 10, xp: 200, credits: 250, drops: [{ id: 'kyber-dust', chance: 1, qty: 2 }, { id: 'mod-prism', chance: 0.5, qty: 1 }], abilities: ['slash', 'beam', 'drain', 'frenzy'], desc: 'Тень Доминиона, идущая по следу мастера.', planet: 'korriban', boss: true, phases: [{ at: 0.66, name: 'Преследование', atkMult: 1.25, speedMult: 1.15, telegraph: 'Клинок Вейла вспыхивает ярче — он ускоряется.' }, { at: 0.33, name: 'Приговор', atkMult: 1.5, speedMult: 1.3, telegraph: 'Вейл опускает клинок обеими руками: каждый удар теперь смертелен.' }] },
    { id: 'boss-warlord', name: 'Военачальник Кракс', cls: 'boss', level: 8, hp: 320, energy: 80, atk: 24, def: 12, speed: 7, xp: 240, credits: 300, drops: [{ id: 'alloy', chance: 1, qty: 2 }, { id: 'mod-overcharge', chance: 0.5, qty: 1 }], abilities: ['heavy', 'frenzy', 'shield'], desc: 'Командир наёмников, который не проигрывает.', planet: 'nar-shaddaa', boss: true, phases: [{ at: 0.66, name: 'Ярость', atkMult: 1.3, speedMult: 1.1, telegraph: 'Кракс бьёт по себе в грудь: берёт инерцию разгоном.' }, { at: 0.33, name: 'Последний приказ', atkMult: 1.55, speedMult: 1.2, telegraph: 'Кракс активирует аварийный оверчардж — удары тяжелеют вдвое.' }] },
    { id: 'boss-guardian', name: 'Страж Гробницы', cls: 'boss', level: 9, hp: 380, energy: 100, atk: 22, def: 15, speed: 6, xp: 280, credits: 350, drops: [{ id: 'tomb-sigil', chance: 1, qty: 2 }, { id: 'ancient-relic', chance: 0.6, qty: 1 }], abilities: ['heavy', 'beam', 'shield', 'heal'], desc: 'Каменный колосс, помнящий имена лордов.', planet: 'korriban', boss: true, phases: [{ at: 0.66, name: 'Пробуждение', atkMult: 1.25, speedMult: 1.2, telegraph: 'Каменные плечи Стража трескаются — он набирает скорость.' }, { at: 0.33, name: 'Гнев лордов', atkMult: 1.5, speedMult: 1.25, telegraph: 'Гробница гудит: Страж черпит силу из древных печатей.' }] },
    { id: 'boss-overseer', name: 'Надзиратель Цитадели', cls: 'boss', level: 8, hp: 300, energy: 90, atk: 21, def: 10, speed: 9, xp: 260, credits: 320, drops: [{ id: 'nav-chip', chance: 1, qty: 1 }, { id: 'mod-focus', chance: 0.5, qty: 1 }], abilities: ['beam', 'drain', 'frenzy'], desc: 'Система станции, решившая, что ей можно доверять.', planet: 'citadel', boss: true, phases: [{ at: 0.66, name: 'Перезапуск', atkMult: 1.3, speedMult: 1.15, telegraph: 'Надзиратель перераспределяет мощность: лучи бьют чаще.' }, { at: 0.33, name: 'Карантин', atkMult: 1.5, speedMult: 1.3, telegraph: 'Станция блокирует отступление: все системы Надзирателя на пределе.' }] },
    /* Этап 5: новые архетипы противников. */
    { id: 'swift-stalker', name: 'Быстрый сталкер', cls: 'normal', level: 4, hp: 80, energy: 35, atk: 13, def: 3, speed: 14, xp: 55, credits: 45, drops: [{ id: 'fiber', chance: 0.5, qty: 2 }, { id: 'circuit', chance: 0.3, qty: 1 }], abilities: ['slash', 'frenzy'], desc: 'Молниеносный противник: бьёт сериями и отступает.', planet: 'nar-shaddaa' },
    { id: 'siege-droid', name: 'Осадный дроид', cls: 'elite', level: 6, hp: 220, energy: 45, atk: 19, def: 16, speed: 4, xp: 100, credits: 105, drops: [{ id: 'alloy', chance: 0.6, qty: 2 }, { id: 'power-cell', chance: 0.4, qty: 1 }], abilities: ['heavy', 'guard'], desc: 'Ходячая батарея. Медленный, но почти непробиваемый.', planet: 'korriban' },
    { id: 'aegis-frame', name: 'Защитная рама', cls: 'defensive', level: 5, hp: 180, energy: 60, atk: 12, def: 14, speed: 6, xp: 80, credits: 85, drops: [{ id: 'coolant', chance: 0.5, qty: 1 }, { id: 'circuit', chance: 0.4, qty: 2 }], abilities: ['guard', 'shield', 'heal'], desc: 'Охранная конструкция: щиты, ремонт и терпение.', planet: 'nar-shaddaa' },
    { id: 'sniper-droid', name: 'Дроид-снайпер', cls: 'ranged', level: 5, hp: 90, energy: 50, atk: 16, def: 4, speed: 8, xp: 75, credits: 80, drops: [{ id: 'power-cell', chance: 0.5, qty: 1 }, { id: 'nav-chip', chance: 0.2, qty: 1 }], abilities: ['snipe', 'beam'], desc: 'Держит дистанцию. Телеграф выстрела виден заранее.', planet: 'dantooine' },
    { id: 'force-adept', name: 'Адепт Силы', cls: 'force', level: 7, hp: 140, energy: 90, atk: 18, def: 7, speed: 9, xp: 120, credits: 130, drops: [{ id: 'kyber-dust', chance: 0.5, qty: 1 }, { id: 'crystal-shard', chance: 0.4, qty: 2 }], abilities: ['push', 'lightning', 'drain'], desc: 'Уверен в силе больше, чем в клинке.', planet: 'ilum' }
  ];

  const factions = [
    { id: 'order', name: 'Орден Хранителей', color: '#5fe8ff', desc: 'Хранители мира и знаний. Ценят честь, обучение и светлые клинки.' },
    { id: 'syndicate', name: 'Синдикат', color: '#ff9b4a', desc: 'Контрабандисты и торговцы. Ценят прибыль и свободу.' },
    { id: 'dominion', name: 'Доминион', color: '#ff5b6e', desc: 'Железный порядок. Ценят силу и результат.' }
  ];

  const npcs = [
    {
      id: 'master-vehn', name: 'Мастер Вен', role: 'Мастер клинка', planet: 'tython', location: 'tython-temple', faction: 'order',
      portrait: 'assets/game/portraits/portrait-human-2.webp',
      desc: 'Старый мастер, который видел слишком много сломанных клинков.',
      dialogue: {
        root: {
          text: 'Ты пришёл вовремя. Клинок — это не металл. Это решение, которое ты принимаешь каждый раз, когда берёшь его в руки.',
          options: [
            { text: 'Кто вы?', next: 'lore' },
            { text: 'Мне нужен меч.', next: 'quest' },
            { text: 'Научите меня крафту.', action: 'flag:craftUnlocked', next: 'craft' },
            { text: 'До свидания.', action: 'end' }
          ]
        },
        lore: {
          text: 'Я собираю клинки дольше, чем ты живёшь. Каждая рукоять помнит руку мастера, каждый кристалл — его выбор.',
          options: [{ text: 'Понятно.', next: 'root' }]
        },
        quest: {
          text: 'Сначала докажи, что умеешь слушать. Осмотрись в роще, найди следы и вернись. Потом поговорим о клинке.',
          options: [
            { text: 'Я согласен.', action: 'quest:start:q-awakening', next: 'accepted' },
            { text: 'Позже.', next: 'root' }
          ]
        },
        accepted: {
          text: 'Иди в рощу. И не трогай то, что светится само по себе.',
          options: [{ text: 'Выйти.', action: 'end' }]
        },
        craft: {
          text: 'Крафт — это разговор с материалом. Начни с простого: собери медпак и сплав. Рецепты уже в твоём журнале.',
          options: [{ text: 'Спасибо.', next: 'root' }]
        }
      }
    },
    {
      id: 'explorer-sana', name: 'Сана', role: 'Разведчица', planet: 'dantooine', location: 'dantooine-plains', faction: 'order',
      portrait: 'assets/game/portraits/portrait-miraluka-1.webp',
      desc: 'Разведчица, которая слышит сигналы там, где другие видят только камни.',
      dialogue: {
        root: {
          text: 'Ты тоже слышишь этот гул? Он идёт из святилища. Я бы проверила сама, но у меня закончились патроны.',
          options: [
            { text: 'Что там?', next: 'signal' },
            { text: 'Я проверю.', action: 'quest:start:q-lost-signal', next: 'accepted' },
            { text: 'До встречи.', action: 'end' }
          ]
        },
        signal: {
          text: 'Старый передатчик. Он повторяет одно имя уже сорок лет. Если найдёшь источник — узнаешь больше.',
          options: [{ text: 'Назад.', next: 'root' }]
        },
        accepted: {
          text: 'Святилище к востоку. Ищи вход под кругом камней.',
          options: [{ text: 'Выйти.', action: 'end' }]
        }
      }
    },
    {
      id: 'trader-mira', name: 'Мира', role: 'Торговец', planet: 'nar-shaddaa', location: 'nar-market', faction: 'syndicate',
      portrait: 'assets/game/portraits/portrait-human-1.webp',
      desc: 'Улыбчивая торговка, у которой всегда есть то, что тебе нужно.',
      shop: { stock: ['medkit', 'stim', 'power-cell', 'circuit', 'fiber', 'durasteel', 'mod-servo', 'scanner'] },
      dialogue: {
        root: {
          text: 'Кредиты вперёд, вопросы потом. Что ищем?',
          options: [
            { text: 'Покажи товар.', action: 'shop' },
            { text: 'Есть работа?', next: 'work' },
            { text: 'Просто смотрю.', action: 'end' }
          ]
        },
        work: {
          text: 'Есть один должник. Найди его в нижнем городе и объясни, что долги надо платить. Или заплати сам — мне без разницы.',
          options: [
            { text: 'Я разберусь.', action: 'quest:start:q-syndicate-debt', next: 'accepted' },
            { text: 'Не сегодня.', next: 'root' }
          ]
        },
        accepted: {
          text: 'Он обычно у доков. Не дай ему уйти.',
          options: [{ text: 'Выйти.', action: 'end' }]
        }
      }
    },
    {
      id: 'syndicate-voss', name: 'Восс', role: 'Босс Синдиката', planet: 'nar-shaddaa', location: 'nar-undercity', faction: 'syndicate',
      portrait: 'assets/game/portraits/portrait-zabrak-1.webp',
      desc: 'Крупный забрак с очень спокойным голосом.',
      dialogue: {
        root: {
          text: 'Ты пришёл за долгом? Смело. Или глупо. Пока не решил.',
          options: [
            { text: 'Долг будет закрыт.', action: 'quest:start:q-syndicate-debt', next: 'deal' },
            { text: 'Мне нужны контакты.', action: 'rep:syndicate:5', next: 'contacts' },
            { text: 'Уйти.', action: 'end' }
          ]
        },
        deal: {
          text: 'Хорошо. Один охотник мешает мне больше, чем ты. Убери его — и мы в расчёте.',
          options: [{ text: 'Принято.', action: 'end' }]
        },
        contacts: {
          text: 'Связи стоят дорого. Но ты мне нравишься. Держи наводку на доки.',
          options: [{ text: 'Спасибо.', next: 'root' }]
        }
      }
    },
    {
      id: 'engineer-kex', name: 'Кекс', role: 'Инженер', planet: 'citadel', location: 'citadel-hangar', faction: 'neutral',
      portrait: 'assets/game/portraits/portrait-droid-1.webp',
      desc: 'Дроид-инженер с манией всё улучшать.',
      shop: { stock: ['alloy', 'focus-lens', 'power-cell', 'coolant', 'mod-overcharge', 'mod-guard', 'mod-focus'] },
      dialogue: {
        root: {
          text: 'О, живой клинок! Или клинок живого? Неважно. Хочешь сделать его лучше?',
          options: [
            { text: 'Покажи моды.', action: 'shop' },
            { text: 'Что можно улучшить?', next: 'mods' },
            { text: 'Позже.', action: 'end' }
          ]
        },
        mods: {
          text: 'Модификация — это не просто цифры. Это характер клинка. Собери мод и установи его в мастерской.',
          options: [
            { text: 'Дай задание.', action: 'quest:start:q-forge-master', next: 'accepted' },
            { text: 'Назад.', next: 'root' }
          ]
        },
        accepted: {
          text: 'Собери перегрузку и поставь её на любой меч. Потом покажи мне результат.',
          options: [{ text: 'Выйти.', action: 'end' }]
        }
      }
    },
    {
      id: 'archivist-orn', name: 'Архивист Орн', role: 'Хранитель знаний', planet: 'ilum', location: 'ilum-forge', faction: 'order',
      portrait: 'assets/game/portraits/portrait-miraluka-2.webp',
      desc: 'Миралука, которая читает историю кристаллов на ощупь.',
      shop: { stock: ['crystal-shard', 'kyber-dust', 'ice-core', 'focus-lens', 'mod-prism'] },
      dialogue: {
        root: {
          text: 'Кристаллы помнят больше, чем мы. Принеси мне осколки — я научу тебя слышать их.',
          options: [
            { text: 'Что нужно?', action: 'quest:start:q-crystal-hunt', next: 'task' },
            { text: 'Покажи товар.', action: 'shop' },
            { text: 'Уйти.', action: 'end' }
          ]
        },
        task: {
          text: 'Три осколка. Любых. Потом я открою тебе путь на Илум.',
          options: [{ text: 'Я вернусь.', action: 'end' }]
        }
      }
    },
    {
      id: 'officer-drave', name: 'Офицер Дрейв', role: 'Офицер Доминиона', planet: 'korriban', location: 'korriban-academy', faction: 'dominion',
      portrait: 'assets/game/portraits/portrait-human-2.webp',
      desc: 'Человек, который верит в порядок больше, чем в людей.',
      dialogue: {
        root: {
          text: 'Гробница Эха открыта. Это плохо для всех. Если ты действительно мастер, закрой её.',
          options: [
            { text: 'Что внутри?', next: 'tomb' },
            { text: 'Я закрою.', action: 'quest:start:q-tomb-of-echoes', next: 'accepted' },
            { text: 'Не моя проблема.', action: 'rep:dominion:-5', next: 'cold' }
          ]
        },
        tomb: {
          text: 'Страж. Он не спит уже тысячу лет и не собирается начинать.',
          options: [{ text: 'Назад.', next: 'root' }]
        },
        accepted: {
          text: 'Ключ у тебя уже есть. Или будет, если найдёшь его в долине.',
          options: [{ text: 'Выйти.', action: 'end' }]
        },
        cold: {
          text: 'Тогда не мешай тем, кто работает.',
          options: [{ text: 'Уйти.', action: 'end' }]
        }
      }
    },
    {
      id: 'droid-echo', name: 'Дроид-Эхо', role: 'Навигационный дроид', planet: 'citadel', location: 'citadel-command', faction: 'neutral',
      portrait: 'assets/game/portraits/portrait-droid-1.webp',
      desc: 'Дроид, который помнит маршруты, которых больше нет на картах.',
      dialogue: {
        root: {
          text: 'Приветствую, странник. Я могу проложить маршрут, если ты уже видел достаточно галактики.',
          options: [
            { text: 'Что ты знаешь?', next: 'lore' },
            { text: 'Дай маршрут.', action: 'quest:start:q-galaxy-map', next: 'route' },
            { text: 'Уйти.', action: 'end' }
          ]
        },
        lore: {
          text: 'Четыре мира, четыре следа. Тайтон, Дантуин, Нар-Шаддаа и Илум. Дальше — только Коррибан.',
          options: [{ text: 'Назад.', next: 'root' }]
        },
        route: {
          text: 'Посети миры и вернись. Я соберу карту из твоих воспоминаний.',
          options: [{ text: 'Принято.', action: 'end' }]
        }
      }
    }
  ];

  const byId = {};
  planets.forEach(function (p) { byId[p.id] = p; });
  const locById = {};
  locations.forEach(function (l) { locById[l.id] = l; });
  const enemyById = {};
  enemies.forEach(function (e) { enemyById[e.id] = e; });
  const npcById = {};
  npcs.forEach(function (n) { npcById[n.id] = n; });
  const factionById = {};
  factions.forEach(function (f) { factionById[f.id] = f; });

  SW.data.world = {
    races: races,
    specs: specs,
    planets: planets,
    locations: locations,
    enemies: enemies,
    enemyAbilities: enemyAbilities,
    npcs: npcs,
    factions: factions,
    planet: function (id) { return byId[id] || null; },
    location: function (id) { return locById[id] || null; },
    enemy: function (id) { return enemyById[id] || null; },
    npc: function (id) { return npcById[id] || null; },
    faction: function (id) { return factionById[id] || null; },
    planetLocations: function (planetId) {
      return locations.filter(function (l) { return l.planet === planetId; });
    }
  };
})();
