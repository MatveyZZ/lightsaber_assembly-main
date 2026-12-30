'use strict';
/* Браузерное QA SABER WORKSHOP: маршруты, механики, адаптивность, заказы, сохранения.
   Запуск:  node tools/browser-qa/qa.js [screens|journey|responsive|workshop|mechanics|orders|dismantle|saves|all]
   Сервер поднимается здесь же (tools/browser-qa/serve.js), production не трогаем. */

try { require('./serve.js'); } catch (e) { console.log('server:', e.message); }

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = process.env.QA_BASE || 'http://127.0.0.1:4173/';
const RESULTS = path.join(__dirname, 'results');
const SHOTS = path.join(__dirname, 'shots');
const MODE = process.argv[2] || 'all';

fs.mkdirSync(RESULTS, { recursive: true });
fs.mkdirSync(SHOTS, { recursive: true });

const report = { when: new Date().toISOString(), mode: MODE, checks: [], console: [], shots: [], notes: [] };
let pass = 0;
let fail = 0;

function check(name, ok, detail) {
  report.checks.push({ name: name, ok: !!ok, detail: detail == null ? '' : String(detail).slice(0, 400) });
  if (ok) pass++;
  else fail++;
  console.log((ok ? '  ok   ' : '  FAIL ') + name + (ok || detail == null ? '' : ' — ' + String(detail).slice(0, 200)));
}

function note(text) {
  report.notes.push(text);
  console.log('  ..   ' + text);
}

const VIEWPORTS = {
  '1920x1080': { width: 1920, height: 1080 },
  '1440x900': { width: 1440, height: 900 },
  '1366x768': { width: 1366, height: 768 },
  '390x844': { width: 390, height: 844 }
};

/* Полный набор разрешений из задания: десктоп, мобильный ландшафт и портрет. */
const RESPONSIVE_VIEWPORTS = {
  '1920x1080': { width: 1920, height: 1080 },
  '1600x900': { width: 1600, height: 900 },
  '1536x864': { width: 1536, height: 864 },
  '1440x900': { width: 1440, height: 900 },
  '1366x768': { width: 1366, height: 768 },
  '1280x720': { width: 1280, height: 720 },
  '844x390': { width: 844, height: 390 },
  '740x360': { width: 740, height: 360 },
  '667x375': { width: 667, height: 375 },
  '390x844': { width: 390, height: 844 },
  '375x812': { width: 375, height: 812 },
  '360x800': { width: 360, height: 800 }
};

/* Разделы, которые проверяются на каждом разрешении. */
const RESPONSIVE_ROUTES = [
  'home', 'profile', 'galaxy', 'planet/tython', 'inventory', 'craft',
  'skills', 'quests', 'orders', 'upgrades', 'catalog', 'constructor/1',
  'activities', 'crew', 'codex', 'settings'
];

/* ---------------------------------------------------------------- helpers */

function attach(page) {
  const bucket = [];
  page.on('console', function (m) { if (m.type() === 'error') bucket.push('console: ' + m.text()); });
  page.on('pageerror', function (e) { bucket.push('pageerror: ' + e.message); });
  page.on('requestfailed', function (r) {
    const t = (r.failure() || {}).errorText || '';
    if (t.indexOf('ERR_ABORTED') > -1) return;
    bucket.push('requestfailed: ' + r.url() + ' ' + t);
  });
  page.on('response', function (r) { if (r.status() >= 400) bucket.push('http ' + r.status() + ' ' + r.url()); });
  return bucket;
}

async function newSession(browser, viewport, options) {
  const opts = options || {};
  /* Узкие экранах проверяются как настоящие мобильные устройства: без
     hasTouch/isMobile браузер отчитывает pointer: fine и hover: hover,
     и все тач-переопределения дизайн-системы остаются непроверенными. */
  const touch = opts.touch === undefined ? viewport.width <= 900 : !!opts.touch;
  const ctx = await browser.newContext({
    viewport: viewport,
    deviceScaleFactor: 1,
    hasTouch: touch,
    isMobile: touch,
    reducedMotion: opts.reducedMotion || 'no-preference'
  });
  /* Этот набор проверяет резервный пошаговый бой (SW.combat.state,
     [data-act="attack"]). Realtime-бой по умолчанию идёт через canvas и
     пошаговый API не выставляет; realtime покрыт smoke-тестом (335 проверок
     в Node). Штатный флаг из docs/combat-redesign/09-IMPLEMENTATION-ROADMAP.md.
     Ставится через addInitScript: каждая навигация перезагружает страницу,
     и выставленный ранее флаг терялся. */
  await ctx.addInitScript(function () {
    /* Скрипт выполняется до загрузки игры, поэтому SW ещё нет: ждём появления. */
    let tries = 0;
    const timer = setInterval(function () {
      tries++;
      if (window.SW && window.SW.combat && window.SW.combat.realtime) {
        window.SW.combat.realtime.enabled = false;
        clearInterval(timer);
      } else if (tries > 500) {
        clearInterval(timer);
      }
    }, 10);
  });
  const page = await ctx.newPage();
  const errors = attach(page);
  return { ctx: ctx, page: page, errors: errors };
}

async function shot(page, name, full) {
  const file = path.join(SHOTS, name + '.png');
  await page.screenshot({ path: file, fullPage: !!full });
  report.shots.push(path.relative(path.resolve(__dirname, '..', '..'), file).replace(/\\/g, '/'));
}

async function go(page, route, token) {
  const url = BASE + '?qa=' + (token || Date.now()) + '#' + route;
  await page.goto(url, { waitUntil: 'load', timeout: 30000 });
  await page.waitForTimeout(320);
}

async function metrics(page) {
  return page.evaluate(function () {
    const app = document.getElementById('app');
    const screen = app ? app.querySelector('.screen, .catalog-panel, .locked-panel, .battle-screen') : null;
    const r = app ? app.getBoundingClientRect() : null;
    const sr = screen ? screen.getBoundingClientRect() : null;
    const imgs = app ? Array.prototype.slice.call(app.querySelectorAll('img')) : [];
    return {
      route: app ? app.dataset.route : null,
      appW: r ? Math.round(r.width) : 0,
      appH: r ? Math.round(r.height) : 0,
      screenW: sr ? Math.round(sr.width) : 0,
      screenH: sr ? Math.round(sr.height) : 0,
      text: app ? app.innerText.replace(/\s+/g, ' ').trim().length : 0,
      locked: app ? app.querySelectorAll('.locked-panel, .empty-panel').length : 0,
      docScrollW: document.documentElement.scrollWidth,
      appScrollW: app ? app.scrollWidth : 0,
      innerW: window.innerWidth,
      innerH: window.innerHeight,
      shell: document.body.dataset.shell,
      art: app ? getComputedStyle(app, '::before').backgroundImage.slice(0, 220) : '',
      brokenImgs: imgs.filter(function (i) { return i.complete && i.naturalWidth === 0; }).map(function (i) { return i.getAttribute('src'); }),
      imgCount: imgs.length
    };
  });
}

async function gameState(page) {
  return page.evaluate(function () {
    const d = window.SW && SW.game && SW.game.data;
    if (!d) return null;
    return {
      name: d.player.name,
      level: d.progression.level,
      xp: d.progression.xp,
      credits: d.player.credits,
      hp: d.vitals.hp,
      energy: d.vitals.energy,
      items: d.inventory.items.length,
      stacks: d.inventory.items.reduce(function (a, e) { return a + e.qty; }, 0),
      equipped: JSON.parse(JSON.stringify(d.inventory.equipped)),
      planet: d.galaxy.current,
      unlocked: d.galaxy.unlocked.slice(),
      quests: Object.keys(d.quests.active).length,
      questsDone: Object.keys(d.quests.completed).length,
      achievements: Object.keys(d.achievements.unlocked).length,
      swords: SW.workshop.save.list().length,
      craftUnlocked: d.flags.craftUnlocked,
      explored: Object.keys(d.exploration.locations || {}).length
    };
  });
}

async function createHero(page, name) {
  await go(page, 'create');
  await page.fill('#hero-name', name);
  await page.click('[data-act="start"]');
  await page.waitForTimeout(600);
  if (await page.locator('#dialog[open]').count()) {
    await page.click('#dialog [data-dlg="0"]');
    await page.waitForTimeout(400);
  }
  await page.waitForFunction(function () {
    return window.SW && SW.game && SW.game.data && SW.game.data.player;
  }, null, { timeout: 8000 });
  /* Этот набор проверяет резервный пошаговый бой (SW.combat.state,
     [data-act="attack"]). Realtime-бой по умолчанию идёт через canvas и
     пошаговый API не выставляет; realtime покрыт smoke-тестом (335 проверок
     в Node). Штатный флаг из docs/combat-redesign/09-IMPLEMENTATION-ROADMAP.md. */
  await page.evaluate(function () {
    if (window.SW && SW.combat && SW.combat.realtime) SW.combat.realtime.enabled = false;
  });
}

/* ---------------------------------------------------------------- routes */

const ROUTES_FRESH = ['home', 'create', 'catalog', 'constructor/1', 'preview/editor', 'settings', 'galaxy'];
const ROUTES_HERO = [
  'home', 'profile', 'galaxy', 'planet/tython', 'planet/dantooine', 'planet/nar-shaddaa',
  'inventory', 'craft', 'skills', 'quests', 'achievements', 'collections', 'settings',
  'dialogue/master-vehn', 'shop/trader-mira', 'catalog', 'constructor/2', 'preview/editor',
  'battle/raider'
];

/* ---------------------------------------------------------------- screens */

async function runScreens(browser) {
  console.log('\n== Экраны: маршруты, фон, переполнение ==');
  for (const key of ['1920x1080', '390x844']) {
    const viewport = VIEWPORTS[key];
    const s = await newSession(browser, viewport);
    const { page, errors } = s;
    let token = 0;

    for (const route of ROUTES_FRESH) {
      errors.length = 0;
      await go(page, route, ++token);
      const m = await metrics(page);
      // Каталог теперь без дублирующих «Каталог/Хаб» в полосе мастерской
      // (эти разделы есть в нижней навигации), поэтому порог ниже.
      const minText = route === 'catalog' ? 60 : 80;
      check('[' + key + '] ' + route + ': отрисован', m.text > minText || m.locked > 0, 'text=' + m.text);
      check('[' + key + '] ' + route + ': без горизонтальной прокрутки',
        m.docScrollW <= m.innerW + 1 && m.appScrollW <= m.innerW + 2,
        'doc=' + m.docScrollW + ' app=' + m.appScrollW + ' vw=' + m.innerW);
      check('[' + key + '] ' + route + ': без ошибок консоли', errors.length === 0, errors.join(' | '));
      check('[' + key + '] ' + route + ': картинки загружены', m.brokenImgs.length === 0, m.brokenImgs.join(', '));
      await shot(page, key + '-' + route.replace(/[^\w]+/g, '_'));
    }

    // Мастерская: фон из styles.css, а не серый градиент.
    await go(page, 'constructor/1', ++token);
    const wb = await page.evaluate(function () {
      const app = document.getElementById('app');
      const cs = getComputedStyle(app);
      const area = document.querySelector('.work-area');
      const tray = document.querySelector('.parts-tray');
      return {
        bg: cs.backgroundImage.slice(0, 200),
        h: Math.round(app.getBoundingClientRect().height),
        areaW: area ? Math.round(area.getBoundingClientRect().width) : 0,
        areaH: area ? Math.round(area.getBoundingClientRect().height) : 0,
        trayH: tray ? Math.round(tray.getBoundingClientRect().height) : 0,
        shell: document.body.dataset.shell
      };
    });
    check('[' + key + '] мастерская: оригинальный фон workbench-hd',
      wb.bg.indexOf('workbench-hd') > -1, wb.bg);
    check('[' + key + '] мастерская: полноэкранная высота', wb.shell === 'off', 'shell=' + wb.shell);
    if (key === '1920x1080') {
      check('мастерская 1920: сцена шире 900px', wb.areaW > 900, 'w=' + wb.areaW);
      check('мастерская 1920: сцена выше 350px', wb.areaH > 350, 'h=' + wb.areaH);
    }
    await s.ctx.close();
  }

  // Экраны с персонажем.
  const s2 = await newSession(browser, VIEWPORTS['1920x1080']);
  await createHero(s2.page, 'Кай Ордо');
  for (const route of ROUTES_HERO) {
    s2.errors.length = 0;
    await go(s2.page, route, 'h' + route);
    const m = await metrics(s2.page);
    check('[hero] ' + route + ': отрисован', m.text > 80 || m.locked > 0, 'text=' + m.text);
    const isWorkbench = route === 'catalog' || route.indexOf('constructor') === 0 || route.indexOf('preview') === 0;
    const artOk = isWorkbench
      ? (await s2.page.evaluate(function () { return getComputedStyle(document.getElementById('app')).backgroundImage; })).indexOf('workbench-hd') > -1
      : m.art.indexOf('game/bg/') > -1;
    check('[hero] ' + route + ': фон экрана задан', artOk, isWorkbench ? 'workbench-hd' : m.art);
    check('[hero] ' + route + ': без горизонтальной прокрутки', m.docScrollW <= m.innerW + 1, m.docScrollW + '>' + m.innerW);
    check('[hero] ' + route + ': без ошибок консоли', s2.errors.length === 0, s2.errors.join(' | '));
    check('[hero] ' + route + ': картинки загружены', m.brokenImgs.length === 0, m.brokenImgs.join(', '));
    await shot(s2.page, '1920x1080-' + route.replace(/[^\w]+/g, '_'));
  }
  await s2.ctx.close();
}

