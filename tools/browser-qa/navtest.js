'use strict';
/* Быстрая проверка новой дока: категории, панели, переходы. */
try { require('./serve.js'); } catch (e) { console.log('server:', e.message); }
const { chromium } = require('playwright');
const BASE = process.env.QA_BASE || 'http://127.0.0.1:4173/';

(async function () {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

  await page.goto(BASE + '?navtest=0#home', { waitUntil: 'load' });
  await page.waitForTimeout(500);

  // Создаём персонажа.
  await page.goto(BASE + '?navtest=1#create', { waitUntil: 'load' });
  await page.waitForTimeout(400);
  await page.fill('#hero-name', 'НавТест');
  await page.click('[data-act="start"]');
  await page.waitForTimeout(700);
  if (await page.locator('#dialog[open]').count()) { await page.click('#dialog [data-dlg="0"]'); await page.waitForTimeout(400); }

  await page.goto(BASE + '?navtest=2#home', { waitUntil: 'load' });
  await page.waitForTimeout(500);

  // 1. Пять категорий видны.
  const cats = await page.locator('.dock-cat').count();
  console.log('категорий в доке:', cats, cats === 5 ? 'OK' : 'FAIL');

  // 2. Клик по категории открывает панель.
  await page.click('.dock-cat[data-cat="workshop"]');
  await page.waitForTimeout(300);
  const sheetItems = await page.locator('.dock-item').count();
  const sheetVisible = await page.locator('.dock-sheet').isVisible();
  console.log('панель мастерской:', sheetVisible, 'разделов:', sheetItems, sheetVisible && sheetItems === 6 ? 'OK' : 'FAIL');

  // 3. Переход из панели.
  await page.click('.dock-item[data-nav="orders"]');
  await page.waitForTimeout(500);
  const route = await page.evaluate(() => SW.router.parse());
  const sheetGone = (await page.locator('.dock-sheet').count()) === 0;
  console.log('переход в заказы:', route, route === 'orders' ? 'OK' : 'FAIL', '| панель закрыта:', sheetGone ? 'OK' : 'FAIL');

  // 4. Активная категория подсвечена.
  const activeCat = await page.evaluate(() => {
    const b = document.querySelector('.dock-cat.active');
    return b ? b.dataset.cat : null;
  });
  console.log('активная категория на orders:', activeCat, activeCat === 'workshop' ? 'OK' : 'FAIL');

  // 5. Журнал.
  await page.click('.dock-cat[data-cat="journal"]');
  await page.waitForTimeout(300);
  const journalItems = await page.locator('.dock-item').count();
  console.log('панель журнала:', journalItems === 5 ? 'OK' : 'FAIL', '(' + journalItems + ')');
  await page.click('.dock-item[data-nav="codex"]');
  await page.waitForTimeout(500);
  console.log('переход в кодекс:', await page.evaluate(() => SW.router.parse()));

  // 6. Мир: панель с планетой.
  await page.click('.dock-cat[data-cat="world"]');
  await page.waitForTimeout(300);
  const planetNav = await page.evaluate(() => {
    const b = document.querySelector('.dock-item[data-nav^="planet/"]');
    return b ? b.dataset.nav : null;
  });
  console.log('динамическая planetaв панели мира:', planetNav);
  await page.screenshot({ path: 'tools/browser-qa/shots/navtest-world-panel.png' });

  // 7. Система.
  await page.click('.dock-cat[data-cat="system"]');
  await page.waitForTimeout(300);
  await page.click('.dock-item[data-nav="settings"]');
  await page.waitForTimeout(500);
  console.log('переход в настройки:', await page.evaluate(() => SW.router.parse()));

  // 8. Мобильный вид.
  const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const mpage = await mctx.newPage();
  await mpage.goto(BASE + '?navtestm=0#home', { waitUntil: 'load' });
  await mpage.waitForTimeout(500);
  const mCats = await mpage.locator('.dock-cat').count();
  await mpage.click('.dock-cat[data-cat="character"]');
  await mpage.waitForTimeout(300);
  const mSheet = await mpage.locator('.dock-sheet').isVisible();
  const mItems = await mpage.locator('.dock-item').count();
  console.log('мобильный dock:', mCats === 5 ? 'OK' : 'FAIL', '| панель:', mSheet && mItems === 3 ? 'OK' : 'FAIL');
  await mpage.screenshot({ path: 'tools/browser-qa/shots/navtest-mobile.png' });

  // 9. Блокировка без персонажа.
  const lctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const lpage = await lctx.newPage();
  await lpage.goto(BASE + '?navtestl=0#home', { waitUntil: 'load' });
  await lpage.waitForTimeout(500);
  await lpage.click('.dock-cat[data-cat="workshop"]');
  await lpage.waitForTimeout(300);
  const lockedItems = await lpage.locator('.dock-item.locked').count();
  // В категории «Мастерская» 6 разделов; без персонажа заблокированы все.
  console.log('блокировки без персонажа:', lockedItems, lockedItems === 6 ? 'OK' : 'FAIL');

  console.log('\nОшибки консоли:', errors.length ? errors.join(' | ') : 'нет');
  await browser.close();
  process.exit(0);
})().catch(e => { console.error(e); process.exit(2); });