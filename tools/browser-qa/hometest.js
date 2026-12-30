'use strict';
/* Проверка нового главного экрана. */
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

  await page.goto(BASE + '?hometest=0#create', { waitUntil: 'load' });
  await page.waitForTimeout(400);
  await page.fill('#hero-name', 'ХабТест');
  await page.click('[data-act="start"]');
  await page.waitForTimeout(700);
  if (await page.locator('#dialog[open]').count()) { await page.click('#dialog [data-dlg="0"]'); await page.waitForTimeout(400); }

  await page.goto(BASE + '?hometest=1#home', { waitUntil: 'load' });
  await page.waitForTimeout(600);

  const checks = await page.evaluate(() => {
    const q = s => document.querySelector(s);
    const qa = s => document.querySelectorAll(s);
    return {
      hero: !!q('.hub-hero'),
      heroArt: q('.hub-hero') ? q('.hub-hero').style.getPropertyValue('--hub-art') : '',
      portrait: q('.hub-portrait img') ? q('.hub-portrait img').getAttribute('src') : '',
      portraitOk: q('.hub-portrait img') ? q('.hub-portrait img').naturalWidth > 0 : false,
      quest: !!q('.hub-hero-quest'),
      questName: q('.hub-quest-name') ? q('.hub-quest-name').textContent : '',
      quickBtns: qa('.hub-quick-btn').length,
      swordPanel: !!q('.hub-sword-row'),
      swordName: q('.hub-sword-name') ? q('.hub-sword-name').textContent : '',
      swordStats: qa('.hub-sword-stats span').length,
      wsRows: qa('.hub-ws-row').length,
      notices: qa('.hub-notice').length,
      oldGrid: qa('.hub-section-card').length,
      oldLocations: qa('.hub-location-card').length,
      oldAchievements: qa('.hub-achievement').length,
      text: document.body.innerText.length
    };
  });
  console.log(JSON.stringify(checks, null, 2));

  // Скриншот для отчёта.
  await page.screenshot({ path: 'tools/browser-qa/shots/rework-home-desktop.png', fullPage: false });

  // Мобильный вид.
  const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const mpage = await mctx.newPage();
  await mpage.goto(BASE + '?hometestm=0#create', { waitUntil: 'load' });
  await mpage.waitForTimeout(400);
  await mpage.fill('#hero-name', 'МобТест');
  await mpage.click('[data-act="start"]');
  await mpage.waitForTimeout(700);
  if (await mpage.locator('#dialog[open]').count()) { await mpage.click('#dialog [data-dlg="0"]'); await mpage.waitForTimeout(400); }
  await mpage.goto(BASE + '?hometestm=1#home', { waitUntil: 'load' });
  await mpage.waitForTimeout(600);
  const mChecks = await mpage.evaluate(() => ({
    hero: !!document.querySelector('.hub-hero'),
    quick: document.querySelectorAll('.hub-quick-btn').length,
    hScroll: document.documentElement.scrollWidth > window.innerWidth + 1
  }));
  console.log('mobile:', JSON.stringify(mChecks));
  await mpage.screenshot({ path: 'tools/browser-qa/shots/rework-home-mobile.png' });

  console.log('\nОшибки:', errors.length ? errors.join(' | ') : 'нет');
  await browser.close();
  process.exit(0);
})().catch(e => { console.error(e); process.exit(2); });