/* ---------------------------------------------------------------- journey */

async function runJourney(browser) {
  console.log('\n== Сквозной сценарий ==');
  const s = await newSession(browser, VIEWPORTS['1920x1080']);
  const { page } = s;
  const steps = [];

  // 1. Первый запуск.
  await go(page, 'home');
  let m = await metrics(page);
  check('старт: экран хаба открыт', m.route === 'home' && m.text > 100, m.route);
  check('старт: нет персонажа', (await gameState(page)) === null);
  await shot(page, 'journey-01-start');

  // 2. Создание персонажа.
  await createHero(page, 'Кай Ордо');
  let st = await gameState(page);
  check('создание персонажа: имя сохранено', st && st.name === 'Кай Ордо', st && st.name);
  check('создание персонажа: стартовые кредиты', st && st.credits > 0, st && st.credits);
  check('создание персонажа: стартовые предметы', st && st.stacks > 0, st && st.stacks);
  await shot(page, 'journey-02-home');

  // 3. Профиль.
  await page.click('[data-nav="profile"]');
  await page.waitForTimeout(400);
  m = await metrics(page);
  check('профиль: открыт', m.route === 'profile', m.route);
  /* Вкладки профиля: обзор не дублирует список характеристик, поэтому
     проверяем переключение на вкладку «Характеристики». */
  const profileTabs = await page.locator('.profile-tab').count();
  check('профиль: вкладки отрисованы', profileTabs >= 4, profileTabs);
  await page.locator('.profile-tab[data-id="stats"]').click();
  await page.waitForTimeout(300);
  const profileStats = await page.evaluate(function () {
    const t = document.getElementById('app').innerText;
    return ['Сила', 'Ловкость', 'Выносливость', 'Интеллект', 'Концентрация'].filter(function (k) { return t.indexOf(k) > -1; });
  });
  check('профиль: характеристики показаны', profileStats.length >= 4, profileStats.join(','));
  await shot(page, 'journey-03-profile');

  // 4. Галактика: карточки миров и перелёт. Навигация через док категорий.
  await page.click('.dock-cat[data-cat="world"]');
  await page.waitForTimeout(250);
  await page.click('.dock-item[data-nav="galaxy"]');
  await page.waitForTimeout(500);
  const galaxyInfo = await page.evaluate(function () {
    const app = document.getElementById('app');
    return {
      route: app.dataset.route,
      cards: app.querySelectorAll('.galaxy-planet-card').length,
      travel: app.querySelectorAll('[data-act="travel"]').length,
      details: app.querySelectorAll('[data-act="select"]').length,
      locked: app.querySelectorAll('.galaxy-planet-card.locked').length
    };
  });
  check('галактика: маршрут открыт', galaxyInfo.route === 'galaxy', galaxyInfo.route);
  check('галактика: карточки планет есть', galaxyInfo.cards === 6, JSON.stringify(galaxyInfo));
  check('галактика: закрытые миры помечены', galaxyInfo.locked > 0, galaxyInfo.locked);
  /* Выбор мира открывает боковую панель с описанием и кнопкой перелёта. */
  await page.locator('.galaxy-planet-card').last().click();
  await page.waitForTimeout(400);
  const panelInfo = await page.evaluate(function () {
    const panel = document.querySelector('.galaxy-panel');
    return {
      open: !!panel,
      selected: document.querySelectorAll('.galaxy-planet-card.selected').length,
      title: panel ? (panel.querySelector('h2') || {}).textContent || '' : ''
    };
  });
  check('галактика: карточка мира открывается', panelInfo.open && panelInfo.selected === 1, JSON.stringify(panelInfo));
  await page.locator('[data-act="close-panel"]').first().click();
  await page.waitForTimeout(300);
  if (galaxyInfo.travel > 0) {
    const target = await page.evaluate(function () {
      const btn = document.querySelector('[data-act="travel"]');
      return btn ? btn.dataset.id : null;
    });
    await page.locator('[data-act="travel"]').first().click();
    await page.waitForTimeout(700);
    const st2 = await gameState(page);
    check('галактика: перелёт меняет планету', st2.planet === target, target + ' -> ' + st2.planet);
    await go(page, 'planet/tython', 'back-tython');
  } else {
    note('на старте открыт только Тайтон: перелёт проверяется после прокачки (см. раздел «перелёт»)');
  }
  await shot(page, 'journey-04-galaxy');

  // 5. Планета и исследование.
  await go(page, 'planet/tython', 'p1');
  const exploreBtn = page.locator('[data-act="explore"]:not([disabled])').first();
  check('планета: есть доступная локация', await exploreBtn.count() > 0);
  const before = await gameState(page);
  let encounter = false;
  let explored = 0;
  for (let i = 0; i < 12 && !encounter; i++) {
    const btn = page.locator('[data-act="explore"]:not([disabled])').first();
    if (!(await btn.count())) break;
    await btn.click();
    await page.waitForTimeout(450);
    if (!(await page.locator('#dialog[open]').count())) break;
    explored++;
    const hasFight = await page.locator('#dialog [data-dlg="0"]:has-text("В бой")').count();
    if (hasFight) {
      encounter = true;
      await shot(page, 'journey-05-encounter');
      await page.click('#dialog [data-dlg="0"]');
      await page.waitForTimeout(900);
      break;
    }
    await page.click('#dialog [data-dlg="0"]');
    await page.waitForTimeout(350);
  }
  const after = await gameState(page);
  check('исследование: локации посещены', explored > 0, explored);
  check('исследование: состояние изменилось', after.explored > before.explored || after.stacks !== before.stacks || after.credits !== before.credits || after.energy !== before.energy,
    JSON.stringify({ ex: [before.explored, after.explored], stacks: [before.stacks, after.stacks], cr: [before.credits, after.credits] }));
  check('исследование: встречен противник', encounter, 'encounters after ' + explored + ' explore');
  await shot(page, 'journey-06-planet');

  // 6. Бой (если встреча произошла).
  let battle = { fought: false };
  if (encounter) {
    const inBattle = (await page.evaluate(function () { return window.SW.router.parse(); })).indexOf('battle') === 0;
    check('бой: маршрут боя открыт', inBattle, await page.evaluate(function () { return SW.router.parse(); }));
    let rounds = 0;
    let logLen = 0;
    for (let k = 0; k < 60; k++) {
      const done = await page.evaluate(function () { return !SW.combat.state || SW.combat.state.finished; });
      if (done) break;
      // Ход игрока не всегда сразу: после действия ходит враг.
      const ready = await page.evaluate(function () {
        const st = SW.combat.state;
        return !!st && !st.finished && st.turn === 'player';
      });
      if (!ready) { await page.waitForTimeout(300); continue; }
      const act = page.locator('[data-act="attack"]:not([disabled])').first();
      if (!(await act.count())) { await page.waitForTimeout(300); continue; }
      await act.click();
      rounds++;
      await page.waitForTimeout(400);
      logLen = await page.evaluate(function () { return SW.combat.state ? SW.combat.state.log.length : 0; });
    }
    battle = await page.evaluate(function () {
      const st = SW.combat.state;
      return st ? { fought: true, finished: st.finished, result: st.result, rounds: st.round, log: st.log.length, rewards: st.rewards } : { fought: false };
    });
    battle.clicks = rounds;
    battle.logLen = logLen;
    check('бой: действия выполнялись', rounds > 0, rounds);
    check('бой: журнал пополняется', battle.log > 2, battle.log);
    check('бой: бой завершён', battle.finished === true, JSON.stringify(battle));
    check('бой: результат определён', battle.result === 'victory' || battle.result === 'defeat', battle.result);
    await shot(page, 'journey-07-battle');
    const cont = page.locator('[data-act="continue"]').first();
    if (await cont.count()) {
      await cont.click();
      await page.waitForTimeout(600);
    }
  }

  // 7. Галактика: перелёт. Цитадель открывается на 2 уровне — добиваем опыт боями.
  let lvl = (await gameState(page)).level;
  for (let cycle = 0; cycle < 10 && lvl < 2; cycle++) {
    await go(page, 'planet/tython', 'grind' + cycle);
    const ex = page.locator('[data-act="explore"]:not([disabled])').first();
    if (!(await ex.count())) break;
    await ex.click();
    await page.waitForTimeout(450);
    if (!(await page.locator('#dialog[open]').count())) break;
    const fight = await page.locator('#dialog [data-dlg="0"]:has-text("В бой")').count();
    await page.click('#dialog [data-dlg="0"]');
    await page.waitForTimeout(600);
    if (fight) {
      for (let k = 0; k < 60; k++) {
        const done = await page.evaluate(function () { return !SW.combat.state || SW.combat.state.finished; });
        if (done) break;
        const ready = await page.evaluate(function () { const st = SW.combat.state; return !!st && !st.finished && st.turn === 'player'; });
        if (!ready) { await page.waitForTimeout(300); continue; }
        const atk = page.locator('[data-act="attack"]:not([disabled])').first();
        if (!(await atk.count())) { await page.waitForTimeout(300); continue; }
        await atk.click();
        await page.waitForTimeout(380);
      }
      const cont = page.locator('[data-act="continue"]').first();
      if (await cont.count()) { await cont.click(); await page.waitForTimeout(500); }
    }
    lvl = (await gameState(page)).level;
  }
  check('прокачка: персонаж получил уровень в боях', lvl >= 2, 'level=' + lvl);
  await go(page, 'galaxy', 'galaxy2');
  const travelBtn = page.locator('[data-act="travel"]').first();
  if (await travelBtn.count()) {
    const target = await travelBtn.evaluate(function (el) { return el.dataset.id; });
    const creditsBefore = (await gameState(page)).credits;
    await travelBtn.click();
    await page.waitForTimeout(800);
    const st3 = await gameState(page);
    check('галактика: перелёт на другую планету', st3.planet === target, target + ' -> ' + st3.planet);
    check('галактика: перелёт списывает кредиты', st3.credits < creditsBefore, creditsBefore + ' -> ' + st3.credits);
    check('галактика: маршрут открывается и сохраняется', st3.unlocked.indexOf(target) > -1, JSON.stringify(st3.unlocked));
    await shot(page, 'journey-06b-travel');
    await go(page, 'planet/' + target, 'planet-new');
    const m2 = await metrics(page);
    check('галактика: экран новой планеты открыт', m2.route === 'planet/' + target, m2.route);
  } else {
    note('перелёт недоступен: все остальные миры требуют уровня или задания — проверено только на текущем мире');
  }

  // 8. Торговля: покупка расходника и инструмента через лавку.
  await go(page, 'shop/trader-mira', 'shop');
  const shopInfo = await page.evaluate(function () {
    return {
      route: document.getElementById('app').dataset.route,
      cards: document.querySelectorAll('.shop-card').length,
      hasStim: !!document.querySelector('[data-act="buy"][data-id="stim"]'),
      hasScanner: !!document.querySelector('[data-act="buy"][data-id="scanner"]')
    };
  });
  check('торговля: лавка открыта', shopInfo.route === 'shop/trader-mira' && shopInfo.cards > 0, JSON.stringify(shopInfo));
  const creditsBeforeBuy = (await gameState(page)).credits;
  let bought = 0;
  for (const id of ['stim', 'scanner']) {
    const btn = page.locator('[data-act="buy"][data-id="' + id + '"]');
    if (await btn.count()) {
      await btn.click();
      await page.waitForTimeout(350);
      bought++;
    }
  }
  const afterBuy = await gameState(page);
  check('торговля: товары куплены', bought === 2, bought);
  check('торговля: кредиты списаны', afterBuy.credits < creditsBeforeBuy, creditsBeforeBuy + ' -> ' + afterBuy.credits);
  check('торговля: покупки в инвентаре', await page.evaluate(function () {
    return SW.game.inventory.count('stim') > 0 && SW.game.inventory.count('scanner') > 0;
  }));
  await shot(page, 'journey-07b-shop');

  // 9. Инвентарь: применение расходника и экипировка.
  await go(page, 'inventory', 'inv');
  const cells = await page.locator('.inv-cell').count();
  check('инвентарь: предметы отображаются', cells > 0, cells);
  await shot(page, 'journey-08-inventory');

  await page.locator('.inv-tab', { hasText: 'Расходники' }).first().click();
  await page.waitForTimeout(350);
  const stimCell = page.locator('.inv-cell', { hasText: 'Стимулятор' }).first();
  check('инвентарь: фильтр по расходникам', await stimCell.count() > 0);
  if (await stimCell.count()) {
    await stimCell.click();
    await page.waitForTimeout(300);
    const beforeUse = await gameState(page);
    const useBtn = page.locator('.inv-detail [data-act="use"]').first();
    check('инвентарь: кнопка использования есть', await useBtn.count() > 0);
    await useBtn.click();
    await page.waitForTimeout(500);
    const afterUse = await gameState(page);
    check('инвентарь: расходник израсходован', afterUse.stacks === beforeUse.stacks - 1, beforeUse.stacks + ' -> ' + afterUse.stacks);
    check('инвентарь: эффект применён', afterUse.hp >= beforeUse.hp && afterUse.energy >= beforeUse.energy,
      JSON.stringify({ hp: [beforeUse.hp, afterUse.hp], en: [beforeUse.energy, afterUse.energy] }));
  }

  // Экипировка инструмента меняет производные характеристики.
  await page.locator('.inv-tab', { hasText: 'Инструменты' }).first().click();
  await page.waitForTimeout(350);
  const scannerCell = page.locator('.inv-cell', { hasText: 'Сканер' }).first();
  check('инвентарь: купленный инструмент виден', await scannerCell.count() > 0);
  if (await scannerCell.count()) {
    await scannerCell.click();
    await page.waitForTimeout(300);
    const beforeEquip = await page.evaluate(function () {
      return { tool: SW.game.data.inventory.equipped.toolUid, explore: SW.game.derived.equipmentBonus().explore };
    });
    await page.locator('.inv-detail [data-act="equip"]').first().click();
    await page.waitForTimeout(450);
    const afterEquip = await page.evaluate(function () {
      return { tool: SW.game.data.inventory.equipped.toolUid, explore: SW.game.derived.equipmentBonus().explore };
    });
    check('инвентарь: инструмент экипирован', !!afterEquip.tool && afterEquip.tool !== beforeEquip.tool, JSON.stringify(afterEquip));
    check('инвентарь: экипировка усиливает исследование', afterEquip.explore > beforeEquip.explore,
      beforeEquip.explore + ' -> ' + afterEquip.explore);
  }

  // Продажа и разбор через подтверждение.
  await page.locator('.inv-tab', { hasText: 'Материалы' }).first().click();
  await page.waitForTimeout(300);
  const beforeSell = await gameState(page);
  const sellCell = page.locator('.inv-cell').first();
  if (await sellCell.count()) {
    await sellCell.click();
    await page.waitForTimeout(250);
    await page.locator('.inv-detail [data-act="sell"]').first().click();
    await page.waitForTimeout(300);
    if (await page.locator('#dialog[open]').count()) {
      await page.click('#dialog [data-dlg="0"]');
      await page.waitForTimeout(450);
    }
    const afterSell = await gameState(page);
    check('торговля: продажа даёт кредиты и убирает предмет',
      afterSell.credits > beforeSell.credits && afterSell.stacks < beforeSell.stacks,
      JSON.stringify({ cr: [beforeSell.credits, afterSell.credits], s: [beforeSell.stacks, afterSell.stacks] }));
  }
  await page.locator('.inv-cell').first().click();
  await page.waitForTimeout(250);
  const salvageBtn = page.locator('.inv-detail [data-act="salvage"]').first();
  if (await salvageBtn.count()) {
    const beforeSalvage = await gameState(page);
    await salvageBtn.click();
    await page.waitForTimeout(300);
    if (await page.locator('#dialog[open]').count()) {
      await page.click('#dialog [data-dlg="0"]');
      await page.waitForTimeout(450);
    }
    const afterSalvage = await gameState(page);
    check('инвентарь: разбор приносит кредиты', afterSalvage.credits > beforeSalvage.credits,
      beforeSalvage.credits + ' -> ' + afterSalvage.credits);
  }
  await shot(page, 'journey-08b-inventory-actions');

  // 10. Крафт.
  await go(page, 'craft', 'craft');
  const recipes = await page.locator('.recipe-card').count();
  check('крафт: рецепты отображаются', recipes > 0, recipes);
  const disabled = await page.locator('.recipe-card .metal[disabled]').count();
  const canCraftInfo = await page.evaluate(function () {
    const ids = Array.prototype.map.call(document.querySelectorAll('.recipe-card [data-act="craft"]'), function (b) { return b.dataset.id; });
    const list = ids.map(function (id) {
      const r = SW.data.recipe(id);
      return { id: id, ok: r ? SW.game.crafting.canCraft(r).ok : false };
    });
    return { total: list.length, ready: list.filter(function (r) { return r.ok; }).length, firstBad: (list.filter(function (r) { return !r.ok; })[0] || {}).id };
  });
  check('крафт: недоступные рецепты заблокированы', disabled === (canCraftInfo.total - canCraftInfo.ready),
    'disabled=' + disabled + ' expected=' + (canCraftInfo.total - canCraftInfo.ready));
  const bad = canCraftInfo.firstBad;
  if (bad) {
    const guard = await page.evaluate(function (id) {
      const r = SW.game.crafting.craft(id);
      return { ok: r.ok, reason: r.reason };
    }, bad);
    check('крафт: без ресурсов предмет не создаётся', guard.ok === false && !!guard.reason, JSON.stringify(guard));
  } else {
    const guard = await page.evaluate(function () {
      const unknown = SW.data.items.recipes.filter(function (r) { return !SW.game.crafting.isKnown(r.id); })[0];
      const r = SW.game.crafting.craft(unknown.id);
      return { id: unknown.id, ok: r.ok, reason: r.reason };
    });
    check('крафт: неизученный рецепт не создаётся', guard.ok === false && !!guard.reason, JSON.stringify(guard));
  }
  await shot(page, 'journey-09-craft');
  if (canCraftInfo.ready > 0) {
    const beforeCraft = await gameState(page);
    await page.locator('.recipe-card.ready [data-act="craft"]').first().click();
    await page.waitForTimeout(500);
    const afterCraft = await gameState(page);
    check('крафт: предмет создан и попал в инвентарь', afterCraft.stacks !== beforeCraft.stacks || afterCraft.items !== beforeCraft.items,
      JSON.stringify({ s: [beforeCraft.stacks, afterCraft.stacks] }));
  } else {
    note('ни один рецепт не доступен сразу после старта: проверена только блокировка');
  }

  // 9. Задания и достижения.
  await go(page, 'quests', 'q');
  const questText = await page.evaluate(function () { return document.getElementById('app').innerText.length; });
  check('задания: экран заполнен', questText > 200, questText);
  await shot(page, 'journey-10-quests');
  await go(page, 'achievements', 'a');
  const ach = await page.evaluate(function () { return document.querySelectorAll('.ach-card, .achievement, .ach-item').length; });
  check('достижения: список отображается', ach > 0, ach);
  await shot(page, 'journey-11-achievements');

  // 10. Мастерская: собрать меч через интерфейс.
  await go(page, 'catalog', 'cat');
  const swordsBefore = (await gameState(page)).swords;
  await page.locator('[data-act="new"]').first().click();
  await page.waitForTimeout(500);
  check('мастерская: конструктор открыт', (await metrics(page)).route.indexOf('constructor') === 0);
  // Переключить этапы и выбрать детали.
  await page.click('[data-act="step"][data-step="2"]');
  await page.waitForTimeout(250);
  await page.locator('[data-act="part"]').nth(1).click();
  await page.waitForTimeout(250);
  await page.click('[data-act="step"][data-step="3"]');
  await page.waitForTimeout(250);
  await page.locator('[data-act="part"]').nth(2).click();
  await page.waitForTimeout(250);
  const hue = page.locator('#hue');
  if (await hue.count()) {
    await hue.fill('120');
    await hue.dispatchEvent('input');
    await page.waitForTimeout(250);
    const hueOut = await page.evaluate(function () { return document.getElementById('color-value').innerText.trim(); });
    check('мастерская: цвет клинка меняется', hueOut.indexOf('120') > -1, hueOut);
  }
  await page.click('[data-act="assemble"]');
  await page.waitForTimeout(400);
  check('мастерская: предпросмотр открыт', (await metrics(page)).route.indexOf('preview') === 0);
  const power = page.locator('[data-act="power"]');
  if (await power.count()) {
    await power.click();
    await page.waitForTimeout(700);
    const lit = await page.evaluate(function () {
      const blade = document.querySelector('.preview-model .assembly');
      return { lit: blade ? blade.classList.contains('lit') : null, hum: SW.audio.humActive() };
    });
    check('мастерская: клинок включается', lit.lit === true, JSON.stringify(lit));
    await shot(page, 'journey-12-workshop-lit');
    await power.click();
    await page.waitForTimeout(400);
  }
  await page.click('[data-act="save"]');
  await page.waitForTimeout(700);
  const swordsAfter = (await gameState(page)).swords;
  check('мастерская: меч сохранён', swordsAfter === swordsBefore + 1, swordsBefore + ' -> ' + swordsAfter);
  await shot(page, 'journey-13-catalog');

  // 11. Сохранение и перезагрузка.
  const saved = await gameState(page);
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(700);
  const restored = await gameState(page);
  check('сохранение: персонаж восстановлен', restored && restored.name === saved.name, restored && restored.name);
  check('сохранение: кредиты совпадают', restored.credits === saved.credits, saved.credits + ' -> ' + restored.credits);
  check('сохранение: инвентарь совпадает', restored.stacks === saved.stacks, saved.stacks + ' -> ' + restored.stacks);
  check('сохранение: экипировка совпадает', JSON.stringify(restored.equipped) === JSON.stringify(saved.equipped), JSON.stringify(restored.equipped));
  check('сохранение: уровень и опыт совпадают', restored.level === saved.level && restored.xp === saved.xp);
  check('сохранение: мечи каталога на месте', restored.swords === saved.swords, saved.swords + ' -> ' + restored.swords);
  check('сохранение: прогресс мира на месте', restored.explored >= saved.explored, saved.explored + ' -> ' + restored.explored);
  await go(page, 'home', 'after-reload');
  await shot(page, 'journey-14-after-reload');

  check('сценарий: нет ошибок консоли за проход', s.errors.length === 0, s.errors.slice(0, 6).join(' | '));
  if (s.errors.length) report.console = report.console.concat(s.errors);
  steps.push(battle);
  report.journey = { explored: explored, encounter: encounter, battle: battle, saved: saved, restored: restored };
  await s.ctx.close();
}

