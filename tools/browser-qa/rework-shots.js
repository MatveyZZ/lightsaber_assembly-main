'use strict';
/* Скриншоты ключевых экранов для отчёта о переработке.
 * Запуск: node tools/browser-qa/rework-shots.js [tag]
 * Сохраняет в tools/browser-qa/shots/rework-<tag>-*.png */

try { require('./serve.js'); } catch (e) { console.log('server:', e.message); }

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = process.env.QA_BASE || 'http://127.0.0.1:4173/';
const SHOTS = path.join(__dirname, 'shots');
const TAG = process.argv[2] || 'cur';
fs.mkdirSync(SHOTS, { recursive: true });

/* Экраны: [route, имя файла] */
const SCREENS = [
  ['home', 'home'],
  ['profile', 'profile'],
  ['galaxy', 'galaxy'],
  ['planet/tython', 'planet'],
  ['inventory', 'inventory'],
  ['catalog', 'catalog'],
  ['constructor/1', 'constructor'],
  ['skills', 'skills'],
  ['quests', 'quests'],
  ['orders', 'orders'],
  ['ship', 'ship'],
  ['settings', 'settings'],
  ['crew', 'crew'],
  ['codex', 'codex'],
  ['activities', 'activities'],
  ['upgrades', 'upgrades'],
  ['craft', 'craft'],
  ['achievements', 'achievements'],
  ['collections', 'collections'],
  ['guide', 'guide'],
  ['create', 'create'],
  ['battle/raider', 'battle'],
  ['dungeon/tython-temple', 'dungeon'],
  ['dialogue/master-vehn', 'dialogue'],
  ['shop/trader-mira', 'shop']
];

async function main() {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();

  /* Персонаж для полного контента. */
  await page.goto(BASE + '?rs=0#create', { waitUntil: 'load' });
  await page.waitForTimeout(400);
  if (await page.locator('#hero-name').count()) {
    await page.fill('#hero-name', 'Ревьюер');
    await page.click('[data-act="start"]');
    await page.waitForTimeout(700);
    if (await page.locator('#dialog[open]').count()) {
      await page.click('#dialog [data-dlg="0"]');
      await page.waitForTimeout(400);
    }
  }

  const broken = [];
  for (const [route, name] of SCREENS) {
    await page.goto(BASE + '?rs=' + encodeURIComponent(route) + '#' + route, { waitUntil: 'load' });
    await page.waitForTimeout(600);
    /* Собираем битые картинки на экране. */
    const bad = await page.evaluate(function () {
      return Array.prototype.slice.call(document.querySelectorAll('img'))
        .filter(function (i) { return i.complete && i.naturalWidth === 0; })
        .map(function (i) { return i.getAttribute('src'); });
    });
    if (bad.length) broken.push(route + ': ' + bad.join(', '));
    await page.screenshot({ path: path.join(SHOTS, 'rework-' + TAG + '-' + name + '.png') });
    console.log('shot: ' + name + ' (' + route + ')' + (bad.length ? ' BROKEN: ' + bad.join(', ') : ''));
  }

  /* Мобильный вид. */
  const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const mpage = await mctx.newPage();
  await mpage.goto(BASE + '?rsm=0#home', { waitUntil: 'load' });
  await mpage.waitForTimeout(600);
  await mpage.screenshot({ path: path.join(SHOTS, 'rework-' + TAG + '-mobile-home.png') });
  await mpage.goto(BASE + '?rsm=1#galaxy', { waitUntil: 'load' });
  await mpage.waitForTimeout(600);
  await mpage.screenshot({ path: path.join(SHOTS, 'rework-' + TAG + '-mobile-galaxy.png') });
  await mctx.close();

  console.log('\nБитые изображения: ' + (broken.length ? '\n  ' + broken.join('\n  ') : 'нет'));
  await browser.close();
  process.exit(broken.length ? 1 : 0);
}

main().catch(function (e) { console.error(e); process.exit(2); });