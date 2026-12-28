'use strict';
/* Этап 4: данные сюжета — кампания из 5 актов, выборы, концовки, спутники,
   шкала стороны Силы. Основа: docs/global-redesign/10-STORY-AND-WORLD.md.
   Задания используют существующий движок целей (js/game/quests.js). */
(function () {
  const SW = window.SW;
  SW.data = SW.data || {};

  /* ---------- Кампания: 5 актов ----------
     Каждое задание совместимо с движком заданий (js/game/quests.js).
     type: 'campaign'. act: 1..5. choices фиксируются в state.story.choices. */
  const campaign = [
    /* ===== АКТ I. Пробуждение мастера ===== */
    {
      id: 'q-c1-workshop', act: 1, name: 'Открытая мастерская', giver: 'engineer-kex',
      desc: 'Кекс хочет, чтобы вы освоили верстаки и выполнили первый заказ.',
      requires: { level: 1 },
      stages: [
        { text: 'Соберите любой клинок в мастерской.', objectives: [{ type: 'build', count: 1, label: 'Создать клинок' }], rewards: { xp: 40, credits: 40 } },
        { text: 'Выполните первый заказ мастерской.', objectives: [{ type: 'order', count: 1, label: 'Сдать заказ' }], rewards: { xp: 60, credits: 80, flag: 'story-act1' } }
      ]
    },
    {
      id: 'q-c1-echo', act: 1, name: 'Сигнал из архива', giver: 'droid-echo',
      desc: 'Дроид-Эхо перехватил заказ с деталью, которой нет в каталогах.',
      requires: { flag: 'story-act1' },
      stages: [
        { text: 'Поговорите с Дроидом-Эхо на командном уровне.', objectives: [{ type: 'talk', id: 'droid-echo', count: 1, label: 'Поговорить с Эхо' }], rewards: { xp: 50, credits: 30 } },
        {
          text: 'Эхо предлагает проследить за деталью. Выбор влияет на дальнейшую историю.',
          objectives: [{ type: 'story-choice', id: 'c1-trace', count: 1, label: 'Решить: проследить за деталью' }],
          rewards: { xp: 80, credits: 60, startQuest: 'q-c2-shards' }
        }
      ]
    },

    /* ===== АКТ II. След кристаллов ===== */
    {
      id: 'q-c2-shards', act: 2, name: 'След кристаллов', giver: 'explorer-sana',
      desc: 'Сана нашла карту к руинам, где хранились древние осколки.',
      requires: { level: 3 },
      stages: [
        { text: 'Доберитесь до Дантуина.', objectives: [{ type: 'travel', id: 'dantooine', count: 1, label: 'Прибыть на Дантуин' }], rewards: { xp: 60, credits: 50 } },
        { text: 'Исследуйте святилище Дантуина.', objectives: [{ type: 'explore', id: 'dantooine-ruins', count: 1, label: 'Исследовать святилище' }], rewards: { xp: 90, credits: 70 } },
        { text: 'Зачистите подземные залы Тайтона.', objectives: [{ type: 'dungeon', id: 'dgn-tython-ruins', count: 1, label: 'Пройти подземелье' }], rewards: { xp: 150, credits: 120, items: [{ id: 'crystal-shard', qty: 2 }], flag: 'story-act2' } }
      ]
    },
    {
      id: 'q-c2-elite', act: 2, name: 'Первая элита', giver: 'master-vehn',
      desc: 'Вен считает, что за осколками уже кто-то идёт. Нужно проверить.',
      requires: { flag: 'story-act2' },
      stages: [
        { text: 'Победите храмового стража в руинах Тайтона.', objectives: [{ type: 'kill', id: 'temple-guardian', count: 1, label: 'Победить храмового стража' }], rewards: { xp: 140, credits: 100 } },
        { text: 'Вернитесь к мастеру Вену.', objectives: [{ type: 'talk', id: 'master-vehn', count: 1, label: 'Вернуться к Вену' }], rewards: { xp: 120, credits: 90, startQuest: 'q-c3-market', flag: 'story-act3-open' } }
      ]
    },

    /* ===== АКТ III. Тёмный рынок ===== */
    {
      id: 'q-c3-market', act: 3, name: 'Тёмный рынок', giver: 'trader-mira',
      desc: 'Мира знает, кто скупает древние детали. Разговор — в верхнем городе.',
      requires: { level: 4 },
      stages: [
        { text: 'Прибыть на Нар-Шаддаа.', objectives: [{ type: 'travel', id: 'nar-shaddaa', count: 1, label: 'Прибыть на Нар-Шаддаа' }], rewards: { xp: 80, credits: 60 } },
        {
          text: 'Восс предлагает сделку: детали за лояльность. Отказ тоже имеет последствия.',
          objectives: [{ type: 'story-choice', id: 'c3-deal', count: 1, label: 'Решить: сделка с Воссом' }],
          rewards: { xp: 130, credits: 100 }
        },
        { text: 'Разберитесь с сюжетным противником Синдиката.', objectives: [{ type: 'kill', id: 'boss-warlord', count: 1, label: 'Победить Военачальника Кракса' }], rewards: { xp: 260, credits: 220, flag: 'story-act3', startQuest: 'q-c4-ice' } }
      ]
    },

    /* ===== АКТ IV. Ледяная правда ===== */
    {
      id: 'q-c4-ice', act: 4, name: 'Ледяная правда', giver: 'archivist-orn',
      desc: 'Орн нашла запись: причина «затухания» кристаллов — под Коррибаном.',
      requires: { level: 5, flag: 'story-act3' },
      stages: [
        { text: 'Доберитесь до Илума и кузницы.', objectives: [{ type: 'travel', id: 'ilum', count: 1, label: 'Прибыть на Илум' }], rewards: { xp: 100, credits: 80 } },
        { text: 'Пройдите ледяной храм Илума.', objectives: [{ type: 'dungeon', id: 'dgn-ilum-temple', count: 1, label: 'Пройти храм Илума' }], rewards: { xp: 200, credits: 160, items: [{ id: 'kyber-dust', qty: 2 }], flag: 'story-act4a' } },
        { text: 'Офицер Дрейв ждёт на Коррибане.', objectives: [{ type: 'travel', id: 'korriban', count: 1, label: 'Прибыть на Коррибан' }], rewards: { xp: 150, credits: 120, startQuest: 'q-c4-tomb', flag: 'story-act4' } }
      ]
    },
    {
      id: 'q-c4-tomb', act: 4, name: 'Гробница Эха', giver: 'officer-drave',
      desc: 'Причина «затухания» кристаллов — в глубине гробницы. Страж не спит тысячу лет.',
      requires: { flag: 'story-act4' },
      stages: [
        { text: 'Победите Стража Гробницы.', objectives: [{ type: 'kill', id: 'boss-guardian', count: 1, label: 'Победить Стража Гробницы' }], rewards: { xp: 400, credits: 350, rep: { faction: 'order', value: 15 } } },
        {
          text: 'В глубине гробницы вы нашли архив. Его нельзя унести целиком — только решение.',
          objectives: [{ type: 'story-choice', id: 'c4-archive', count: 1, label: 'Решить: что сделать с архивом' }],
          rewards: { xp: 300, credits: 250, flag: 'story-act4-done', startQuest: 'q-c5-signal' }
        }
      ]
    },

    /* ===== АКТ V. Цитадель Сигнала ===== */
    {
      id: 'q-c5-signal', act: 5, name: 'Цитадель Сигнала', giver: 'droid-echo',
      desc: 'Сигнал из начала пути привёл всех к Цитадели. Финал близок.',
      requires: { level: 7, flag: 'story-act4-done' },
      stages: [
        { text: 'Вернитесь на Цитадель.', objectives: [{ type: 'travel', id: 'citadel', count: 1, label: 'Прибыть на Цитадель' }], rewards: { xp: 150, credits: 120 } },
        { text: 'Соберите все чертежи древних клинков.', objectives: [{ type: 'collect-blueprints', count: 1, label: 'Собрать чертежи' }], rewards: { xp: 200, credits: 150 } },
        { text: 'Надзиратель Цитадели не отпустит вас к архиву сигнала.', objectives: [{ type: 'kill', id: 'boss-overseer', count: 1, label: 'Победить Надзирателя' }], rewards: { xp: 350, credits: 300 } },
        {
          text: 'Архив сигнала ждёт вашего решения. Оно определяет концовку.',
          objectives: [{ type: 'story-choice', id: 'c5-ending', count: 1, label: 'Сделать финальный выбор' }],
          rewards: { xp: 500, credits: 500, flag: 'campaign-complete', startQuest: 'q-c-ending' }
        }
      ]
    },
    {
      id: 'q-c-ending', act: 5, name: 'Последний выбор', giver: 'master-vehn', type: 'ending',
      desc: 'Концовка фиксируется вашим решением. Мир останется живым — свободная игра сохранится.',
      requires: { flag: 'campaign-complete' },
      stages: [
        {
          text: 'Финальный выбор. Концовка: Мастер Света, Технократ, Свободный мастер или Тёмный путь.',
          objectives: [{ type: 'story-choice', id: 'c5-final', count: 1, label: 'Выбрать концовку' }],
          rewards: { flag: 'story-end' }
        }
      ]
    }
  ];

  /* ---------- Выборы сюжета ----------
     options: id, text, side (изменение шкалы стороны), rep, flag, next. */
  const choices = {
    'c1-trace': {
      prompt: 'Эхо предлагает проследить за странной деталью из заказа.',
      options: [
        { id: 'light', text: 'Проследить и передать находку Ордену.', side: 10, rep: { faction: 'order', value: 10 }, flag: 'c1-order' },
        { id: 'tech', text: 'Разобрать деталь с Кексом — она ценна как технология.', side: 0, flag: 'c1-tech' },
        { id: 'dark', text: 'Продать деталь тому, кто заплатит больше.', side: -10, rep: { faction: 'syndicate', value: 10 }, flag: 'c1-sell' }
      ]
    },
    'c3-deal': {
      prompt: 'Восс предлагает сделку: древние детали за лояльность Синдиката.',
      options: [
        { id: 'accept', text: 'Принять сделку Восс.', side: -5, rep: { faction: 'syndicate', value: 15 }, flag: 'c3-deal-yes' },
        { id: 'refuse', text: 'Отказаться и действовать по совести.', side: 5, rep: { faction: 'order', value: 10 }, flag: 'c3-deal-no' },
        { id: 'double', text: 'Сыграть на двух сторонах сразу.', side: 0, rep: { faction: 'syndicate', value: 5 }, flag: 'c3-deal-double' }
      ]
    },
    'c4-archive': {
      prompt: 'Архив гробницы нельзя унести целиком. Что сделать с знанием?',
      options: [
        { id: 'seal', text: 'Запечатать архив. Не всё должно быть найдено.', side: 10, rep: { faction: 'order', value: 15 }, flag: 'c4-seal' },
        { id: 'study', text: 'Изучить и передать технику Ордену.', side: 5, flag: 'c4-study' },
        { id: 'take', text: 'Забрать архив себе. Знание — инструмент.', side: -10, rep: { faction: 'dominion', value: 10 }, flag: 'c4-take' }
      ]
    },
    'c5-ending': {
      prompt: 'Надзиратель пал. Архив сигнала открыт. Финальное решение за вами.',
      options: [
        { id: 'light', text: 'Вернуть знание Ордену.', side: 15, rep: { faction: 'order', value: 20 }, flag: 'c5-light' },
        { id: 'tech', text: 'Встроить технологии в свою мастерскую.', side: 0, flag: 'c5-tech' },
        { id: 'free', text: 'Оставить архив всем — публично.', side: 5, flag: 'c5-free' },
        { id: 'dark', text: 'Присвоить архив. Сила тому, кто её нашёл.', side: -15, rep: { faction: 'syndicate', value: 15 }, flag: 'c5-dark' }
      ]
    },
    'c5-final': {
      prompt: 'Последнее слово. Концовка фиксируется навсегда.',
      options: [
        { id: 'ending-light', text: 'Мастер Света', flag: 'ending-light' },
        { id: 'ending-tech', text: 'Технократ', flag: 'ending-tech' },
        { id: 'ending-free', text: 'Свободный мастер', flag: 'ending-free' },
        { id: 'ending-dark', text: 'Тёмный путь', flag: 'ending-dark' }
      ]
    }
  };

  /* ---------- Концовки (4) ---------- */
  const endings = {
    'ending-light': { name: 'Мастер Света', desc: 'Орден восстанавливает библиотеку древних клинков. Ваше имя записано в её хроники.', epilogue: 'Заказы Ордена щедрее; свободная игра без ограничений.' },
    'ending-tech': { name: 'Технократ', desc: 'Ваши чертежи собраны. Мастерская получает уникальные технологии древних мастеров.', epilogue: 'Открыты уникальные рецепты; свободная игра без ограничений.' },
    'ending-free': { name: 'Свободный мастер', desc: 'Архив стал достоянием всех. Ни одна фракция не может им завладеть.', epilogue: 'Все лавки галактики работают на вас; свободная игра без ограничений.' },
    'ending-dark': { name: 'Тёмный путь', desc: 'Архив ваш. Синдикат предлагает сделку, Доминион — порядок. Цена выше, чем казалось.', epilogue: 'Закрытые заказы тёмных клиентов; свободная игра без ограничений.' }
  };

  /* ---------- Спутники (4) ----------
     bonuses применяются в derived.combatStats и исследованиях. */
  const companions = [
    {
      id: 'comp-kex', npc: 'engineer-kex', name: 'Кекс', role: 'Инженер',
      portrait: 'assets/game/portraits/portrait-droid-1.webp',
      desc: 'Дроид-инженер. Чинит щиты, вскрывает замки, подбадривает болтовнёй.',
      unlock: { flag: 'story-act1' },
      bonuses: { shipRepair: 1, minigame: 0.15, shield: 0.03 },
      combat: { support: 'shield', power: 6, desc: 'Периодически восстанавливает щит игрока.' },
      skills: ['Ремонт корпусов', 'Вскрытие замков', 'Огневая поддержка']
    },
    {
      id: 'comp-sana', npc: 'explorer-sana', name: 'Сана', role: 'Разведчица',
      portrait: 'assets/game/portraits/portrait-miraluka-1.webp',
      desc: 'Быстрая и меткая. Находит тайники раньше, чем те понимают, что найдены.',
      unlock: { flag: 'story-act2' },
      bonuses: { explore: 0.1, poi: 1, loot: 0.15 },
      combat: { support: 'strike', power: 9, desc: 'Атакует противника метким выстрелом.' },
      skills: ['Сканирование', 'Выживание', 'Точный выстрел']
    },
    {
      id: 'comp-orn', npc: 'archivist-orn', name: 'Орн', role: 'Архивариус',
      portrait: 'assets/game/portraits/portrait-miraluka-2.webp',
      desc: 'Миралука, читающая кристаллы на ощупь. Сдерживает врагов Силой.',
      unlock: { flag: 'story-act4a' },
      bonuses: { xp: 0.1, codex: 1 },
      combat: { support: 'control', power: 7, desc: 'Оглушает противника импульсом Силы.' },
      skills: ['Знание кристаллов', 'Силовой барьер', 'Молния']
    },
    {
      id: 'comp-echo', npc: 'droid-echo', name: 'Эхо', role: 'Навигационный дроид',
      portrait: 'assets/game/portraits/portrait-droid-1.webp',
      desc: 'Помнит маршруты, которых нет на картах. Прикрывает и лечит.',
      unlock: { flag: 'story-act3' },
      bonuses: { travel: 0.1, event: 0.1, heal: 1 },
      combat: { support: 'heal', power: 8, desc: 'Регулярно восстанавливает здоровье игрока.' },
      skills: ['Прокладка маршрутов', 'Полевое лечение', 'Тактический расчёт']
    }
  ];

  /* ---------- Шкала стороны Силы ---------- */
  const side = {
    min: -100, max: 100, start: 0,
    labels: [
      { at: 40, name: 'Свет' }, { at: 10, name: 'Порядок' }, { at: -10, name: 'Нейтралитет' },
      { at: -40, name: 'Тень' }, { at: -100, name: 'Тьма' }
    ]
  };

  function sideLabel(value) {
    for (let i = 0; i < side.labels.length; i++) {
      if (value >= side.labels[i].at) return side.labels[i].name;
    }
    return 'Нейтралитет';
  }

  function campaignQuest(id) {
    return campaign.filter(function (q) { return q.id === id; })[0] || null;
  }

  function companion(id) {
    return companions.filter(function (c) { return c.id === id; })[0] || null;
  }

  SW.data.story = {
    campaign: campaign,
    campaignQuest: campaignQuest,
    choices: choices,
    endings: endings,
    companions: companions,
    companion: companion,
    side: side,
    sideLabel: sideLabel
  };
})();