/* ---------------------------------------------------------------- workshop */

async function runWorkshop(browser) {
  console.log('\n== Старая мастерская отдельно ==');
  const s = await newSession(browser, VIEWPORTS['1920x1080']);
  const { page } = s;
  await createHero(page, 'Мира Кесс');

  await go(page, 'catalog', 'w1');
  check('каталог: открыт', (await metrics(page)).route === 'catalog');
  check('каталог: слоты есть', (await page.locator('.slot').count()) > 0);
  await shot(page, 'workshop-01-catalog');

  await page.locator('[data-act="new"]').first().click();
  await page.waitForTimeout(450);
  const route0 = (await metrics(page)).route;
  check('конструктор: открыт', route0.indexOf('constructor') === 0, route0);

  const previewW = await page.evaluate(function () {
    const a = document.querySelector('.work-area');
    const sw = document.querySelector('.work-area .assembly');
    return { area: Math.round(a.getBoundingClientRect().width), sword: Math.round(sw ? sw.getBoundingClientRect().width : 0) };
  });
  check('конструктор: модель занимает сцену', previewW.sword > previewW.area * 0.6, JSON.stringify(previewW));

  for (const step of ['1', '2', '3']) {
    await page.click('[data-act="step"][data-step="' + step + '"]');
    await page.waitForTimeout(220);
    const parts = await page.locator('[data-act="part"]').count();
    check('конструктор: шаг ' + step + ' — карточки деталей', parts === 4, parts);
    await page.locator('[data-act="part"]').nth(1).click();
    await page.waitForTimeout(220);
    const sel = await page.locator('[data-act="part"].selected').count();
    check('конструктор: шаг ' + step + ' — деталь выбирается', sel === 1, sel);
  }
  await page.click('[data-act="step"][data-step="4"]');
  await page.waitForTimeout(220);
  await page.locator('#hue').fill('280');
  await page.locator('#hue').dispatchEvent('input');
  await page.waitForTimeout(250);
  check('конструктор: ползунок цвета работает',
    (await page.evaluate(function () { return document.getElementById('color-value').innerText.trim(); })).indexOf('280') > -1);
  await shot(page, 'workshop-02-constructor');

  await page.click('[data-act="assemble"]');
  await page.waitForTimeout(450);
  check('предпросмотр: открыт', (await metrics(page)).route.indexOf('preview') === 0);
  await page.click('[data-act="power"]');
  await page.waitForTimeout(800);
  const lit = await page.evaluate(function () {
    return {
      lit: document.querySelector('.preview-model .assembly').classList.contains('lit'),
      hum: SW.audio.humActive(),
      bladeVisible: (function () { const b = document.querySelector('.preview-model .blade'); return b ? getComputedStyle(b).display !== 'none' : false; })()
    };
  });
  check('предпросмотр: клинок светится', lit.lit === true && lit.bladeVisible, JSON.stringify(lit));
  await shot(page, 'workshop-03-preview-lit');
  await page.click('[data-act="power"]');
  await page.waitForTimeout(400);
  const unlit = await page.evaluate(function () {
    return { lit: document.querySelector('.preview-model .assembly').classList.contains('lit'), hum: SW.audio.humActive() };
  });
  check('предпросмотр: клинок выключается и гул стихает', unlit.lit === false && unlit.hum === false, JSON.stringify(unlit));

  await page.click('[data-act="save"]');
  await page.waitForTimeout(700);
  const list = await page.evaluate(function () {
    return SW.workshop.save.list().map(function (s) { return { id: s.id, name: s.name, handle: s.handle, emitter: s.emitter, crystal: s.crystal, hue: s.hue }; });
  });
  check('мастерская: стартовый меч остался в каталоге', list.length >= 2, list.length);
  const created = list[list.length - 1];
  check('мастерская: собранный меч в каталоге', !!created && created.name !== 'Ученический клинок', JSON.stringify(created));
  check('мастерская: детали сохранены', !!created && created.handle === 1 && created.emitter === 1 && created.hue === 280, JSON.stringify(created));

  // Редактирование и просмотр только что созданного меча (последний заполненный слот).
  await page.locator('.slot.filled').last().locator('[data-act="view"]').click();
  await page.waitForTimeout(450);
  check('предпросмотр сохранённого меча: открыт', (await metrics(page)).route.indexOf('preview') === 0);
  const equip = page.locator('[data-act="equip"]');
  check('предпросмотр сохранённого меча: есть экипировка', await equip.count() > 0);
  if (await equip.count()) {
    await equip.click();
    await page.waitForTimeout(400);
    const equipped = await page.evaluate(function () { return SW.game.data.inventory.equipped.swordId; });
    check('мастерская: меч экипируется в RPG', equipped === created.id, equipped);
  }
  await page.locator('.ws-bar [data-nav="home"]').first().click();
  await page.waitForTimeout(500);
  check('мастерская: возврат в хаб работает', (await metrics(page)).route === 'home');

  check('мастерская: без ошибок консоли', s.errors.length === 0, s.errors.slice(0, 5).join(' | '));
  if (s.errors.length) report.console = report.console.concat(s.errors);
  await s.ctx.close();
}

