'use strict';
/* Реальная проверка real-time боя SABER WORKSHOP в браузере.
 *
 * В отличие от qa.js (который намеренно отключает realtime и проверяет
 * резервный пошаговый контур), этот инструмент гоняет НАСТОЯЩИЙ боевой цикл:
 * canvas, requestAnimationFrame, ввод указателя, стойки, блок, способности,
 * паузу, фазы босса, групповой бой, награды и корректную остановку цикла.
 *
 * Запуск: node tools/browser-qa/realtime-combat-qa.js
 */

try { require('./serve.js'); } catch (e) { console.log('server:', e.message); }

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = process.env.QA_BASE || 'http://127.0.0.1:4173/';
const RESULTS = path.join(__dirname, 'results');
const SHOTS = path.join(__dirname, 'shots');
fs.mkdirSync(RESULTS, { recursive: true });
fs.mkdirSync(SHOTS, { recursive: true });

let pass = 0;
let fail = 0;

function check(name, ok, detail) {
  if (ok) pass++;
  else fail++;
  console.log((ok ? '  ok   ' : '  FAIL ') + name + (ok || detail == null ? '' : ' — ' + String(detail).slice(0, 300)));
}

function note(text) { console.log('  ..   ' + text); }

function attach(page) {
  const bucket = [];
  page.on('console', function (m) { if (m.type() === 'error') bucket.push('console: ' + m.text()); });
  page.on('pageerror', function (e) { bucket.push('pageerror: ' + e.message); });
  return bucket;
}

async function go(page, route) {
  await page.goto(BASE + '?rt=' + Date.now() + '#' + route, { waitUntil: 'load', timeout: 30000 });
  await page.waitForTimeout(350);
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
}

/* Даем герою набор способностей, чтобы проверить их реальное применение. */
async function grantAbilities(page) {
  await page.evaluate(function () {
    SW.game.data.progression.abilities = ['power-strike', 'quick-strike', 'force-push', 'heal'];
    SW.game.save.schedule();
  });
}

/* Координаты центра арены в клиентских координатах canvas (с учётом letterbox). */
async function arenaToClient(page, ax, ay) {
  return page.evaluate(function (pt) {
    const canvas = document.querySelector('.arena-canvas');
    const rect = canvas.getBoundingClientRect();
    const P = SW.combatPhysics;
    const scale = Math.min(rect.width / P.ARENA_W, rect.height / P.ARENA_H);
    const ox = (rect.width - P.ARENA_W * scale) / 2;
    const oy = (rect.height - P.ARENA_H * scale) / 2;
    return { x: rect.left + ox + pt.x * scale, y: rect.top + oy + pt.y * scale };
  }, { x: ax, y: ay });
}

