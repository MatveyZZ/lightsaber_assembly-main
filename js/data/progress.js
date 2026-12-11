'use strict';
/* Skills, quests and achievements. */
(function () {
  const SW = window.SW;
  SW.data = SW.data || {};

  const skillTrees = [
    { id: 'saber', name: 'Владение мечом', icon: 'sword', color: '#5fe8ff' },
    { id: 'defense', name: 'Защита', icon: 'shield', color: '#6bff9e' },
    { id: 'speed', name: 'Скорость', icon: 'energy', color: '#f5c451' },
    { id: 'energy', name: 'Энергия', icon: 'star', color: '#c78bff' },
    { id: 'craft', name: 'Мастерство крафта', icon: 'hammer', color: '#ff9b4a' },
    { id: 'explore', name: 'Исследование', icon: 'compass', color: '#7fd4ff' }
  ];

  const skills = [
    { id: 'saber-form', tree: 'saber', name: 'Форма клинка', max: 3, req: null, effects: { damage: 0.06 }, desc: '+6% урона мечом за ранг.' },
    { id: 'precise-strike', tree: 'saber', name: 'Точный удар', max: 3, req: { id: 'saber-form', rank: 1 }, effects: { crit: 0.04 }, desc: '+4% шанса крита за ранг.' },
    { id: 'blade-dance', tree: 'saber', name: 'Танец клинка', max: 3, req: { id: 'saber-form', rank: 2 }, effects: { speed: 0.05 }, desc: '+5% скорости за ранг.' },
    { id: 'armor-breaker', tree: 'saber', name: 'Разрушитель брони', max: 3, req: { id: 'precise-strike', rank: 1 }, effects: { pierce: 0.06 }, desc: '+6% пробивания защиты за ранг.' },

    { id: 'iron-guard', tree: 'defense', name: 'Железная стойка', max: 3, req: null, effects: { block: 0.06 }, desc: '+6% эффективности блока за ранг.' },
    { id: 'vitality', tree: 'defense', name: 'Живучесть', max: 3, req: null, effects: { hp: 12 }, desc: '+12 к максимуму здоровья за ранг.' },
    { id: 'deflect', tree: 'defense', name: 'Отражение', max: 2, req: { id: 'iron-guard', rank: 2 }, effects: { energyOnBlock: 6 }, desc: 'Блок восстанавливает 6 энергии за ранг.' },
    { id: 'resilience', tree: 'defense', name: 'Стойкость', max: 2, req: { id: 'vitality', rank: 1 }, effects: { stability: 0.12, damageTaken: -0.05 }, desc: '+12% стабильности и -5% получаемого урона за ранг.' },

    { id: 'swift-step', tree: 'speed', name: 'Быстрый шаг', max: 3, req: null, effects: { dodge: 0.04 }, desc: '+4% уклонения за ранг.' },
    { id: 'initiative', tree: 'speed', name: 'Инициатива', max: 2, req: { id: 'swift-step', rank: 1 }, effects: { firstStrike: 0.25 }, desc: '25% шанс начать бой первым за ранг.' },
    { id: 'flow', tree: 'speed', name: 'Поток', max: 3, req: null, effects: { energyRegen: 3 }, desc: '+3 энергии в начале хода за ранг.' },
    { id: 'evasion', tree: 'speed', name: 'Ускользание', max: 2, req: { id: 'swift-step', rank: 2 }, effects: { lowHpDodge: 0.1 }, desc: '+10% уклонения при низком здоровье за ранг.' },

    { id: 'force-focus', tree: 'energy', name: 'Концентрация Силы', max: 3, req: null, effects: { energy: 12 }, desc: '+12 к максимуму энергии за ранг.' },
    { id: 'heal', tree: 'energy', name: 'Исцеление', max: 1, req: { id: 'force-focus', rank: 1 }, effects: { ability: 'heal' }, desc: 'Открывает способность «Исцеление».' },
    { id: 'lightning', tree: 'energy', name: 'Силовая молния', max: 1, req: { id: 'force-focus', rank: 2 }, effects: { ability: 'lightning' }, desc: 'Открывает способность «Молния».' },
    { id: 'barrier', tree: 'energy', name: 'Силовой барьер', max: 1, req: { id: 'force-focus', rank: 2 }, effects: { ability: 'barrier' }, desc: 'Открывает способность «Барьер».' },

    { id: 'salvager', tree: 'craft', name: 'Разборщик', max: 3, req: null, effects: { salvage: 0.15 }, desc: '+15% выгоды от переработки за ранг.' },
    { id: 'artificer', tree: 'craft', name: 'Искусник', max: 3, req: null, effects: { craft: 0.1 }, desc: '+10% шанса бонусного результата крафта за ранг.' },
    { id: 'crystal-lore', tree: 'craft', name: 'Знание кристаллов', max: 2, req: { id: 'artificer', rank: 1 }, effects: { crystal: 0.08 }, desc: '+8% силы эффекта кристалла за ранг.' },
    { id: 'masterwork', tree: 'craft', name: 'Шедевр', max: 2, req: { id: 'artificer', rank: 2 }, effects: { modSlots: 1 }, desc: '+1 слот модификации за ранг.' },

    { id: 'scout', tree: 'explore', name: 'Разведка', max: 3, req: null, effects: { explore: 0.08 }, desc: '+8% к находкам при исследовании за ранг.' },
    { id: 'survivalist', tree: 'explore', name: 'Выживание', max: 2, req: { id: 'scout', rank: 1 }, effects: { credits: 0.15 }, desc: '+15% кредитов из находок за ранг.' },
    { id: 'pathfinder', tree: 'explore', name: 'Следопыт', max: 1, req: { id: 'scout', rank: 2 }, effects: { rareFind: 0.12 }, desc: '+12% шанса редкой находки.' },
    { id: 'lorekeeper', tree: 'explore', name: 'Хранитель знаний', max: 2, req: { id: 'scout', rank: 2 }, effects: { xp: 0.1 }, desc: '+10% получаемого опыта за ранг.' }
  ];

  const skillById = {};
  skills.forEach(function (s) { skillById[s.id] = s; });

  const quests = [
    {
      id: 'q-awakening', name: 'Пробуждение клинка', type: 'main', giver: 'master-vehn',
      desc: 'Мастер Вен согласился учить вас, если вы докажете, что умеете слушать мир вокруг.',
      stages: [
        {
          text: 'Поговорите с мастером Веном в храме Тайтона.',
          objectives: [{ type: 'talk', id: 'master-vehn', count: 1, label: 'Поговорить с мастером Веном' }],
          rewards: { xp: 30, credits: 30, flag: 'craftUnlocked' }
        },
        {
          text: 'Осмотрите лесную рощу у храма.',
          objectives: [{ type: 'explore', id: 'tython-grove', count: 1, label: 'Исследовать лесную рощу' }],
          rewards: { xp: 40, credits: 30 }
        },
        {
          text: 'Отгоните падальщиков от тропы.',
          objectives: [{ type: 'kill', id: 'scav-beast', count: 2, label: 'Победить падальщиков' }],
          rewards: { xp: 80, credits: 60, items: [{ id: 'medkit', qty: 2 }], unlockRecipe: 'r-focus-lens', startQuest: 'q-first-blade' }
        }
      ]
    },
    {
      id: 'q-first-blade', name: 'Первый клинок', type: 'main', giver: 'master-vehn',
      desc: 'Соберите собственный световой меч и проверьте его в деле.',
      stages: [
        {
          text: 'Соберите световой меч в мастерской.',
          objectives: [{ type: 'build', count: 1, label: 'Создать световой меч' }],
          rewards: { xp: 50, credits: 50 }
        },
        {
          text: 'Экипируйте созданный меч.',
          objectives: [{ type: 'equip', count: 1, label: 'Экипировать меч' }],
          rewards: { xp: 50, credits: 40 }
        },
        {
          text: 'Победите тренировочного дроида.',
          objectives: [{ type: 'kill', id: 'training-droid', count: 1, label: 'Победить тренировочного дроида' }],
          rewards: { xp: 120, credits: 100, unlockPlanet: 'dantooine', unlockRecipe: 'r-saber-core' }
        }
      ]
    },
    {
      id: 'q-crystal-hunt', name: 'Голос кристаллов', type: 'side', giver: 'archivist-orn',
      desc: 'Архивист Орн просит принести осколки, чтобы открыть путь к кристаллическим пещерам Илума.',
      requires: { level: 2 },
      stages: [
        {
          text: 'Соберите три осколка кристалла.',
          objectives: [{ type: 'collect', id: 'crystal-shard', count: 3, label: 'Собрать осколки кристалла' }],
          rewards: { xp: 60, credits: 50 }
        },
        {
          text: 'Доберитесь до Илума.',
          objectives: [{ type: 'travel', id: 'ilum', count: 1, label: 'Прибыть на Илум' }],
          rewards: { xp: 150, credits: 120, unlockRecipe: 'r-mod-prism' }
        }
      ]
    },
    {
      id: 'q-lost-signal', name: 'Потерянный сигнал', type: 'explore', giver: 'explorer-sana',
      desc: 'Сана слышит повторяющийся сигнал из святилища на Дантуине.',
      requires: { level: 2 },
      stages: [
        {
          text: 'Исследуйте святилище Дантуина.',
          objectives: [{ type: 'explore', id: 'dantooine-ruins', count: 1, label: 'Исследовать святилище' }],
          rewards: { xp: 70, credits: 60 }
        },
        {
          text: 'Уничтожьте храмового стража.',
          objectives: [{ type: 'kill', id: 'temple-guardian', count: 1, label: 'Победить храмового стража' }],
          rewards: { xp: 180, credits: 140, items: [{ id: 'artifact-holocron', qty: 1 }] }
        }
      ]
    },
    {
      id: 'q-syndicate-debt', name: 'Долг Синдиката', type: 'side', giver: 'syndicate-voss',
      desc: 'Восс хочет, чтобы вы разобрались с охотником за головами, который мешает его делам.',
      requires: { level: 3 },
      failIf: { type: 'rep', faction: 'syndicate', below: -30 },
      stages: [
        {
          text: 'Прибыть на Нар-Шаддаа.',
          objectives: [{ type: 'travel', id: 'nar-shaddaa', count: 1, label: 'Прибыть на Нар-Шаддаа' }],
          rewards: { xp: 50, credits: 40 }
        },
        {
          text: 'Устранить охотника за головами.',
          objectives: [{ type: 'kill', id: 'bounty-hunter', count: 1, label: 'Победить охотника за головами' }],
          rewards: { xp: 160, credits: 150, rep: { faction: 'syndicate', value: 10 }, items: [{ id: 'mod-servo', qty: 1 }] }
        }
      ]
    },
    {
      id: 'q-forge-master', name: 'Мастер модификаций', type: 'craft', giver: 'engineer-kex',
      desc: 'Кекс хочет увидеть, как вы соберёте и установите модификацию клинка.',
      requires: { level: 2, flag: 'craftUnlocked' },
      stages: [
        {
          text: 'Соберите мод «Перегрузка».',
          objectives: [{ type: 'craft', id: 'mod-overcharge', count: 1, label: 'Создать мод перегрузки' }],
          rewards: { xp: 80, credits: 60 }
        },
        {
          text: 'Установите модификацию на меч.',
          objectives: [{ type: 'mod', count: 1, label: 'Установить мод на меч' }],
          rewards: { xp: 200, credits: 180, unlockRecipe: 'r-mod-pierce' }
        }
      ]
    },
    {
      id: 'q-tomb-of-echoes', name: 'Гробница Эха', type: 'main', giver: 'officer-drave',
      desc: 'Доминион просит закрыть древнюю гробницу, пока её страж не проснулся окончательно.',
      requires: { level: 5 },
      stages: [
        {
          text: 'Прибыть на Коррибан.',
          objectives: [{ type: 'travel', id: 'korriban', count: 1, label: 'Прибыть на Коррибан' }],
          rewards: { xp: 100, credits: 80 }
        },
        {
          text: 'Победить Стража Гробницы.',
          objectives: [{ type: 'kill', id: 'boss-guardian', count: 1, label: 'Победить Стража Гробницы' }],
          rewards: { xp: 500, credits: 500, rep: { faction: 'order', value: 20 }, unlockRecipe: 'r-mod-pierce', items: [{ id: 'tomb-sigil', qty: 1 }] }
        }
      ]
    },
    {
      id: 'q-galaxy-map', name: 'Карта странника', type: 'explore', giver: 'droid-echo',
      desc: 'Дроид-Эхо собирает карту из посещённых вами миров.',
      requires: { level: 2 },
      stages: [
        { text: 'Посетите Дантуин.', objectives: [{ type: 'travel', id: 'dantooine', count: 1, label: 'Посетить Дантуин' }], rewards: { xp: 50, credits: 40 } },
        { text: 'Посетите Нар-Шаддаа.', objectives: [{ type: 'travel', id: 'nar-shaddaa', count: 1, label: 'Посетить Нар-Шаддаа' }], rewards: { xp: 50, credits: 40 } },
        { text: 'Посетите Илум.', objectives: [{ type: 'travel', id: 'ilum', count: 1, label: 'Посетить Илум' }], rewards: { xp: 60, credits: 50 } },
        { text: 'Посетите Коррибан.', objectives: [{ type: 'travel', id: 'korriban', count: 1, label: 'Посетить Коррибан' }], rewards: { xp: 300, credits: 250, items: [{ id: 'artifact-compass', qty: 1 }] } }
      ]
    }
  ];

  const questById = {};
  quests.forEach(function (q) { questById[q.id] = q; });

  const achievements = [
    { id: 'first-sword', name: 'Первый клинок', desc: 'Создайте свой первый световой меч.', icon: 'sword', cond: { type: 'swords', value: 1 }, reward: { credits: 50, xp: 20 } },
    { id: 'smith-5', name: 'Кузнец', desc: 'Создайте 5 световых мечей.', icon: 'hammer', cond: { type: 'swords', value: 5 }, reward: { credits: 150, xp: 60 } },
    { id: 'smith-10', name: 'Мастер клинков', desc: 'Создайте 10 световых мечей.', icon: 'sword', cond: { type: 'swords', value: 10 }, reward: { credits: 400, xp: 150 } },
    { id: 'rare-combo', name: 'Редкая гармония', desc: 'Соберите обсидиановую рукоять, неоновый эмиттер и двойной кристалл.', icon: 'star', cond: { type: 'combo', handle: 3, emitter: 2, crystal: 5 }, reward: { credits: 300, xp: 120 } },
    { id: 'first-blood', name: 'Первая кровь', desc: 'Выиграйте первый бой.', icon: 'skull', cond: { type: 'wins', value: 1 }, reward: { credits: 40, xp: 20 } },
    { id: 'hunter-10', name: 'Охотник', desc: 'Выиграйте 10 боёв.', icon: 'skull', cond: { type: 'wins', value: 10 }, reward: { credits: 250, xp: 100 } },
    { id: 'boss-1', name: 'Убийца боссов', desc: 'Победите первого босса.', icon: 'trophy', cond: { type: 'bosses', value: 1 }, reward: { credits: 150, xp: 80 } },
    { id: 'boss-4', name: 'Легенда галактики', desc: 'Победите четырёх боссов.', icon: 'trophy', cond: { type: 'bosses', value: 4 }, reward: { credits: 600, xp: 300 } },
    { id: 'explorer-3', name: 'Странник', desc: 'Посетите 3 планеты.', icon: 'compass', cond: { type: 'planets', value: 3 }, reward: { credits: 150, xp: 60 } },
    { id: 'cartographer', name: 'Картограф', desc: 'Посетите все 6 планет и станций.', icon: 'map', cond: { type: 'planets', value: 6 }, reward: { credits: 400, xp: 200 } },
    { id: 'crystal-5', name: 'Кристаллограф', desc: 'Соберите 5 различных кристаллов и осколков.', icon: 'crystal', cond: { type: 'crystals', value: 5 }, reward: { credits: 180, xp: 80 } },
    { id: 'quest-3', name: 'Надёжный союзник', desc: 'Выполните 3 задания.', icon: 'scroll', cond: { type: 'quests', value: 3 }, reward: { credits: 150, xp: 80 } },
    { id: 'quest-8', name: 'Герой сектора', desc: 'Выполните 8 заданий.', icon: 'scroll', cond: { type: 'quests', value: 8 }, reward: { credits: 500, xp: 300 } },
    { id: 'crafter-5', name: 'Ремесленник', desc: 'Создайте 5 предметов по рецептам.', icon: 'hammer', cond: { type: 'crafted', value: 5 }, reward: { credits: 180, xp: 80 } },
    { id: 'rich', name: 'Кредитный мешок', desc: 'Накопите 1000 кредитов.', icon: 'coin', cond: { type: 'credits', value: 1000 }, reward: { credits: 100, xp: 50 } },
    { id: 'level-5', name: 'Опытный странник', desc: 'Достигните 5 уровня.', icon: 'star', cond: { type: 'level', value: 5 }, reward: { credits: 200, xp: 0 } },
    { id: 'level-10', name: 'Мастер галактики', desc: 'Достигните 10 уровня.', icon: 'star', cond: { type: 'level', value: 10 }, reward: { credits: 500, xp: 0 } },
    { id: 'friend', name: 'Друг фракции', desc: 'Достигните 50 репутации с любой фракцией.', icon: 'talk', cond: { type: 'rep', value: 50 }, reward: { credits: 250, xp: 100 } },
    { id: 'modder', name: 'Модификатор', desc: 'Установите 2 модификации на мечи.', icon: 'mod', cond: { type: 'mods', value: 2 }, reward: { credits: 150, xp: 60 } },
    { id: 'collector', name: 'Коллекционер', desc: 'Соберите 20 различных предметов.', icon: 'bag', cond: { type: 'items', value: 20 }, reward: { credits: 200, xp: 80 } },
    { id: 'enemy-8', name: 'Зоолог галактики', desc: 'Встретьте и победите 8 различных противников.', icon: 'eye', cond: { type: 'enemies', value: 8 }, reward: { credits: 250, xp: 120 } },
    { id: 'location-10', name: 'Путешественник', desc: 'Исследуйте 10 различных локаций.', icon: 'map', cond: { type: 'locations', value: 10 }, reward: { credits: 200, xp: 100 } }
  ];

  const achievementById = {};
  achievements.forEach(function (a) { achievementById[a.id] = a; });

  SW.data.progress = {
    skillTrees: skillTrees,
    skills: skills,
    skillById: skillById,
    quests: quests,
    questById: questById,
    achievements: achievements,
    achievementById: achievementById,
    skill: function (id) { return skillById[id] || null; },
    quest: function (id) { return questById[id] || null; },
    achievement: function (id) { return achievementById[id] || null; }
  };
})();