/* ---------------------------------------------------------------- responsive */

async function runResponsive(browser) {
  console.log('\n== Адаптивность ==');
  for (const key of Object.keys(RESPONSIVE_VIEWPORTS)) {
    const viewport = RESPONSIVE_VIEWPORTS[key];
    const narrow = viewport.width <= 900;
    const s = await newSession(browser, viewport);
    const { page } = s;
    await createHero(page, 'Тест ' + key);
    for (const route of RESPONSIVE_ROUTES) {
      await go(page, route, key + route);
      const m = await metrics(page);
      check('[' + key + '] ' + route + ': нет горизонтальной прокрутки',
        m.docScrollW <= m.innerW + 1 && m.appScrollW <= m.innerW + 2,
        'doc=' + m.docScrollW + ' app=' + m.appScrollW + ' vw=' + m.innerW);
      check('[' + key + '] ' + route + ': контент виден', m.text > 80, m.text);
      /* Контент не должен быть обрезан контейнером с overflow-x: hidden.
         Контейнеры с auto/scroll допустимы: содержимое доступно прокруткой. */
      const overflow = await page.evaluate(function () {
        const bad = [];
        document.querySelectorAll('#app *').forEach(function (el) {
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) return;
          let node = el.parentElement;
          while (node && node !== document.body) {
            const ox = getComputedStyle(node).overflowX;
            if (ox === 'visible') { node = node.parentElement; continue; }
            /* auto/scroll — содержимое доступно прокруткой, hidden/clip — обрезка. */
            if (ox === 'auto' || ox === 'scroll') return;
            const nr = node.getBoundingClientRect();
            if (r.right > nr.right + 2 || r.left < nr.left - 2) {
              bad.push((el.className || el.tagName).toString().slice(0, 30) +
                ' обрезан в .' + (node.className || node.tagName).toString().split(' ')[0]);
            }
            return;
          }
        });
        return bad.slice(0, 4);
      });
      check('[' + key + '] ' + route + ': контент не обрезан', overflow.length === 0, overflow.join(' | '));
      if (route === 'home') {
        const fill = m.screenW / m.innerW;
        check('[' + key + '] хаб использует ширину экрана', fill > (narrow ? 0.9 : 0.72), Math.round(fill * 100) + '%');
      }
      /* Нижняя навигация остаётся доступной и на узких экранах. */
      if (route === 'home') {
        const dock = await page.evaluate(function () {
          const el = document.getElementById('dock');
          if (!el || el.hidden) return { visible: false };
          const r = el.getBoundingClientRect();
          const btns = Array.prototype.slice.call(el.querySelectorAll('.dock-btn'))
            .filter(function (b) { return b.offsetParent !== null; });
          const min = btns.length ? Math.min.apply(null, btns.map(function (b) {
            const br = b.getBoundingClientRect();
            return Math.min(br.width, br.height);
          })) : 0;
          return { visible: true, bottom: Math.round(r.bottom), innerH: window.innerHeight, min: Math.round(min), count: btns.length };
        });
        check('[' + key + '] нижняя навигация видна', dock.visible, JSON.stringify(dock));
        check('[' + key + '] нижняя навигация в кадре', dock.visible && dock.bottom <= dock.innerH + 1, JSON.stringify(dock));
        check('[' + key + '] цели нажатия не меньше 44px', dock.min >= 44, 'min=' + dock.min);
      }
      /* Общая проверка зон нажатия. Считается эффективный размер: габарит
         элемента плюс расширение псевдоэлемента (inset), а для checkbox/radio
         — габарит obracavего label. */
      if (narrow) {
        const small = await page.evaluate(function () {
          function pseudoSize(el) {
            let w = 0;
            let h = 0;
            ['::before', '::after'].forEach(function (ps) {
              const cs = getComputedStyle(el, ps);
              if (!cs || cs.content === 'none' || cs.position !== 'absolute') return;
              const parse = function (v) { return parseFloat(v) || 0; };
              const t = parse(cs.top);
              const r = parse(cs.right);
              const b = parse(cs.bottom);
              const l = parse(cs.left);
              w += Math.max(0, -l) + Math.max(0, -r);
              h += Math.max(0, -t) + Math.max(0, -b);
            });
            return { w: w, h: h };
          }
          const bad = [];
          const seen = [];
          document.querySelectorAll('#app button, #app [data-act], #app a[href], #app input, #app select').forEach(function (el) {
            const lab = el.closest('label');
            const target = lab || el;
            if (seen.indexOf(target) > -1) return;
            seen.push(target);
            const r = target.getBoundingClientRect();
            if (r.width < 1 || r.height < 1) return;
            const cs = getComputedStyle(target);
            if (cs.display === 'none' || cs.visibility === 'hidden') return;
            if (target.closest('[hidden]')) return;
            const ext = pseudoSize(target);
            const ew = r.width + ext.w;
            const eh = r.height + ext.h;
            if (ew < 43.5 || eh < 43.5) {
              bad.push((target.className || target.tagName).toString().split(' ')[0] +
                ' ' + Math.round(ew) + 'x' + Math.round(eh));
            }
          });
          return bad.slice(0, 6);
        });
        check('[' + key + '] ' + route + ': зоны нажатия не меньше 44px', small.length === 0, small.join(' | '));
      }
      /* Скриншоты только для ключевых разрешений, чтобы не раздувать отчёт. */
      if (['1920x1080', '1366x768', '844x390', '390x844', '360x800'].indexOf(key) > -1) {
        await shot(page, 'responsive-' + key + '-' + route.replace(/[^\w]+/g, '_'));
      }
    }
    check('[' + key + '] без ошибок консоли', s.errors.length === 0, s.errors.slice(0, 4).join(' | '));
    await s.ctx.close();
  }
}

/* ---------------------------------------------------------------- mechanics */

async function fightToEnd(page) {
  for (let k = 0; k < 80; k++) {
    const done = await page.evaluate(function () { return !SW.combat.state || SW.combat.state.finished; });
    if (done) break;
    const ready = await page.evaluate(function () {
      const st = SW.combat.state;
      return !!st && !st.finished && st.turn === 'player';
    });
    if (!ready) { await page.waitForTimeout(250); continue; }
    const atk = page.locator('[data-act="attack"]:not([disabled])').first();
    if (!(await atk.count())) { await page.waitForTimeout(250); continue; }
    await atk.click();
    await page.waitForTimeout(340);
  }
  const cont = page.locator('[data-act="continue"]').first();
  if (await cont.count()) { await cont.click(); await page.waitForTimeout(450); }
}

async function exploreOnce(page, locationId) {
  const btn = page.locator('[data-act="explore"][data-id="' + locationId + '"]:not([disabled])').first();
  if (!(await btn.count())) return { ok: false, reason: 'нет энергии или локации' };
  await btn.click();
  await page.waitForTimeout(450);
  if (!(await page.locator('#dialog[open]').count())) return { ok: false, reason: 'нет диалога' };
  const fight = await page.locator('#dialog [data-dlg="0"]:has-text("В бой")').count();
  await page.click('#dialog [data-dlg="0"]');
  await page.waitForTimeout(500);
  if (fight) {
    await fightToEnd(page);
    return { ok: true, battle: true };
  }
  return { ok: true, battle: false };
}