async function main() {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errors = attach(page);

  await createHero(page, 'Боевой Тест');
  await grantAbilities(page);

  /* ============================================================ 1. Арена */
  console.log('\n== Real-time арена: запуск и цикл ==');
  await go(page, 'battle/training-droid');
  await page.waitForTimeout(500);

  const arena = await page.evaluate(function () {
    return {
      route: document.getElementById('app').dataset.route,
      arenaScreen: !!document.querySelector('.arena-screen'),
      legacy: !!document.querySelector('.battle-screen'),
      canvas: !!document.querySelector('.arena-canvas'),
      running: SW.combat.realtime.isRunning(),
      realtimeEnabled: SW.combat.realtime.enabled !== false,
      turnBased: !!SW.combat.state
    };
  });
  check('бой: маршрут открыт в real-time режиме', arena.arenaScreen && !arena.legacy && arena.running, JSON.stringify(arena));
  check('бой: пошаговый резерв не активирован', !arena.turnBased, 'SW.combat.state не должен создаваться');

  /* Цикл rAF: время боя идёт, фаза intro сменяется duel. */
  const t0 = await page.evaluate(function () { return SW.combat.realtime.state().time; });
  await page.waitForTimeout(1400);
  const t1 = await page.evaluate(function () {
    const s = SW.combat.realtime.state();
    return { time: s.time, phase: s.phase };
  });
  check('бой: игровой цикл идёт (время растёт)', t1.time > t0 + 0.5, t0.toFixed(2) + ' -> ' + t1.time.toFixed(2));
  check('бой: фаза intro сменилась на duel', t1.phase === 'duel', t1.phase);

  /* ============================================================ 2. Управление указателем */
  console.log('\n== Управление клинком ==');
  const canvasBox = await page.locator('.arena-canvas').boundingBox();

  /* Наведение мыши без нажатия должно вести клинок (hover-управление). */
  const mid = await arenaToClient(page, 500, 300);
  await page.mouse.move(mid.x, mid.y);
  await page.waitForTimeout(250);
  const targetAfterHover = await page.evaluate(function () {
    const p = SW.combat.realtime.state().player;
    return { x: p.target.x, y: p.target.y };
  });
  check('управление: наведение мыши ведёт клинок без удержания кнопки',
    targetAfterHover.x > 350, JSON.stringify(targetAfterHover));

  /* Быстрые взмахи через тело противника — проверяем реальный урон клинком.
     Клинок подчиняется руке с инерцией, поэтому ведем курсор с steps. */
  const enemyPos = await page.evaluate(function () {
    const s = SW.combat.realtime.state();
    return { x: s.enemy.x, y: s.enemy.y - 100, hp: s.enemy.hp };
  });
  let damaged = false;
  for (let i = 0; i < 30 && !damaged; i++) {
    const sweepY = enemyPos.y + (i % 2 ? -50 : 50);
    const a = await arenaToClient(page, enemyPos.x - 130, sweepY);
    const b = await arenaToClient(page, enemyPos.x + 130, sweepY);
    await page.mouse.move(a.x, a.y, { steps: 3 });
    await page.waitForTimeout(90);
    await page.mouse.move(b.x, b.y, { steps: 3 });
    await page.waitForTimeout(90);
    const hp = await page.evaluate(function () { return SW.combat.realtime.state().enemy.hp; });
    if (hp < enemyPos.hp) damaged = true;
  }
  const hpAfterSwings = await page.evaluate(function () { return SW.combat.realtime.state().enemy.hp; });
  check('управление: взмахи клинком наносят реальный урон', damaged, 'hp ' + enemyPos.hp + ' -> ' + hpAfterSwings);

  /* Letterbox: координаты указателя мапятся точно, цель в пределах арены. */
  const corner = await arenaToClient(page, 1599, 899);
  await page.mouse.move(corner.x, corner.y);
  await page.waitForTimeout(200);
  const clamped = await page.evaluate(function () {
    const P = SW.combatPhysics;
    const p = SW.combat.realtime.state().player;
    return { x: p.target.x, y: p.target.y, w: P.ARENA_W, h: P.ARENA_H };
  });
  check('управление: letterbox мапит координаты в пределы арены',
    clamped.x <= clamped.w && clamped.y <= clamped.h && clamped.x > 0, JSON.stringify(clamped));

  /* ============================================================ 3. Стойки и блок */
  console.log('\n== Стойки и блок ==');
  /* Взмахи выше могли добить тренировочного дроида: стойки/блок/способности
     доступны только в фазе duel, поэтому при необходимости начинаем свежий бой
     (та же защита, что и в проверке паузы ниже). */
  {
    const ph = await page.evaluate(function () {
      const s = SW.combat.realtime.state();
      return s ? s.phase : null;
    });
    if (ph !== 'duel' && ph !== 'intro') {
      await go(page, 'battle/training-droid');
    }
    await page.waitForFunction(function () {
      const s = window.SW && SW.combat && SW.combat.realtime && SW.combat.realtime.state();
      return !!s && s.phase === 'duel';
    }, null, { timeout: 8000 });
  }
  await page.keyboard.press('KeyW');
  await page.waitForTimeout(200);
  let stance = await page.evaluate(function () { return SW.combat.realtime.state().stanceId; });
  check('стойки: клавиша W включает стойку защиты', stance === 'guard', stance);
  let activeBtn = await page.locator('.arena-stance.active').getAttribute('data-stance');
  check('стойки: HUD подсвечивает активную стойку', activeBtn === 'guard', activeBtn);

  await page.keyboard.press('KeyE');
  await page.waitForTimeout(200);
  stance = await page.evaluate(function () { return SW.combat.realtime.state().stanceId; });
  check('стойки: клавиша E переключает на Поток', stance === 'flow', stance);

  await page.keyboard.press('KeyQ');
  await page.waitForTimeout(200);
  stance = await page.evaluate(function () { return SW.combat.realtime.state().stanceId; });
  check('стойки: клавиша Q переключает на Атаку', stance === 'strike', stance);

  await page.keyboard.down('ShiftLeft');
  await page.waitForTimeout(150);
  const blockingOn = await page.evaluate(function () { return SW.combat.realtime.state().blocking; });
  await page.keyboard.up('ShiftLeft');
  await page.waitForTimeout(150);
  const blockingOff = await page.evaluate(function () { return SW.combat.realtime.state().blocking; });
  check('блок: Shift включает и выключает защиту', blockingOn === true && blockingOff === false,
    'on=' + blockingOn + ' off=' + blockingOff);

  /* ============================================================ 4. Способности */
  console.log('\n== Способности ==');
  const abilityBtns = await page.locator('.arena-ability').count();
  check('способности: панель отрисована', abilityBtns === 4, abilityBtns);
  const energyBefore = await page.evaluate(function () { return SW.combat.realtime.state().player.energy; });
  const readyBtn = page.locator('.arena-ability.ready').first();
  if (await readyBtn.count()) {
    await readyBtn.click();
    await page.waitForTimeout(700);
    const after = await page.evaluate(function () {
      const s = SW.combat.realtime.state();
      const cds = Object.keys(s.cooldowns).map(function (k) { return s.cooldowns[k]; });
      return { energy: s.player.energy, cooldowns: cds, used: s.abilitiesUsed };
    });
    check('способности: применение тратит энергию и ставит перезарядку',
      after.energy < energyBefore && after.cooldowns.some(function (c) { return c > 0; }),
      JSON.stringify({ before: energyBefore, after: after }));
  } else {
    check('способности: есть готовая способность', false, 'ни одна не ready');
  }

  /* ============================================================ 5. Пауза */
  console.log('\n== Пауза ==');
  /* Взмахи могли добить тренировочного дроида: для проверки паузы
     начинаем свежий бой. */
  const phaseNow = await page.evaluate(function () { return SW.combat.realtime.state().phase; });
  if (phaseNow !== 'duel' && phaseNow !== 'intro') {
    await go(page, 'battle/training-droid');
    await page.waitForTimeout(1300);
  }
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  const paused = await page.evaluate(function () {
    const s = SW.combat.realtime.state();
    return { phase: s.phase, time: s.time, overlay: !document.querySelector('.arena-overlay').hidden };
  });
  check('пауза: Escape ставит бой на паузу и показывает оверлей',
    paused.phase === 'paused' && paused.overlay, JSON.stringify(paused));
  await page.waitForTimeout(600);
  const frozen = await page.evaluate(function () { return SW.combat.realtime.state().time; });
  check('пауза: время боя заморожено', Math.abs(frozen - paused.time) < 0.05, paused.time + ' -> ' + frozen);
  await page.click('.arena-overlay [data-act="resume"]');
  await page.waitForTimeout(400);
  const resumed = await page.evaluate(function () { return SW.combat.realtime.state().phase; });
  check('пауза: снятие паузы возвращает бой', resumed === 'duel', resumed);

  /* Скриншот арены в бою. */
  await page.screenshot({ path: path.join(SHOTS, 'realtime-arena-1440x900.png') });

  /* ============================================================ 6. Победа и награды */
  console.log('\n== Победа, награды, остановка цикла ==');
  const beforeWin = await page.evaluate(function () {
    return { credits: SW.game.data.player.credits, xp: SW.game.data.progression.xp, wins: SW.game.data.combat.record.wins };
  });
  /* Добиваем противника через реальный цикл: обнуляем HP и ждём следующий step. */
  await page.evaluate(function () { SW.combat.realtime.state().enemy.hp = 0; });
  await page.waitForTimeout(800);
  const victory = await page.evaluate(function () {
    const s = SW.combat.realtime.state();
    return {
      phase: s.phase,
      settled: s.settled,
      rewards: s.rewards,
      overlay: document.querySelector('.arena-overlay:not([hidden])') ? document.querySelector('.arena-overlay').className : '',
      credits: SW.game.data.player.credits,
      xp: SW.game.data.progression.xp,
      wins: SW.game.data.combat.record.wins
    };
  });
  check('победа: фаза victory и оверлей результатов', victory.phase === 'victory' && victory.overlay.indexOf('victory') > -1, JSON.stringify({ phase: victory.phase, overlay: victory.overlay }));
  check('победа: награды начислены один раз',
    victory.credits > beforeWin.credits && victory.wins === beforeWin.wins + 1,
    JSON.stringify({ credits: [beforeWin.credits, victory.credits], wins: [beforeWin.wins, victory.wins] }));
  await page.waitForTimeout(1500);
  const noDouble = await page.evaluate(function () {
    return { credits: SW.game.data.player.credits, wins: SW.game.data.combat.record.wins };
  });
  check('победа: повторного начисления наград нет',
    noDouble.credits === victory.credits && noDouble.wins === victory.wins, JSON.stringify(noDouble));
  await page.screenshot({ path: path.join(SHOTS, 'realtime-victory-1440x900.png') });

  await page.click('.arena-overlay [data-act="continue"]');
  await page.waitForTimeout(700);
  const afterLeave = await page.evaluate(function () {
    return { route: document.getElementById('app').dataset.route, running: SW.combat.realtime.isRunning() };
  });
  check('победа: возврат на планету, цикл остановлен',
    afterLeave.route.indexOf('planet/') === 0 && !afterLeave.running, JSON.stringify(afterLeave));

  /* ============================================================ 7. Босс и фазы */
  console.log('\n== Босс: фазы ==');
  await go(page, 'battle/boss-inquisitor');
  await page.waitForTimeout(1300);
  const bossInfo = await page.evaluate(function () {
    const s = SW.combat.realtime.state();
    return { enemyId: s.enemyId, boss: s.def.boss, phases: (s.def.phases || []).length, hpMax: s.enemy.hpMax };
  });
  check('босс: бой с боссом запущен, фазы описаны', bossInfo.boss && bossInfo.phases >= 2, JSON.stringify(bossInfo));
  /* Просаживаем HP до порога первой фазы — цикл сам должен сменить фазу. */
  await page.evaluate(function () {
    const s = SW.combat.realtime.state();
    s.enemy.hp = Math.round(s.enemy.hpMax * ((s.def.phases[0] || { at: 0.66 }).at - 0.05));
  });
  await page.waitForTimeout(600);
  const phaseInfo = await page.evaluate(function () {
    const s = SW.combat.realtime.state();
    return {
      bossPhase: s.bossPhase,
      hudPhase: document.querySelector('[data-enemy-phase]') ? document.querySelector('[data-enemy-phase]').textContent : '',
      logHasPhase: s.log.some(function (l) { return l.text.indexOf('Фаза босса') > -1; })
    };
  });
  check('босс: переход фазы срабатывает в реальном цикле', phaseInfo.bossPhase >= 1, JSON.stringify(phaseInfo));
  check('босс: фаза показана в HUD и журнале', phaseInfo.hudPhase.indexOf('Фаза') > -1 && phaseInfo.logHasPhase, JSON.stringify(phaseInfo));
  await page.screenshot({ path: path.join(SHOTS, 'realtime-boss-1440x900.png') });

  /* Босса нельзя оставить через отступление. */
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  const fleeBtn = page.locator('.arena-overlay [data-act="flee"]');
  if (await fleeBtn.count()) {
    await fleeBtn.click();
    await page.waitForTimeout(300);
  }
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);

  /* ============================================================ 8. Групповой бой */
  console.log('\n== Групповой бой ==');
  /* Детерминированный групповой бой: headless-сессия с явной очередью.
     Очередь в RT.start — это «кого поставить после текущего», поэтому
     groupSize = 1 (текущий) + длина очереди. */
  const group = await page.evaluate(function () {
    const RT = SW.combat.realtime;
    RT.stop('qa-group-reset');
    const res = RT.start('raider', { headless: true, group: ['raider', 'scav-beast'] });
    if (!res.ok) return { ok: false, reason: res.reason };
    const s = RT.state();
    return {
      ok: true,
      first: { queue: s.queue.slice(), groupSize: RT.snapshot().groupSize, enemyId: s.enemyId }
    };
  });
  check('группа: очередь противников создана',
    group.ok && group.first.enemyId === 'raider' && group.first.groupSize === 2 && group.first.queue.length === 1,
    JSON.stringify(group));
  if (group.ok) {
    /* Убираем первого и ждём реального шага цикла. Headless-сессия не имеет
       своего rAF-цикла, поэтому продвигаем симуляцию явными шагами. */
    await page.evaluate(function () {
      const RT = SW.combat.realtime;
      const s = RT.state();
      s.enemy.hp = 0;
      for (let i = 0; i < 240 && RT.state() === s; i++) RT._step(1 / 120);
    });
    const group2 = await page.evaluate(function () {
      const RT = SW.combat.realtime;
      const s = RT.state();
      return {
        enemyId: s ? s.enemyId : null,
        defeated: s ? s.defeated : -1,
        phase: s ? s.phase : null,
        groupSize: RT.snapshot().groupSize
      };
    });
    check('группа: после победы выходит следующий противник',
      group2.defeated === 1 && group2.groupSize === 1 && group2.phase !== 'victory',
      JSON.stringify(group2));
    /* Побеждаем и второго: группа целиком пройдена. */
    await page.evaluate(function () {
      const RT = SW.combat.realtime;
      const s = RT.state();
      if (s) s.enemy.hp = 0;
      for (let i = 0; i < 240 && RT.state() === s; i++) RT._step(1 / 120);
    });
    const group3 = await page.evaluate(function () {
      const s = SW.combat.realtime.state();
      return { phase: s ? s.phase : null, defeated: s ? s.defeated : -1 };
    });
    check('группа: вся группа пройдена — фаза victory',
      group3.phase === 'victory' && group3.defeated === 2, JSON.stringify(group3));
    await page.evaluate(function () { SW.combat.realtime.stop('qa-group-done'); });
  }

  /* ============================================================ 9. Потеря фокуса вкладки */
  console.log('\n== Потеря фокуса вкладки ==');
  await go(page, 'battle/raider');
  await page.waitForTimeout(1300);
  const hidden = await page.evaluate(function () {
    Object.defineProperty(document, 'hidden', { configurable: true, get: function () { return true; } });
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: function () { return 'hidden'; } });
    document.dispatchEvent(new Event('visibilitychange'));
    return SW.combat.realtime.state().phase;
  });
  check('фокус: скрытие вкладки ставит бой на автопаузу', hidden === 'paused', hidden);
  await page.evaluate(function () {
    Object.defineProperty(document, 'hidden', { configurable: true, get: function () { return false; } });
    document.dispatchEvent(new Event('visibilitychange'));
    SW.combat.realtime.resume();
  });
  await page.waitForTimeout(300);
  const back = await page.evaluate(function () { return SW.combat.realtime.state().phase; });
  check('фокус: возврат возобновляет бой', back === 'duel', back);

  /* ============================================================ 10. Сенсорное управление */
  console.log('\n== Сенсорное управление ==');
  const touchCtx = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  const tPage = await touchCtx.newPage();
  const tErrors = attach(tPage);
  await createHero(tPage, 'Тач Боец');
  await go(tPage, 'battle/training-droid');
  await tPage.waitForTimeout(1300);
  const tCanvas = await tPage.locator('.arena-canvas').boundingBox();
  /* Касание: клинок должен следовать за пальцем. У CDP touchMove нет
     pointerType, поэтому input.js трактует такое движение как «не мышь»
     и игнорирует его без зажатого указателя. Реальный палец всегда идёт
     парой touchStart -> touchMove, поэтому жмём и ведём. */
  const tTarget0 = await tPage.evaluate(function () {
    const p = SW.combat.realtime.state().player;
    return { x: p.target.x, y: p.target.y };
  });
  const tBox = await tPage.locator('.arena-canvas').boundingBox();
  const px = tBox.x + tBox.width * 0.55;
  const py = tBox.y + tBox.height * 0.45;
  await tPage.mouse.move(px, py);
  await tPage.mouse.down();
  await tPage.waitForTimeout(120);
  await tPage.mouse.move(px + 60, py - 40, { steps: 4 });
  await tPage.waitForTimeout(200);
  const tTarget1 = await tPage.evaluate(function () {
    const p = SW.combat.realtime.state().player;
    return { x: p.target.x, y: p.target.y };
  });
  await tPage.mouse.up();
  const moved = Math.abs(tTarget1.x - tTarget0.x) + Math.abs(tTarget1.y - tTarget0.y);
  check('тач: зажатое касание ведёт клинок', moved > 20, JSON.stringify({ from: tTarget0, to: tTarget1 }));
  const touchAction = await tPage.evaluate(function () {
    return getComputedStyle(document.querySelector('.arena-canvas')).touchAction;
  });
  check('тач: touch-action не даёт странице скроллить во время боя', touchAction === 'none', touchAction);
  check('тач: без ошибок консоли', tErrors.length === 0, tErrors.slice(0, 4).join(' | '));
  await tPage.screenshot({ path: path.join(SHOTS, 'realtime-arena-844x390-touch.png') });
  await touchCtx.close();

  /* ============================================================ 11. Чистота */
  console.log('\n== Техническая чистота ==');
  check('чистота: без ошибок консоли за весь прогон', errors.length === 0, errors.slice(0, 6).join(' | '));
  const loopLeak = await page.evaluate(function () {
    /* После всех экспериментов не должно остаться запущенных сессий. */
    return SW.combat.realtime.isRunning();
  });
  note('сессия боя на момент финала активна: ' + loopLeak + ' (бой raider открыт последним)');

  const report = {
    when: new Date().toISOString(),
    checks: pass + fail,
    pass: pass,
    fail: fail,
    consoleErrors: errors
  };
  fs.writeFileSync(path.join(RESULTS, 'realtime-combat-qa.json'), JSON.stringify(report, null, 2));
  console.log('\nИтого проверок: ' + (pass + fail) + ', пройдено: ' + pass + ', провалено: ' + fail);
  console.log('Отчёт: tools/browser-qa/results/realtime-combat-qa.json');

  await browser.close();
  process.exit(fail ? 1 : 0);
}

main().catch(function (e) { console.error(e); process.exit(2); });