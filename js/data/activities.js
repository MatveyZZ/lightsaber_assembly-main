'use strict';
/* Этап 7: данные дополнительных активностей — мини-игры, испытания,
   режим выживания и журнал советов. Награды — существующие предметы
   и кредиты; новые валюты не вводятся. */
(function () {
  const SW = window.SW;
  SW.data = SW.data || {};

  /* ---------- Мини-игры ----------
     daily — лимит начислений наград в игровой день (защита от гринда).
     reward от масштабируется уровнем сложности. */
  const minigames = [
    {
      id: 'mg-hack', name: 'Взлом устройств', icon: 'gear',
      desc: 'Запомните и повторите последовательность сигналов. Каждая ошибка — сбой.',
      difficulty: 'Простая логика, растущая длина последовательности.',
      reward: { credits: [25, 60], xp: [15, 40], items: [['circuit', 1]] },
      bonusCompanion: 'comp-kex'
    },
    {
      id: 'mg-repair', name: 'Ремонт оборудования', icon: 'hammer',
      desc: 'Ловите движок в зоне: три точных удара — ремонт завершён.',
      difficulty: 'Тайминг. Сложность растёт со скоростью движка.',
      reward: { credits: [20, 50], xp: [12, 30], items: [['power-cell', 1]] },
      bonusCompanion: 'comp-kex'
    },
    {
      id: 'mg-assemble', name: 'Сборка компонентов', icon: 'bag',
      desc: 'Соберите узел из правильных деталей: три шага сборки без ошибок.',
      difficulty: 'Внимание и знание деталей мастерской.',
      reward: { credits: [30, 70], xp: [18, 45], items: [['durasteel', 1]] },
      bonusCompanion: 'comp-echo'
    },
    {
      id: 'mg-reaction', name: 'Испытание на реакцию', icon: 'bolt',
      desc: 'Восемь целей, восемь выстрелов. Считается среднее время реакции.',
      difficulty: 'Скорость. Награды за быстрые серии.',
      reward: { credits: [25, 65], xp: [15, 45], items: [['coolant', 1]] },
      bonusCompanion: 'comp-sana'
    }
  ];

  /* ---------- Испытания ----------
     Проверки читают состояние сохранения; награда выдаётся один раз. */
  const challenges = [
    {
      id: 'ch-combat-1', cat: 'combat', name: 'Школа клинка',
      desc: 'Оденьте 10 побед в боях.',
      check: function (d) { return (d.combat.record.wins || 0) >= 10; },
      progress: function (d) { return [d.combat.record.wins || 0, 10]; },
      reward: { credits: 150, xp: 100, items: [['medkit', 2]] }
    },
    {
      id: 'ch-combat-2', cat: 'combat', name: 'Охотник на элиту',
      desc: 'Победите 5 разных противников (коллекция трофеев).',
      check: function (d) { return Object.keys(d.collections.enemies || {}).length >= 5; },
      progress: function (d) { return [Object.keys(d.collections.enemies || {}).length, 5]; },
      reward: { credits: 250, xp: 180, items: [['power-cell', 2]] }
    },
    {
      id: 'ch-combat-3', cat: 'combat', name: 'Убийца боссов',
      desc: 'Победите 2 боссов.',
      check: function (d) { return (d.combat.record.bossesDefeated || []).length >= 2; },
      progress: function (d) { return [(d.combat.record.bossesDefeated || []).length, 2]; },
      reward: { credits: 400, xp: 300, items: [['mod-prism', 1]] }
    },
    {
      id: 'ch-explore-1', cat: 'explore', name: 'Картограф',
      desc: 'Посетите 10 разных локаций.',
      check: function (d) { return Object.keys(d.exploration.locations || {}).length >= 10; },
      progress: function (d) { return [Object.keys(d.exploration.locations || {}).length, 10]; },
      reward: { credits: 200, xp: 150, items: [['nav-chip', 1]] }
    },
    {
      id: 'ch-explore-2', cat: 'explore', name: 'Искатель тайников',
      desc: 'Найдите 5 тайников локаций.',
      check: function (d) {
        const locs = d.exploration.locations || {};
        let n = 0;
        Object.keys(locs).forEach(function (k) { if (locs[k].secretFound) n++; });
        return n >= 5;
      },
      progress: function (d) {
        const locs = d.exploration.locations || {};
        let n = 0;
        Object.keys(locs).forEach(function (k) { if (locs[k].secretFound) n++; });
        return [n, 5];
      },
      reward: { credits: 250, xp: 200, items: [['ancient-relic', 1]] }
    },
    {
      id: 'ch-craft-1', cat: 'craft', name: 'Подмастерье',
      desc: 'Соберите 5 клинков.',
      check: function (d) { return SW.workshop.save.list().length >= 5; },
      progress: function (d) { void d; return [SW.workshop.save.list().length, 5]; },
      reward: { credits: 200, xp: 150, items: [['focus-lens', 1]] }
    },
    {
      id: 'ch-craft-2', cat: 'craft', name: 'Мастер верстака',
      desc: 'Создайте 5 предметов на верстаке.',
      check: function (d) { return (d.crafting.crafted || 0) >= 5; },
      progress: function (d) { return [d.crafting.crafted || 0, 5]; },
      reward: { credits: 300, xp: 220, items: [['mod-focus', 1]] }
    },
    {
      id: 'ch-tech-1', cat: 'tech', name: 'Механик',
      desc: 'Купите 3 улучшения корабля (любого).',
      check: function (d) {
        const up = d.ship.upgrades;
        return (up.engine + up.shields + up.nav + up.cargo + up.weapon) >= 3;
      },
      progress: function (d) {
        const up = d.ship.upgrades;
        return [up.engine + up.shields + up.nav + up.cargo + up.weapon, 3];
      },
      reward: { credits: 250, xp: 180, items: [['coolant', 2]] }
    },
    {
      id: 'ch-tech-2', cat: 'tech', name: 'Инженер галактики',
      desc: 'Поднимите любую систему корабля до 3 уровня.',
      check: function (d) {
        const up = d.ship.upgrades;
        return Math.max(up.engine, up.shields, up.nav, up.cargo, up.weapon) >= 3;
      },
      progress: function (d) {
        const up = d.ship.upgrades;
        return [Math.max(up.engine, up.shields, up.nav, up.cargo, up.weapon), 3];
      },
      reward: { credits: 500, xp: 350, items: [['nav-chip', 2]] }
    },
    {
      id: 'ch-dungeon-1', cat: 'explore', name: 'Подземный исследователь',
      desc: 'Пройдите 3 подземелья.',
      check: function (d) {
        let n = 0;
        Object.keys(d.dungeons || {}).forEach(function (k) { if (d.dungeons[k].completed) n++; });
        return n >= 3;
      },
      progress: function (d) {
        let n = 0;
        Object.keys(d.dungeons || {}).forEach(function (k) { if (d.dungeons[k].completed) n++; });
        return [n, 3];
      },
      reward: { credits: 350, xp: 260, items: [['kyber-dust', 2]] }
    }
  ];

  /* ---------- Режим выживания ----------
     Волны бесконечны; враги масштабируются номером волны.
     Баланс основной кампании не меняется. */
  const survival = {
    energyPerWave: 25,          /* восстановление энергии между волнами */
    hpRegenPerWave: 0.12,       /* доля HP, восстановленная между волнами */
    enemyPool: ['scav-beast', 'training-droid', 'raider', 'swift-stalker', 'ice-stalker', 'bounty-hunter', 'war-droid', 'siege-droid', 'sniper-droid', 'force-adept'],
    /* Боссы появляются как бонусные волны каждые N волн. */
    bossEvery: 5,
    bossPool: ['boss-inquisitor', 'boss-warlord', 'boss-guardian', 'boss-overseer'],
    waveScale: function (wave) {
      /* Умеренное масштабирование: +7% HP/урона за волну, без раздувания. */
      return 1 + Math.min(wave - 1, 30) * 0.07;
    },
    waveReward: function (wave) {
      return { credits: 20 + wave * 12, xp: 12 + wave * 8 };
    },
    milestoneItem: function (wave) {
      if (wave % 5 !== 0) return null;
      if (wave >= 20) return { id: 'ancient-relic', qty: 1 };
      if (wave >= 10) return { id: 'kyber-dust', qty: 1 };
      return { id: 'power-cell', qty: 1 };
    }
  };

  /* ---------- Журнал советов ----------
     id, title, text, screen (куда относится), unlock (когда показывать). */
  const tips = [
    { id: 'tip-controls', title: 'Управление клинком', screen: 'battle', text: 'Ведите курсор или палец — клинок следует за рукой с инерцией. Резкий замах бьёт сильнее. Shift или K — блок, 1–4 — способности, Q/W/E — стойки, Esc — пауза.' },
    { id: 'tip-stances', title: 'Боевые стойки', screen: 'battle', text: 'Q — Атака (+25% урона, хуже защита), W — Защита (меньше урона, лучше блок), E — Поток (быстрее регенерация энергии, средний урон). Переключайтесь под ситуацию.' },
    { id: 'tip-boss', title: 'Боссы и фазы', screen: 'battle', text: 'У боссов есть фазы: при снижении HP они ускоряются и бьют сильнее. Телеграфы фаз видны в журнале боя — готовьте блок.' },
    { id: 'tip-craft', title: 'Мастерская', screen: 'workshop', text: 'Качество сборки влияет на урон и скорость клинка. Детали, кристалл и моды дают разные характеристики — комбинируйте под стиль боя.' },
    { id: 'tip-orders', title: 'Заказы', screen: 'orders', text: 'Заказы приносят кредиты и опыт. Редкие компоненты для них падают в подземельях и у боссов.' },
    { id: 'tip-explore', title: 'Исследование', screen: 'planet', text: 'На планетах есть точки интереса: ящики, терминалы, сигналы. Погода и время суток влияют на находки. Расход энергии — часть исследования.' },
    { id: 'tip-dungeon', title: 'Подземелья', screen: 'planet', text: 'Подземелья дают финальную награду один раз. Комнаты зачищаются по мере продвижения; бой в комнате — обязательный шаг.' },
    { id: 'tip-ship', title: 'Корабль', screen: 'ship', text: 'Улучшения корабля действуют постоянно: двигатель — скидки на перелёты, щиты и орудия — в бою, навигация — события в пути, отсек — добычу.' },
    { id: 'tip-travel', title: 'Путешествия', screen: 'galaxy', text: 'В пути возможны события: аномалии, сигналы бедствия, обломки. Навигация и спутник повышают шанс полезных встреч.' },
    { id: 'tip-companion', title: 'Спутники', screen: 'crew', text: 'Один активный спутник помогает в бою и исследовании. Кекс чинит щиты, Сана стреляет, Орн оглушает, Эхо лечит.' },
    { id: 'tip-story', title: 'Сюжет', screen: 'quests', text: 'Кампания идёт пятью актами. Выборы меняют сторону Силы, репутацию и концовку. После кампании мир остаётся живым.' },
    { id: 'tip-economy', title: 'Экономика', screen: 'home', text: 'Кредиты приходят из заказов, находок и наград. Тратить стоит на улучшения корабля и мастерской — они усиливают всё остальное.' },
    { id: 'tip-save', title: 'Сохранения', screen: 'settings', text: 'Прогресс сохраняется автоматически. Экспорт/импорт в настройках переносит сохранение между устройствами.' },
    { id: 'tip-minigames', title: 'Мини-игры', screen: 'activities', text: 'Взлом, ремонт, сборка и реакция — необязательная активность с реальными наградами. Лимит наград в день защищает от гринда.' },
    { id: 'tip-survival', title: 'Выживание', screen: 'activities', text: 'Волны врагов растут по сложности. Между волнами восстанавливается часть HP и энергии. Рекорд сохраняется.' }
  ];

  SW.data.activities = {
    minigames: minigames,
    minigame: function (id) { return minigames.filter(function (m) { return m.id === id; })[0] || null; },
    challenges: challenges,
    challenge: function (id) { return challenges.filter(function (c) { return c.id === id; })[0] || null; },
    survival: survival,
    tips: tips,
    tip: function (id) { return tips.filter(function (t) { return t.id === id; })[0] || null; }
  };
})();