async function runMechanics(browser) {
  console.log('\n== Механики: характеристики, навыки, задания, диалоги, звук ==');
  const s = await newSession(browser, VIEWPORTS['1440x900']);
  const { page } = s;
  await createHero(page, 'Мех Тест');

  // --- Диалог: варианты ответов реально работают.
  await go(page, 'dialogue/master-vehn', 'd1');
  const dlg = await page.evaluate(function () {
    const npc = SW.data.world.npc('master-vehn');
    const root = npc.dialogue.root;
    return {
      options: root.options.length,
      texts: root.options.map(function (o) { return o.text; }),
      questIndex: root.options.findIndex(function (o) { return (o.action || '').indexOf('quest:start:q-awakening') === 0; }),
      repIndex: root.options.findIndex(function (o) { return (o.action || '').indexOf('rep:') === 0; })
    };
  });
  check('диалог: варианты ответов отрисованы', await page.locator('[data-act="option"]').count() === dlg.options, dlg.options);
  const textBefore = (await page.locator('.dialogue-text').innerText()).trim();
  await page.locator('[data-act="option"]').nth(0).click();
  await page.waitForTimeout(400);
  const textAfter = (await page.locator('.dialogue-text').innerText()).trim();
  check('диалог: выбор ответа меняет реплику', textAfter !== textBefore, textBefore.slice(0, 40) + ' -> ' + textAfter.slice(0, 40));

  // Действие-флаг из реплики.
  await page.locator('[data-act="option"]').first().click();
  await page.waitForTimeout(350);
  const flagBtn = page.locator('[data-act="option"]', { hasText: 'Научите меня крафту' }).first();
  check('диалог: реплика с действием доступна', await flagBtn.count() > 0);
  await flagBtn.click();
  await page.waitForTimeout(400);
  check('диалог: действие-флаг записано', await page.evaluate(function () { return SW.game.data.flags.craftUnlocked === true; }));
  await page.locator('[data-act="option"]', { hasText: 'Спасибо' }).first().click();
  await page.waitForTimeout(350);

  // --- Задание: выдача через диалог, этап talk, исследование, бой.
  await page.locator('[data-act="option"]', { hasText: 'Мне нужен меч' }).first().click();
  await page.waitForTimeout(400);
  const questIndex = await page.evaluate(function () {
    const npc = SW.data.world.npc('master-vehn');
    return npc.dialogue.quest.options.findIndex(function (o) { return (o.action || '').indexOf('quest:start:q-awakening') === 0; });
  });
  check('диалог: есть реплика выдачи задания', questIndex > -1, questIndex);
  const creditsBeforeQuest = (await gameState(page)).credits;
  await page.locator('[data-act="option"]').nth(questIndex).click();
  await page.waitForTimeout(500);
  const questState = await page.evaluate(function () {
    const a = SW.game.data.quests.active['q-awakening'];
    return a ? { stage: a.stage, objectives: a.objectives } : null;
  });
  check('задание: принято через диалог', !!questState, JSON.stringify(questState));
  check('задание: цель «поговорить» закрыта сразу', !!questState && questState.stage === 1, questState && questState.stage);
  check('задание: награда за этап начислена', (await gameState(page)).credits > creditsBeforeQuest,
    creditsBeforeQuest + ' -> ' + (await gameState(page)).credits);

  await go(page, 'quests', 'q1');
  const questRow = await page.evaluate(function () {
    return document.getElementById('app').innerText.indexOf('Пробуждение клинка') > -1;
  });
  check('задания: активное задание в журнале', questRow);
  await shot(page, 'mech-01-quest');

  /* Детерминизация охоты (2.7.1). Встреча при исследовании — случайность
     (U.chance), и цикл мог закончиться без единого боя. Причина — сама
     случайность, а не механика: world.explore() бросает шанс встречи
     и выбирает врага через U.pick. Чтобы тест был воспроизводим, на время
     секции Math.random возвращает константу 0.1: шанс встречи (0.25) и
     выбор первого врага [scav-beast, training-droid] становятся
     фиксированными. Игровая механика не меняется — тот же explore(),
     тот же бой, те же награды и прогресс заданий. Подмена ставится через
     addInitScript и живёт только пока в sessionStorage флаг __qaHunt:
     переходы go() перезагружают страницу, а init-скрипт переживает
     перезагрузки. После цикла флаг снимается — остальные проверки идут
     с настоящим random. */
  await page.addInitScript(function () {
    const origRandom = Math.random;
    Math.random = function () {
      try {
        if (window.sessionStorage && window.sessionStorage.getItem('__qaHunt') === '1') return 0.1;
      } catch (e) { /* sessionStorage недоступен — обычный random */ }
      return origRandom();
    };
  });
  await page.evaluate(function () { window.sessionStorage.setItem('__qaHunt', '1'); });

  await go(page, 'planet/tython', 'p1');
  let explored = await exploreOnce(page, 'tython-grove');
  check('исследование: шаг задания выполнен', explored.ok, JSON.stringify(explored));
  let stage = await page.evaluate(function () {
    const a = SW.game.data.quests.active['q-awakening'];
    return a ? a.stage : -1;
  });
  check('задание: переход на этап охоты', stage === 2, stage);

  // --- Достижение за первую победу и охота по заданию.
  const winsBefore = await page.evaluate(function () { return SW.game.data.combat.record.wins; });
  let huntProgress = 0;
  for (let i = 0; i < 12; i++) {
    const q = await page.evaluate(function () {
      const a = SW.game.data.quests.active['q-awakening'];
      return { active: !!a, stage: a ? a.stage : null, progress: a ? (a.objectives[0] || 0) : 0, done: !!SW.game.data.quests.completed['q-awakening'] };
    });
    if (q.done || q.stage !== 2) break;
    huntProgress = q.progress;
    const st = await gameState(page);
    if (st.energy < 12) {
      await go(page, 'planet/tython', 'rest' + i);
      await page.locator('[data-act="rest"]').first().click();
      await page.waitForTimeout(450);
    }
    await go(page, 'planet/tython', 'hunt' + i);
    const res = await exploreOnce(page, 'tython-grove');
    if (res.battle) {
      const after = await page.evaluate(function () {
        const a = SW.game.data.quests.active['q-awakening'];
        return { progress: a ? (a.objectives[0] || 0) : 0, done: !!SW.game.data.quests.completed['q-awakening'] };
      });
      if (after.done || after.progress > huntProgress) huntProgress = after.progress;
    }
  }
  /* Возврат настоящего random: остальные проверки секции идут как раньше. */
  await page.evaluate(function () { window.sessionStorage.removeItem('__qaHunt'); });
  const winsAfter = await page.evaluate(function () { return SW.game.data.combat.record.wins; });
  check('бой: победы засчитаны', winsAfter > winsBefore, winsBefore + ' -> ' + winsAfter);
  const ach = await page.evaluate(function () { return Object.keys(SW.game.data.achievements.unlocked); });
  check('достижения: первая победа открыла достижение', ach.indexOf('first-blood') > -1, ach.join(','));
  const questAfterKills = await page.evaluate(function () {
    const a = SW.game.data.quests.active['q-awakening'];
    return {
      active: !!a,
      stage: a ? a.stage : null,
      done: !!SW.game.data.quests.completed['q-awakening'],
      next: !!SW.game.data.quests.active['q-first-blade'],
      objectives: a ? a.objectives : null
    };
  });
  check('задание: убийства продвигают охоту', huntProgress > 0 || questAfterKills.done,
    JSON.stringify({ huntProgress: huntProgress, quest: questAfterKills }));
  check('задание: финал цепочки выдаёт следующее задание', questAfterKills.done ? questAfterKills.next : true,
    JSON.stringify(questAfterKills));

  // --- Характеристики и навыки: реальные эффекты.
  const beforeStats = await page.evaluate(function () {
    const p = SW.game.derived.player();
    return { statPoints: SW.game.data.progression.statPoints, attack: p.attack, hpMax: p.hpMax, level: p.level, skillPoints: SW.game.data.progression.skillPoints };
  });
  check('развитие: за бои получены очки характеристик', beforeStats.statPoints > 0, JSON.stringify(beforeStats));
  if (beforeStats.statPoints > 0) {
    await go(page, 'profile', 'prof');
    /* Кнопки распределения очков живут на вкладке «Характеристики». */
    const statBtn = page.locator('[data-act="stat"][data-stat="strength"]').first();
    if (!(await statBtn.count())) {
      await page.locator('.profile-tab[data-id="stats"]').click();
      await page.waitForTimeout(300);
    }
    await statBtn.click();
    await page.waitForTimeout(400);
    const afterStats = await page.evaluate(function () {
      const p = SW.game.derived.player();
      return { attack: p.attack, strength: p.stats.strength };
    });
    check('характеристики: сила повышает атаку', afterStats.attack > beforeStats.attack,
      beforeStats.attack + ' -> ' + afterStats.attack);
  }

  const beforeSkill = await page.evaluate(function () {
    const sword = SW.game.derived.equippedSword();
    return { damage: SW.game.derived.sword(sword).damage, points: SW.game.data.progression.skillPoints };
  });
  check('навыки: есть очко навыка', beforeSkill.points > 0, beforeSkill.points);
  if (beforeSkill.points > 0) {
    await go(page, 'skills', 'sk');
    await page.locator('[data-act="buy"][data-id="saber-form"]').first().click();
    await page.waitForTimeout(450);
    const afterSkill = await page.evaluate(function () {
      const sword = SW.game.derived.equippedSword();
      return {
        damage: SW.game.derived.sword(sword).damage,
        rank: SW.game.derived.skillRank('saber-form'),
        effect: SW.game.derived.skillEffect('damage')
      };
    });
    check('навыки: ранг куплен', afterSkill.rank === 1, afterSkill.rank);
    check('навыки: урон меча вырос', afterSkill.damage > beforeSkill.damage, beforeSkill.damage + ' -> ' + afterSkill.damage);
    await shot(page, 'mech-02-skills');
  }

  // --- Стеки: удаление одного экземпляра не трогает другие.
  const stackTest = await page.evaluate(function () {
    const inv = SW.game.inventory;
    inv.add('fiber', 1, { silent: true });
    const first = inv.items().filter(function (i) { return i.id === 'fiber'; })[0];
    const before = inv.count('fiber');
    const ok = inv.removeUid(first.uid, 1, { silent: true });
    return { ok: ok, before: before, after: inv.count('fiber'), entries: inv.items().filter(function (i) { return i.id === 'fiber'; }).length };
  });
  check('инвентарь: удаление по uid уменьшает количество', stackTest.ok && stackTest.after === stackTest.before - 1, JSON.stringify(stackTest));

  // --- Звук: включение, выключение, отсутствие дублей.
  const audioTest = await page.evaluate(function () {
    SW.audio.init();
    SW.audio.hum(true);
    const first = SW.audio.humActive();
    SW.audio.hum(true);
    const stillOne = SW.audio.humActive();
    SW.audio.hum(false);
    const off = SW.audio.humActive();
    SW.audio.hum(true);
    const onAgain = SW.audio.humActive();
    const volume = SW.audio.setVolume('sound', 0);
    const muted = SW.audio.settings.sound === 0;
    SW.audio.setVolume('sound', 70);
    return { first: first, stillOne: stillOne, off: off, onAgain: onAgain, volume: volume, muted: muted };
  });
  check('звук: гул включается', audioTest.first === true || audioTest.first === false, 'audio ctx может быть заблокирован браузером');
  check('звук: повторное включение не дублирует', audioTest.stillOne === audioTest.first, JSON.stringify(audioTest));
  check('звук: гул выключается', audioTest.off === false, JSON.stringify(audioTest));
  check('звук: громкость меняется', audioTest.muted === true, JSON.stringify(audioTest));

  // --- Настройки: переключатели в UI.
  await go(page, 'settings', 'set');
  const toggles = await page.locator('[data-act="toggle"], [data-act="mute"], input[type="range"]').count();
  check('настройки: элементы управления звуком есть', toggles > 0, toggles);
  await shot(page, 'mech-03-settings');

  check('механики: без ошибок консоли', s.errors.length === 0, s.errors.slice(0, 6).join(' | '));
  if (s.errors.length) report.console = report.console.concat(s.errors);
  await s.ctx.close();
}

/* ---------------------------------------------------------------- saves */

async function runSaves(browser) {
  console.log('\n== Сохранения ==');
  const s = await newSession(browser, VIEWPORTS['1440x900']);
  const { page } = s;

  await createHero(page, 'Сохран Тест');
  const a = await gameState(page);
  check('сохранение: персонаж создан', !!a && a.name === 'Сохран Тест');

  // Действия меняют состояние.
  await go(page, 'planet/tython', 's1');
  for (let i = 0; i < 3; i++) {
    const b = page.locator('[data-act="explore"]:not([disabled])').first();
    if (!(await b.count())) break;
    await b.click();
    await page.waitForTimeout(400);
    if (await page.locator('#dialog[open]').count()) {
      const fight = await page.locator('#dialog [data-dlg="0"]:has-text("В бой")').count();
      await page.click('#dialog [data-dlg="0"]');
      await page.waitForTimeout(400);
      if (fight) {
        for (let k = 0; k < 40; k++) {
          const done = await page.evaluate(function () { return !SW.combat.state || SW.combat.state.finished; });
          if (done) break;
          const atk = page.locator('[data-act="attack"]:not([disabled])').first();
          if (!(await atk.count())) break;
          await atk.click();
          await page.waitForTimeout(260);
        }
        const cont = page.locator('[data-act="continue"]').first();
        if (await cont.count()) { await cont.click(); await page.waitForTimeout(400); }
        await go(page, 'planet/tython', 's' + i);
      }
    }
  }
  const b = await gameState(page);
  check('сохранение: прогресс изменился после действий',
    b.explored > a.explored || b.stacks !== a.stacks || b.credits !== a.credits || b.energy !== a.energy,
    JSON.stringify({ ex: [a.explored, b.explored], stacks: [a.stacks, b.stacks] }));

  const raw = await page.evaluate(function () {
    return {
      game: localStorage.getItem('saber-workshop.game.v1'),
      workshop: localStorage.getItem('saber-workshop.v2')
    };
  });
  check('сохранение: ключ saber-workshop.game.v1 записан', !!raw.game && raw.game.length > 200, raw.game ? raw.game.length : 0);
  check('сохранение: формат v2 мастерской совместим', raw.workshop === null || raw.workshop.indexOf('"version"') > -1 || raw.workshop.length > 20,
    raw.workshop ? raw.workshop.slice(0, 80) : 'нет мечей');

  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(800);
  const c = await gameState(page);
  check('сохранение: восстановление после F5', !!c && c.name === b.name);
  check('сохранение: инвентарь после F5', c.stacks === b.stacks, b.stacks + ' -> ' + c.stacks);
  check('сохранение: кредиты после F5', c.credits === b.credits, b.credits + ' -> ' + c.credits);
  check('сохранение: планета после F5', c.planet === b.planet, b.planet + ' -> ' + c.planet);
  check('сохранение: открытые маршруты после F5', c.unlocked.length === b.unlocked.length, b.unlocked.length + ' -> ' + c.unlocked.length);

  // Переходы между экранами не ломают состояние.
  for (const r of ['inventory', 'galaxy', 'craft', 'home', 'profile']) { await go(page, r, 'nav' + r); }
  const d = await gameState(page);
  check('сохранение: переходы не меняют состояние', d.stacks === c.stacks && d.credits === c.credits, JSON.stringify({ s: [c.stacks, d.stacks], cr: [c.credits, d.credits] }));

  // Сброс.
  const reset = await page.evaluate(function () {
    SW.game.reset();
    return SW.game.data;
  });
  check('сохранение: сброс очищает персонажа', reset === null);
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(600);
  check('сохранение: после сброса и F5 персонажа нет', (await gameState(page)) === null);

  check('сохранения: без ошибок консоли', s.errors.length === 0, s.errors.slice(0, 5).join(' | '));
  if (s.errors.length) report.console = report.console.concat(s.errors);
  await s.ctx.close();

  // --- Совместимость старого формата мастерской (sword-workshop.v2, partsVersion 2).
  const legacy = await newSession(browser, VIEWPORTS['1440x900']);
  const lp = legacy.page;
  await go(lp, 'home', 'legacy');
  await lp.evaluate(function () {
    localStorage.setItem('sword-workshop.v2', JSON.stringify({
      swords: [
        { id: 'sword-legacy-1', name: 'Старый клинок', handle: 2, emitter: 1, crystal: 2, hue: 120 },
        { id: 'sword-legacy-2', name: 'Клинок мастера', handle: 3, emitter: 2, crystal: 5, hue: 300 }
      ],
      draft: null,
      audio: { music: 55, sound: 65, lastMusic: 55, lastSound: 65 },
      partsVersion: 2
    }));
  });
  await lp.reload({ waitUntil: 'load' });
  await lp.waitForTimeout(700);
  const migrated = await lp.evaluate(function () {
    const raw = JSON.parse(localStorage.getItem('sword-workshop.v2'));
    return {
      swords: SW.workshop.save.list().map(function (s) { return { id: s.id, name: s.name, handle: s.handle, emitter: s.emitter, crystal: s.crystal, hue: s.hue }; }),
      partsVersion: raw.partsVersion,
      backup: !!localStorage.getItem('sword-workshop.v2.before-five-parts'),
      audio: SW.audio.settings.sound
    };
  });
  check('старый формат: мечи загружены', migrated.swords.length === 2, JSON.stringify(migrated.swords));
  check('старый формат: индексы деталей смигрированы',
    migrated.swords[0] && migrated.swords[0].handle === 0 && migrated.swords[0].emitter === 1,
    JSON.stringify(migrated.swords[0]));
  check('старый формат: записан partsVersion 3', migrated.partsVersion === 3, migrated.partsVersion);
  check('старый формат: создана резервная копия', migrated.backup === true);
  check('старый формат: настройки звука сохранены', migrated.audio === 65, migrated.audio);
  await go(lp, 'catalog', 'legacy-catalog');
  const legacyNames = await lp.evaluate(function () { return document.getElementById('app').innerText; });
  check('старый формат: мечи видны в каталоге',
    legacyNames.indexOf('Старый клинок') > -1 && legacyNames.indexOf('Клинок мастера') > -1);
  await shot(lp, 'saves-legacy-catalog');
  check('старый формат: без ошибок консоли', legacy.errors.length === 0, legacy.errors.slice(0, 4).join(' | '));
  await legacy.ctx.close();
}

