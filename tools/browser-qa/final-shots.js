'use strict';
/* Финальные скриншоты всех основных экранов (desktop 1920x1080 + mobile 390x844).
   Создаёт персонажа и пару мечей, заходит на каждый маршрут, для боя запускает
   real-time сессию и снимает её. Пишет manifest.json с метриками.
   Запуск: node tools/browser-qa/final-shots.js */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
try { require('./serve.js'); } catch (e) {}
const BASE = process.env.QA_BASE || 'http://127.0.0.1:4173/';
const OUT = path.join(__dirname, 'results', 'final-shots');

const VPS = [
  { id: 'desktop', w: 1920, h: 1080, mobile: false },
  { id: 'mobile', w: 390, h: 844, mobile: true }
];

const SCREENS = [
  { id: 'home', route: 'home', wait: 900 },
  { id: 'create', route: 'create', wait: 700 },
  { id: 'profile', route: 'profile', wait: 700 },
  { id: 'galaxy', route: 'galaxy', wait: 800 },
  { id: 'planet', route: 'planet/tython', wait: 900 },
  { id: 'inventory', route: 'inventory', wait: 800 },
  { id: 'craft', route: 'craft', wait: 800 },
  { id: 'skills', route: 'skills', wait: 800 },
  { id: 'quests', route: 'quests', wait: 700 },
  { id: 'achievements', route: 'achievements', wait: 800 },
  { id: 'collections', route: 'collections', wait: 700 },
  { id: 'settings', route: 'settings', wait: 700 },
  { id: 'dialogue', route: 'dialogue/master-vehn', wait: 800 },
  { id: 'shop', route: 'shop/trader-mira', wait: 800 },
  { id: 'upgrades', route: 'upgrades', wait: 800 },
  { id: 'orders', route: 'orders', wait: 800 },
  { id: 'catalog', route: 'catalog', wait: 900 },
  { id: 'constructor', route: 'constructor/1', wait: 900 },
  { id: 'preview', route: 'preview/editor', wait: 900 },
  { id: 'battle', route: 'battle/raider', wait: 2500, battle: true }
];

(async function () {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const manifest = [];

  for (const vp of VPS) {
    const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, hasTouch: !!vp.mobile, isMobile: !!vp.mobile });
    const page = await ctx.newPage();
    const errors = [];
    page.on('console', function (m) { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    page.on('pageerror', function (e) { errors.push('pageerror: ' + e.message); });
    page.on('requestfailed', function (r) { errors.push('requestfailed: ' + r.url()); });
    page.on('response', function (r) { if (r.status() >= 400) errors.push('http ' + r.status() + ': ' + r.url()); });

    await page.goto(BASE + '?m=' + Date.now() + '#home', { waitUntil: 'load', timeout: 30000 });
    await page.waitForTimeout(400);
    await page.evaluate(function () {
      if (!window.SW.game.data) {
        window.SW.game.create({ name: 'Master Veran', race: 'human', spec: 'guardian', portrait: 'assets/game/portraits/portrait-human-1.webp', color: 190 });
      }
      const s = window.SW.workshop.save;
      while (s.list().length < 5) { const m = s.createStarter(); if (!m) break; s.duplicate(m.id); }
    });

    const dir = path.join(OUT, vp.id);
    fs.mkdirSync(dir, { recursive: true });

    for (const sc of SCREENS) {
      await page.evaluate(function (r) { window.SW.router.navigate(r); }, sc.route);
      await page.waitForTimeout(sc.wait);

      if (sc.battle) {
        /* Реальный бой: запускаем real-time сессию и даём ей разыграться. */
        const started = await page.evaluate(function () {
          const btn = document.querySelector('[data-act="fight"]') || document.querySelector('.arena-start');
          if (btn) { btn.click(); return 'click'; }
          if (window.SW.combatRealtime && window.SW.combatRealtime.start) {
            window.SW.combatRealtime.start('raider');
            return 'api';
          }
          return 'none';
        });
        await page.waitForTimeout(2500);
        await page.screenshot({ path: path.join(dir, sc.id + '.png'), fullPage: false });
        manifest.push({ vp: vp.id, screen: sc.id, route: sc.route, start: started, file: sc.id + '.png' });
        continue;
      }

      const file = sc.id + '.png';
      await page.screenshot({ path: path.join(dir, file), fullPage: false });
      const metrics = await page.evaluate(function () {
        const app = document.getElementById('app');
        const body = document.querySelector('.screen-body');
        return {
          route: app ? app.dataset.route : null,
          scrollW: document.documentElement.scrollWidth,
          innerW: window.innerWidth,
          bodyScroll: body ? { sh: body.scrollHeight, ch: body.clientHeight } : null
        };
      });
      manifest.push({ vp: vp.id, screen: sc.id, route: sc.route, file: file, metrics: metrics });
    }

    if (errors.length) manifest.push({ vp: vp.id, errors: errors.slice(0, 10) });
    await ctx.close();
  }

  fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2));
  console.log('shots written to ' + OUT);
  await browser.close();
  process.exit(0);
})();