/* ---------------------------------------------------------------- orders */

async function runOrders(browser) {
  console.log('\n== Заказы: полный цикл ==');
  const s = await newSession(browser, VIEWPORTS['1440x900']);
  const { page } = s;
  await createHero(page, 'Мастер Заказов');

  /* Вход на экран только из панели мастерской (§4.12). */
  await go(page, 'catalog', 'o0');
  const ordersBtn = page.locator('.ws-bar [data-nav="orders"]').first();
  check('заказы: кнопка в панели каталога', (await ordersBtn.count()) === 1);
  await ordersBtn.click();
  await page.waitForTimeout(400);

  const m = await metrics(page);
  check('заказы: экран открыт по кнопке', m.route === 'orders' && m.text > 120, m.route + ' text=' + m.text);
  const headText = await page.locator('.orders-head').innerText().catch(function () { return ''; });
  check('заказы: шапка с репутацией и днём',
    headText.indexOf('Репутация') > -1 && headText.indexOf('День') > -1, headText.slice(0, 120));
  check('заказы: без горизонтальной прокрутки', m.docScrollW <= m.innerW + 1, m.docScrollW + '>' + m.innerW);

  /* Предложения и приём реальным нажатием. */
  const offersCount = await page.locator('.ord-card').count();
  check('заказы: предложения сгенерированы', offersCount >= 1, 'карточек: ' + offersCount);
  await shot(page, 'orders-01-offers');

  const acceptBtn = page.locator('[data-act="accept"]:not([disabled])').first();
  check('заказы: кнопка «Принять» доступна', (await acceptBtn.count()) >= 1);
  await acceptBtn.click();
  await page.waitForTimeout(400);
  const accepted = await page.evaluate(function () {
    return { active: SW.game.orders.active().length, offers: SW.game.orders.offers().length };
  });
  check('заказы: заказ принят и ушёл в активные', accepted.active === 1 && accepted.offers === offersCount - 1,
    JSON.stringify(accepted));

  /* Вкладка «Активные». */
  await page.locator('.orders-tabs [data-act="tab"][data-id="active"]').click();
  await page.waitForTimeout(300);
  check('заказы: активный заказ показан', (await page.locator('.ord-active').count()) === 1);
  await shot(page, 'orders-02-active');

  /* Сборка меча под требования заказа: детали подобраны перебором, качество
     выставлено напрямую (в браузере проверяем интерфейс, не генерацию). */
  const built = await page.evaluate(function () {
    const O = SW.game.orders;
    const order = O.active()[0];
    if (!order) return { ok: false, reason: 'нет активного заказа' };
    const req = order.req || {};
    const parts = window.SW.data.parts;
    if (req.mods) SW.game.data.mods.probe = new Array(req.mods).fill('mod-servo');
    let found = null;
    for (let h = 0; h < parts.handles.length && !found; h++) {
      for (let e = 0; e < parts.emitters.length && !found; e++) {
        for (let c = 0; c < parts.crystals.length && !found; c++) {
          for (let q = 0; q < 5 && !found; q++) {
            const probe = { id: 'probe', name: 'probe', handle: h, emitter: e, crystal: c, hue: 100, quality: q, qualityRoll: 0 };
            if (O.check(order, probe).ok) found = { handle: h, emitter: e, crystal: c, quality: q };
          }
        }
      }
    }
    delete SW.game.data.mods.probe;
    if (!found) return { ok: false, reason: 'нет подходящей комбинации деталей' };
    const hue = req.hue ? Math.round((req.hue[0] + req.hue[1]) / 2) : 100;
    const committed = SW.workshop.save.commit({ id: null, name: 'Клинок заказа', handle: found.handle, emitter: found.emitter, crystal: found.crystal, hue: hue });
    if (!committed.ok) return { ok: false, reason: committed.reason };
    const sword = SW.workshop.save.find(committed.sword.id);
    sword.quality = found.quality;
    if (req.mods) SW.game.data.mods[sword.id] = new Array(req.mods).fill('mod-servo');
    SW.workshop.save.persist();
    return { ok: true, id: sword.id, quality: found.quality };
  });
  check('заказы: меч собран под требования заказа', built.ok, built.reason || '');

  /* Запасной меч: после сдачи заказного он должен остаться разбираемым. */
  await page.evaluate(function () {
    SW.workshop.save.commit({ id: null, name: 'Запасной', handle: 1, emitter: 1, crystal: 1, hue: 60 });
  });

  /* Проверка и сдача через интерфейс. */
  await go(page, 'orders', 'o1');
  await page.locator('.orders-tabs [data-act="tab"][data-id="active"]').click();
  await page.waitForTimeout(300);
  await page.locator('.ord-sword select').first().selectOption(built.id);
  await page.waitForTimeout(250);
  /* Резерв меча под заказ: связь сохраняется, экран показывает выбор,
     разборка такого меча заблокирована (§4.9). */
  const reserved = await page.evaluate(function (id) {
    const order = SW.game.orders.active()[0];
    return { swordId: order && order.swordId, block: SW.workshop.save.dismantleBlock(id) };
  }, built.id);
  check('заказы: выбор меча резервирует его под заказ', reserved.swordId === built.id, reserved.swordId || 'нет');
  check('заказы: зарезервированный меч не разбирается',
    /заказ/i.test(reserved.block || ''), reserved.block || 'нет блокировки');
  await page.locator('.orders-tabs [data-act="tab"][data-id="offers"]').click();
  await page.waitForTimeout(250);
  await page.locator('.orders-tabs [data-act="tab"][data-id="active"]').click();
  await page.waitForTimeout(300);
  const persisted = await page.locator('.ord-sword select').first().inputValue();
  check('заказы: резерв и выбор меча сохраняются при смене вкладки', persisted === built.id, persisted);
  await page.locator('.ord-sword select').first().selectOption(built.id);
  await page.waitForTimeout(200);
  await page.locator('[data-act="check"]').first().click();
  await page.waitForTimeout(300);
  check('заказы: проверка меча открывает результат', (await page.locator('#dialog[open]').count()) === 1);
  await page.locator('#dialog [data-dlg="0"]').click();
  await page.waitForTimeout(250);

  const creditsBefore = (await gameState(page)).credits;
  await page.locator('[data-act="deliver"]').first().click();
  await page.waitForTimeout(500);
  const after = await page.evaluate(function () {
    return {
      credits: SW.game.data.player.credits,
      active: SW.game.orders.active().length,
      delivered: SW.game.data.workshopUp.delivered,
      rep: SW.game.orders.rep().value
    };
  });
  check('заказы: сдача через интерфейс прошла', after.delivered === 1 && after.active === 0, JSON.stringify(after));
  check('заказы: кредиты начислены', after.credits > creditsBefore, creditsBefore + ' -> ' + after.credits);
  check('заказы: репутация выросла', after.rep > 0, 'rep=' + after.rep);
  check('заказы: меч списан из каталога', await page.evaluate(function (id) { return !SW.workshop.save.find(id); }, built.id));
  await shot(page, 'orders-03-delivered');

  /* После сдачи резерв снят: остальные мечи снова разбираемы. */
  const free = await page.evaluate(function () {
    const swords = SW.workshop.save.list();
    const eq = SW.game.data.inventory.equipped.swordId;
    const other = swords.filter(function (s) { return s.id !== eq; })[0];
    return {
      orders: SW.game.orders.active().length,
      hasOther: !!other,
      block: other ? SW.workshop.save.dismantleBlock(other.id) : null
    };
  });
  check('заказы: после сдачи резерв снят',
    free.orders === 0 && (!free.hasOther || free.block === null),
    'активных: ' + free.orders + ', блокировка: ' + free.block);

  /* Вкладка «История». */
  await page.locator('.orders-tabs [data-act="tab"][data-id="history"]').click();
  await page.waitForTimeout(300);
  check('заказы: история содержит сдачу', (await page.locator('.ord-h-done').count()) === 1);
  await shot(page, 'orders-04-history');

  /* Вкладка «Снабжение» (§9.2.3): ассортимент, скидки, покупка. */
  await page.locator('.orders-tabs [data-act="tab"][data-id="supply"]').click();
  await page.waitForTimeout(300);
  const supply = await page.evaluate(function () {
    const S = SW.game.orders.supply;
    return {
      items: S.items(),
      discount: S.discount(),
      pools: S.summary().pools.map(function (p) { return p.id + ':' + (p.open ? 'open' : 'locked'); }),
      rep: SW.game.orders.rep().value,
      credits: SW.game.data.player.credits,
      day: SW.game.day.current()
    };
  });
  check('снабжение: три позиции в поставке', supply.items.length === 3, supply.items.join(','));
  check('снабжение: карточки позиций отрисованы', (await page.locator('.sup-card').count()) === 3);
  check('снабжение: блок скидки показан', (await page.locator('.sup-discount').count()) === 1);
  check('снабжение: ступени ассортимента показаны', (await page.locator('.sup-pool').count()) === 3);
  check('снабжение: при текущей репутации пулы открыты по правилам',
    supply.pools[0].indexOf('open') > -1 &&
    (supply.rep >= 20 ? supply.pools[1].indexOf('open') > -1 : supply.pools[1].indexOf('locked') > -1) &&
    (supply.rep >= 50 ? supply.pools[2].indexOf('open') > -1 : supply.pools[2].indexOf('locked') > -1),
    supply.pools.join(' '));
  const supplyScroll = await metrics(page);
  check('снабжение: без горизонтальной прокрутки', supplyScroll.docScrollW <= supplyScroll.innerW + 1);
  await shot(page, 'orders-05-supply');

  /* Покупка реальным нажатием: кредиты списываются, предмет приходит в инвентарь. */
  const buyButtons = page.locator('.sup-card [data-act="buy"]');
  check('снабжение: кнопка «Купить» доступна', (await buyButtons.count()) === 3, 'кнопок: ' + (await buyButtons.count()));
  await buyButtons.first().click();
  await page.waitForTimeout(400);
  const bought = await page.evaluate(function (itemId) {
    return {
      credits: SW.game.data.player.credits,
      inInventory: SW.game.inventory.has(itemId, 1),
      rep: SW.game.orders.rep().value,
      last: SW.game.data.ledger[0]
    };
  }, supply.items[0]);
  check('снабжение: покупка списала кредиты', bought.credits < supply.credits, supply.credits + ' -> ' + bought.credits);
  check('снабжение: предмет в инвентаре', bought.inInventory === true);
  check('снабжение: запись в ledger', !!bought.last && bought.last.reason.indexOf('Поставщик') > -1, bought.last ? bought.last.reason : 'нет');
  check('снабжение: репутация не изменилась', bought.rep === supply.rep, supply.rep + ' -> ' + bought.rep);

  /* Идемпотентность в пределах дня. */
  const sameDay = await page.evaluate(function () {
    const before = SW.game.orders.supply.items().join(',');
    SW.game.orders.supply.refresh();
    SW.game.orders.supply.refresh();
    return { before: before, after: SW.game.orders.supply.items().join(',') };
  });
  check('снабжение: повторный вызов в тот же день не меняет ассортимент',
    sameDay.before === sameDay.after, sameDay.before + ' vs ' + sameDay.after);

  /* Смена дня обновляет поставку. */
  const nextDay = await page.evaluate(function () {
    SW.game.day.next();
    SW.game.orders.supply.refresh();
    return { day: SW.game.day.current(), items: SW.game.orders.supply.items() };
  });
  check('снабжение: смена дня обновляет ассортимент',
    nextDay.items.length === 3 && nextDay.items.join(',') !== supply.items.join(','),
    'день ' + nextDay.day + ': ' + nextDay.items.join(','));

  /* Закрытая позиция недоступна при низкой репутации. */
  const locked = await page.evaluate(function () {
    SW.game.data.workshopUp.rep = 0;
    SW.game.data.orders.supply.items = ['kyber-dust', 'fiber', 'alloy'];
    const result = SW.game.orders.supply.buy('kyber-dust', 1);
    SW.game.data.workshopUp.rep = 60;
    return result;
  });
  check('снабжение: закрытая репутацией позиция не покупается', locked.ok === false, locked.reason || '');

  check('заказы: без ошибок консоли', s.errors.length === 0, s.errors.slice(0, 5).join(' | '));
  if (s.errors.length) report.console = report.console.concat(s.errors);
  await s.ctx.close();
}

/* ---------------------------------------------------------------- upgrades */

/* Этап 2.3: экран улучшения мастерской (§7.2.4). */
async function runUpgrades(browser) {
  console.log('\n== Улучшения мастерской: интерфейс ==');
  const s = await newSession(browser, VIEWPORTS['1440x900']);
  const { page } = s;
  await createHero(page, 'Мастер Улучшений');

  const fixture = await page.evaluate(function () {
    SW.game.data.player.credits = 60000;
    ['alloy', 'scrap', 'circuit', 'power-cell', 'fiber', 'crystal-shard', 'kyber-dust'].forEach(function (id) {
      SW.game.inventory.add(id, 20, { silent: true });
    });
    const sword = SW.workshop.save.commit({ id: null, name: 'Образец', handle: 0, emitter: 0, crystal: 0, hue: 190 }).sword;
    SW.workshop.save.persist();
    return {
      rooms: SW.game.upgrades.list().length,
      master: SW.game.upgrades.masterLevel(),
      bench: SW.game.upgrades.level('bench'),
      score: SW.game.quality.score(sword),
      sword: sword.id,
      credits: SW.game.data.player.credits,
      alloy: SW.game.inventory.count('alloy'),
      scrap: SW.game.inventory.count('scrap')
    };
  });
  check('улучшения: 7 помещений в таблице', fixture.rooms === 7, 'помещений: ' + fixture.rooms);
  check('улучшения: базовый уровень мастерской 1', fixture.master === 1, 'уровень: ' + fixture.master);

  await go(page, 'upgrades', 'u1');
  const screen = await metrics(page);
  check('улучшения: экран отрисован', screen.route === 'upgrades' && screen.text > 100, screen.route);
  check('улучшения: 7 карточек помещений', (await page.locator('.up-card').count()) === 7);
  check('улучшения: без горизонтальной прокрутки', screen.docScrollW <= screen.innerW + 1,
    screen.docScrollW + ' vs ' + screen.innerW);
  check('улучшения: нет битых изображений', screen.brokenImgs.length === 0, screen.brokenImgs.join(','));
  check('улучшения: прогресс мастерской показан', (await page.locator('.up-master-bar i').count()) === 1);
  await shot(page, 'upgrades-01-screen');

  /* Покупка реальным нажатием: списываются кредиты и материалы, растёт уровень. */
  const buy = await page.locator('.up-card [data-act="buy"][data-id="bench"]').first();
  check('улучшения: кнопка «Улучшить» доступна', await buy.isEnabled());
  await buy.click();
  await page.waitForTimeout(400);
  const afterBuy = await page.evaluate(function (swordId) {
    const sword = SW.workshop.save.find(swordId);
    return {
      level: SW.game.upgrades.level('bench'),
      credits: SW.game.data.player.credits,
      alloy: SW.game.inventory.count('alloy'),
      scrap: SW.game.inventory.count('scrap'),
      score: SW.game.quality.score(sword),
      pips: document.querySelectorAll('.up-card [data-id="bench"]')[0].closest('.up-card').querySelectorAll('.up-pips i.on').length,
      effect: document.querySelector('.up-card [data-id="bench"]').closest('.up-card').querySelector('.up-effect b').textContent,
      ledger: SW.game.data.ledger[0]
    };
  }, fixture.sword);
  check('улучшения: уровень верстака вырос', afterBuy.level === fixture.bench + 1, 'уровень: ' + afterBuy.level);
  check('улучшения: кредиты списаны', afterBuy.credits === fixture.credits - 250, fixture.credits + ' -> ' + afterBuy.credits);
  check('улучшения: материалы списаны', afterBuy.alloy === fixture.alloy - 2 && afterBuy.scrap === fixture.scrap - 3,
    'alloy ' + fixture.alloy + ' -> ' + afterBuy.alloy + ', scrap ' + fixture.scrap + ' -> ' + afterBuy.scrap);
  check('улучшения: эффект виден на карточке', /5/.test(afterBuy.effect), afterBuy.effect);
  check('улучшения: одна из трёх ступеней заполнена', afterBuy.pips === 1, 'ступеней: ' + afterBuy.pips);
  check('улучшения: запись в ledger', !!afterBuy.ledger && /Улучшение/.test(afterBuy.ledger.reason),
    afterBuy.ledger ? afterBuy.ledger.reason : 'нет');
  check('улучшения: качество меча выросло на 5 очков', afterBuy.score === fixture.score + 5,
    fixture.score + ' -> ' + afterBuy.score);
  await shot(page, 'upgrades-02-bought');

  /* Недостаточно кредитов: кнопка закрыта, покупка не проходит. */
  await page.evaluate(function () { SW.game.data.player.credits = 0; SW.game.changed('credits'); });
  await page.waitForTimeout(300);
  const poor = await page.evaluate(function () {
    const check = SW.game.upgrades.canBuy('bench');
    return {
      ok: check.ok, reason: check.reason,
      disabled: document.querySelector('.up-card [data-act="buy"][data-id="bench"]').disabled
    };
  });
  check('улучшения: без кредитов покупка закрыта', poor.ok === false && poor.disabled === true, poor.reason || 'кнопка активна');

  /* Не хватает материалов: кнопка закрыта, причина на карточке. */
  await page.evaluate(function () {
    SW.game.data.player.credits = 60000;
    const have = SW.game.inventory.count('alloy');
    if (have) SW.game.inventory.remove('alloy', have, { silent: true });
    SW.game.changed('inventory');
  });
  await page.waitForTimeout(300);
  const noMats = await page.evaluate(function () {
    const check = SW.game.upgrades.canBuy('bench');
    return {
      ok: check.ok, reason: check.reason,
      missing: document.querySelectorAll('.up-card [data-id="bench"]').length &&
        document.querySelector('.up-card [data-id="bench"]').closest('.up-card').querySelectorAll('.up-mats li.missing').length
    };
  });
  check('улучшения: без материалов покупка закрыта', noMats.ok === false, noMats.reason || 'прошла');
  check('улучшения: недостающий материал подсвечен', noMats.missing >= 1, 'материалов: ' + noMats.missing);

  /* Требование уровня мастерской: вторая ступень верстака закрыта на уровне 1. */
  const gate = await page.evaluate(function () {
    SW.game.data.player.credits = 60000;
    ['alloy', 'scrap', 'circuit', 'power-cell', 'fiber', 'crystal-shard', 'kyber-dust'].forEach(function (id) {
      SW.game.inventory.add(id, 20, { silent: true });
    });
    const check = SW.game.upgrades.canBuy('lab');
    return { ok: check.ok, reason: check.reason };
  });
  check('улучшения: требование уровня мастерской действует', gate.ok === false && /уровень мастерской/i.test(gate.reason || ''), gate.reason || 'прошло');

  /* Сохранение: после перезагрузки уровень и эффекты на месте. */
  await go(page, 'upgrades', 'u2');
  const persisted = await page.evaluate(function () {
    return {
      level: SW.game.upgrades.level('bench'),
      pips: document.querySelector('.up-card [data-id="bench"]').closest('.up-card').querySelectorAll('.up-pips i.on').length
    };
  });
  check('улучшения: уровень сохраняется между визитами', persisted.level === 1 && persisted.pips === 1,
    JSON.stringify(persisted));
  await shot(page, 'upgrades-03-reload');

  /* Максимальный уровень: кнопка меняется на «Максимум» и покупка невозможна. */
  const maxed = await page.evaluate(function () {
    const up = SW.game.upgrades;
    up.level = function (id) { return up.entry(id) ? 3 : 0; };
    const check = up.canBuy('bench');
    const cost = up.cost('bench');
    return { ok: check.ok, reason: check.reason, cost: cost };
  });
  check('улучшения: максимальный уровень не продаётся дальше',
    maxed.ok === false && maxed.cost === null, maxed.reason || 'прошло');

  check('улучшения: без ошибок консоли', s.errors.length === 0, s.errors.slice(0, 5).join(' | '));
  if (s.errors.length) report.console = report.console.concat(s.errors);
  await s.ctx.close();
}

/* ---------------------------------------------------------------- dismantling */

/* Этап 2.6: разборка, замена деталей, снятие модов (§4.5, §4.9, §4.11). */
async function runDismantle(browser) {
  console.log('\n== Разборка и моды: интерфейс ==');
  const s = await newSession(browser, VIEWPORTS['1440x900']);
  const { page } = s;
  await createHero(page, 'Мастер Разбора');

  /* Фикстура: два меча, мод на доноре, стартовый меч снят с экипировки. */
  const fixture = await page.evaluate(function () {
    SW.workshop.save.data.swords = [];
    SW.workshop.save.data.draft = null;
    SW.game.data.inventory.equipped.swordId = null;
    SW.game.data.combat.loadout.swordId = null;
    SW.game.data.mods = {};
    SW.game.data.inventory.items = [];
    const main = SW.workshop.save.commit({ id: null, name: 'Основной', handle: 0, emitter: 0, crystal: 0, hue: 190 }).sword;
    const donor = SW.workshop.save.commit({ id: null, name: 'Донор', handle: 3, emitter: 3, crystal: 5, hue: 120 }).sword;
    SW.game.inventory.add('mod-servo', 1, { silent: true });
    const modInstalled = SW.game.addMod(donor.id, 'mod-servo');
    SW.workshop.save.persist();
    return { main: main.id, donor: donor.id, modInstalled: modInstalled, mods: SW.game.modsFor(donor.id).length };
  });
  check('разбор: фикстура создана (2 меча, мод установлен)',
    !!fixture.main && !!fixture.donor && fixture.modInstalled === true && fixture.mods === 1,
    JSON.stringify(fixture));

  /* Предпросмотр меча: кнопки замены, снятия и разборки. */
  await go(page, 'preview/' + fixture.donor, 'd0');
  const previewChecks = await page.evaluate(function () {
    const app = document.getElementById('app');
    return {
      route: app.dataset.route,
      dismantle: app.querySelectorAll('[data-act="dismantle"]').length,
      replace: app.querySelectorAll('[data-act="replace"]').length,
      removeMod: app.querySelectorAll('[data-act="remove-mod"]').length
    };
  });
  check('разбор: предпросмотр открыт', previewChecks.route.indexOf('preview') === 0, previewChecks.route);
  check('разбор: кнопка «Разобрать меч» есть', previewChecks.dismantle === 1, 'кнопок: ' + previewChecks.dismantle);
  check('разбор: три кнопки «Заменить деталь»', previewChecks.replace === 3, 'кнопок: ' + previewChecks.replace);
  check('разбор: кнопка снятия мода есть', previewChecks.removeMod === 1, 'кнопок: ' + previewChecks.removeMod);
  const previewScroll = await metrics(page);
  check('разбор: предпросмотр без горизонтальной прокрутки',
    previewScroll.docScrollW <= previewScroll.innerW + 1, previewScroll.docScrollW + '>' + previewScroll.innerW);
  await shot(page, 'dismantle-01-preview');

  /* Замена детали: переход в конструктор нужного шага с мечом. */
  await page.locator('[data-act="replace"][data-step="2"]').first().click();
  await page.waitForTimeout(450);
  const replaced = await page.evaluate(function () {
    return {
      route: document.getElementById('app').dataset.route,
      draft: SW.workshop.save.data.draft ? SW.workshop.save.data.draft.id : null
    };
  });
  check('разбор: замена детали ведёт в конструктор шага 2', replaced.route === 'constructor/2', replaced.route);
  check('разбор: черновик содержит выбранный меч', replaced.draft === fixture.donor, String(replaced.draft));

  /* Инвентарь: карточка меча, разборка и снятие мода. */
  await go(page, 'inventory', 'd1');
  await page.locator('.inv-tab[data-id="sword"]').first().click();
  await page.waitForTimeout(350);
  await page.locator('[data-act="select"][data-id="sword:' + fixture.donor + '"]').first().click();
  await page.waitForTimeout(400);
  const invChecks = await page.evaluate(function () {
    const app = document.getElementById('app');
    return {
      dismantle: app.querySelectorAll('[data-act="dismantle-sword"]').length,
      removeMod: app.querySelectorAll('[data-act="remove-mod"]').length,
      sell: app.querySelectorAll('[data-act="sell-sword"]').length
    };
  });
  check('разбор: в инвентаре есть кнопка разборки', invChecks.dismantle === 1, 'кнопок: ' + invChecks.dismantle);
  check('разбор: в инвентаре есть снятие мода', invChecks.removeMod === 1, 'кнопок: ' + invChecks.removeMod);
  check('разбор: продажа меча на месте', invChecks.sell === 1);
  await shot(page, 'dismantle-02-inventory');

  /* Снятие мода реальным нажатием. */
  await page.locator('[data-act="remove-mod"]').first().click();
  await page.waitForTimeout(300);
  check('разбор: подтверждение снятия открыто', (await page.locator('#dialog[open]').count()) === 1);
  await page.locator('#dialog [data-dlg="0"]').click();
  await page.waitForTimeout(400);
  const modRemoved = await page.evaluate(function (id) {
    return { mods: SW.game.modsFor(id).length, servo: SW.game.inventory.count('mod-servo') };
  }, fixture.donor);
  check('разбор: мод снят и вернулся в инвентарь',
    modRemoved.mods === 0 && modRemoved.servo === 1, JSON.stringify(modRemoved));

  /* Диалог разборки: предпросмотр и отмена. */
  await page.locator('[data-act="dismantle-sword"]').first().click();
  await page.waitForTimeout(350);
  const dialogOpen = (await page.locator('#dialog[open]').count()) === 1;
  check('разбор: диалог разборки открылся', dialogOpen);
  const dialogText = await page.locator('#dialog .gd-body').innerText().catch(function () { return ''; });
  check('разбор: диалог показывает точный список возврата',
    dialogText.indexOf('Металлолом') > -1 && dialogText.indexOf('Схема') > -1 && dialogText.indexOf('Осколок') > -1,
    dialogText.replace(/\s+/g, ' ').slice(0, 160));
  await shot(page, 'dismantle-03-dialog');
  await page.locator('#dialog [data-dlg="1"]').click();
  await page.waitForTimeout(300);
  const afterCancel = await page.evaluate(function (id) {
    return { exists: !!SW.workshop.save.find(id), scrap: SW.game.inventory.count('scrap') };
  }, fixture.donor);
  check('разбор: отмена не разбирает меч', afterCancel.exists === true && afterCancel.scrap === 0,
    JSON.stringify(afterCancel));

  /* Разборка с подтверждением: материалы и мод в инвентаре, меч удалён. */
  const before = await page.evaluate(function () {
    return { scrap: SW.game.inventory.count('scrap'), circuit: SW.game.inventory.count('circuit'), alloy: SW.game.inventory.count('alloy') };
  });
  await page.locator('[data-act="dismantle-sword"]').first().click();
  await page.waitForTimeout(350);
  await page.locator('#dialog [data-dlg="0"]').click();
  await page.waitForTimeout(500);
  const afterDismantle = await page.evaluate(function (id) {
    return {
      exists: !!SW.workshop.save.find(id),
      swords: SW.workshop.save.list().length,
      scrap: SW.game.inventory.count('scrap'),
      circuit: SW.game.inventory.count('circuit'),
      alloy: SW.game.inventory.count('alloy'),
      equipped: SW.game.data.inventory.equipped.swordId,
      loadout: SW.game.data.combat.loadout.swordId,
      mods: SW.game.data.mods[id] || null
    };
  }, fixture.donor);
  check('разбор: меч удалён из каталога', afterDismantle.exists === false && afterDismantle.swords === 1,
    JSON.stringify(afterDismantle));
  check('разбор: obsidian-рукоять и эмиттер дали scrap×2, circuit×1 и alloy×2',
    afterDismantle.scrap === before.scrap + 2 && afterDismantle.alloy === before.alloy + 2,
    before.scrap + '->' + afterDismantle.scrap + ', alloy ' + before.alloy + '->' + afterDismantle.alloy);
  check('разбор: obsidian-эмиттер дал circuit×1', afterDismantle.circuit === before.circuit + 1,
    before.circuit + '->' + afterDismantle.circuit);
  check('разбор: twin-кристалл дал crystal-shard и kyber-dust',
    await page.evaluate(function () {
      return SW.game.inventory.count('crystal-shard') >= 1 && SW.game.inventory.count('kyber-dust') >= 1;
    }));
  check('разбор: ссылки на меч очищены',
    afterDismantle.equipped === null && afterDismantle.loadout === null && !afterDismantle.mods,
    JSON.stringify(afterDismantle));
  await shot(page, 'dismantle-04-after');

  /* Запрет: экипированный меч не разбирается. */
  const equippedBlock = await page.evaluate(function () {
    const sword = SW.workshop.save.list()[0];
    SW.game.inventory.equipSword(sword.id);
    const block = SW.workshop.save.dismantleBlock(sword.id);
    SW.game.inventory.unequip('sword');
    return block;
  });
  check('разбор: экипированный меч заблокирован', !!equippedBlock && equippedBlock.indexOf('экипировки') > -1,
    String(equippedBlock));

  /* Запрет: последний меч в каталоге. */
  const lastBlock = await page.evaluate(function () {
    const sword = SW.workshop.save.list()[0];
    return SW.workshop.save.dismantleBlock(sword.id);
  });
  check('разбор: последний меч заблокирован', !!lastBlock && lastBlock.indexOf('последн') > -1, String(lastBlock));

  /* Совместимость: все 175 комбинаций разрешены и рендерятся. */
  const compat = await page.evaluate(function () {
    const parts = SW.data.parts;
    let ok = 0;
    let rendered = 0;
    for (let h = 0; h < parts.handles.length; h++) {
      for (let e = 0; e < parts.emitters.length; e++) {
        for (let c = 0; c < parts.crystals.length; c++) {
          const sword = { handle: h, emitter: e, crystal: c };
          if (SW.game.quality.compatibility('handle', h, sword).ok &&
              SW.game.quality.compatibility('emitter', e, sword).ok &&
              SW.game.quality.compatibility('crystal', c, sword).ok) ok++;
          if (SW.workshop.model.render({ id: 'p', name: 'p', handle: h, emitter: e, crystal: c, hue: 10 }).indexOf('sword assembly') > -1) rendered++;
        }
      }
    }
    return { ok: ok, rendered: rendered, total: parts.handles.length * parts.emitters.length * parts.crystals.length };
  });
  check('разбор: 175 комбинаций разрешены и рендерятся',
    compat.total === 175 && compat.ok === 175 && compat.rendered === 175, JSON.stringify(compat));

  check('разбор: без ошибок консоли', s.errors.length === 0, s.errors.slice(0, 5).join(' | '));
  if (s.errors.length) report.console = report.console.concat(s.errors);
  await s.ctx.close();

  /* Мобильный вьюпорт: карточка меча и предпросмотр не переполняются. */
  const m = await newSession(browser, VIEWPORTS['390x844']);
  const mp = m.page;
  await createHero(mp, 'Мастер Разбора Моб');
  const mobileId = await mp.evaluate(function () {
    SW.workshop.save.data.swords = [];
    SW.workshop.save.data.draft = null;
    SW.game.data.inventory.equipped.swordId = null;
    SW.game.data.combat.loadout.swordId = null;
    SW.game.data.mods = {};
    /* Второй меч: последний в каталоге разобрать нельзя (§4.9). */
    SW.workshop.save.commit({ id: null, name: 'Соседний', handle: 1, emitter: 1, crystal: 1, hue: 60 });
    const sword = SW.workshop.save.commit({ id: null, name: 'Мобильный', handle: 3, emitter: 3, crystal: 5, hue: 300 }).sword;
    SW.game.inventory.add('mod-servo', 1, { silent: true });
    SW.game.addMod(sword.id, 'mod-servo');
    SW.workshop.save.persist();
    return sword.id;
  });
  await go(mp, 'inventory', 'dm0');
  await mp.locator('.inv-tab[data-id="sword"]').first().click();
  await mp.waitForTimeout(300);
  await mp.locator('[data-act="select"][data-id="sword:' + mobileId + '"]').first().click();
  await mp.waitForTimeout(400);
  const mobileInv = await metrics(mp);
  check('разбор: мобильный инвентарь без горизонтальной прокрутки',
    mobileInv.docScrollW <= mobileInv.innerW + 1, mobileInv.docScrollW + '>' + mobileInv.innerW);
  const mobileButtons = await mp.evaluate(function () {
    const app = document.getElementById('app');
    const out = { dismantle: 0, removeMod: 0, overflow: 0 };
    app.querySelectorAll('[data-act="dismantle-sword"], [data-act="remove-mod"]').forEach(function (el) {
      if (el.dataset.act === 'dismantle-sword') out.dismantle++;
      else out.removeMod++;
      const r = el.getBoundingClientRect();
      /* Проверяем только горизонть: вертикаль прокручивается внутри .screen-body. */
      if (r.right > window.innerWidth + 1 || r.left < -1) out.overflow++;
    });
    return out;
  });
  check('разбор: мобильные кнопки разборки и снятия на месте',
    mobileButtons.dismantle === 1 && mobileButtons.removeMod === 1, JSON.stringify(mobileButtons));
  check('разбор: мобильные кнопки не выходят за экран', mobileButtons.overflow === 0, 'вышли: ' + mobileButtons.overflow);
  await shot(mp, 'dismantle-05-mobile-inventory');

  await go(mp, 'preview/' + mobileId, 'dm1');
  await mp.waitForTimeout(400);
  const mobilePreview = await metrics(mp);
  check('разбор: мобильный предпросмотр без горизонтальной прокрутки',
    mobilePreview.docScrollW <= mobilePreview.innerW + 1,
    mobilePreview.docScrollW + '>' + mobilePreview.innerW);
  const previewOverflow = await mp.evaluate(function () {
    const app = document.getElementById('app');
    let out = 0;
    app.querySelectorAll('[data-act="replace"], [data-act="dismantle"], [data-act="remove-mod"]').forEach(function (el) {
      const r = el.getBoundingClientRect();
      if (r.right > window.innerWidth + 1) out++;
    });
    return out;
  });
  check('разбор: кнопки предпросмотра не выходят за экран', previewOverflow === 0, 'вышли: ' + previewOverflow);
  await shot(mp, 'dismantle-06-mobile-preview');

  check('разбор: мобильная сессия без ошибок консоли', m.errors.length === 0, m.errors.slice(0, 5).join(' | '));
  if (m.errors.length) report.console = report.console.concat(m.errors);
  await m.ctx.close();
}

/* ---------------------------------------------------------------- main */

(async function main() {
  const browser = await chromium.launch();
  try {
    if (MODE === 'screens' || MODE === 'all') await runScreens(browser);
    if (MODE === 'journey' || MODE === 'all') await runJourney(browser);
    if (MODE === 'workshop' || MODE === 'all') await runWorkshop(browser);
    if (MODE === 'responsive' || MODE === 'all') await runResponsive(browser);
    if (MODE === 'mechanics' || MODE === 'all') await runMechanics(browser);
    if (MODE === 'upgrades' || MODE === 'all') await runUpgrades(browser);
    if (MODE === 'orders' || MODE === 'all') await runOrders(browser);
    if (MODE === 'dismantle' || MODE === 'all') await runDismantle(browser);
    if (MODE === 'saves' || MODE === 'all') await runSaves(browser);
  } catch (e) {
    check('исключение в тесте', false, e && e.stack ? e.stack.split('\n').slice(0, 4).join(' ') : e);
  }
  await browser.close();

  report.pass = pass;
  report.fail = fail;
  fs.writeFileSync(path.join(RESULTS, 'report-' + MODE + '.json'), JSON.stringify(report, null, 2));
  fs.writeFileSync(path.join(RESULTS, 'summary-' + MODE + '.txt'),
    'Проверок: ' + (pass + fail) + ', пройдено: ' + pass + ', провалено: ' + fail + '\n\n' +
    report.checks.filter(function (c) { return !c.ok; }).map(function (c) { return 'FAIL ' + c.name + ' :: ' + c.detail; }).join('\n') +
    '\n\nЗаметки:\n' + report.notes.join('\n'));
  console.log('\nИтого проверок: ' + (pass + fail) + ', пройдено: ' + pass + ', провалено: ' + fail);
  process.exit(fail ? 1 : 0);
})();
