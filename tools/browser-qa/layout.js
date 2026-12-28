'use strict';
/* Замер композиции: ширина сцены и мастерской на разных разрешениях. */
require('./serve.js');
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = 'http://127.0.0.1:4173/';
const SIZES = [[1920, 1080], [1440, 900], [1366, 768], [390, 844]];

(async () => {
  const browser = await chromium.launch();
  const out = [];
  for (const [w, h] of SIZES) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    const page = await ctx.newPage();
    await page.goto(BASE + '?m=' + Date.now() + '#home', { waitUntil: 'load' });
    await page.waitForTimeout(350);
    const home = await page.evaluate(() => {
      const app = document.getElementById('app');
      const s = app.querySelector('.screen');
      const r = s ? s.getBoundingClientRect() : { width: 0 };
      return { screen: Math.round(r.width), app: Math.round(app.getBoundingClientRect().width), vw: window.innerWidth };
    });
    await page.goto(BASE + '?m=' + Date.now() + '#constructor/1', { waitUntil: 'load' });
    await page.waitForTimeout(400);
    const shop = await page.evaluate(() => {
      const app = document.getElementById('app');
      const area = app.querySelector('.work-area');
      const tray = app.querySelector('.parts-tray');
      const bar = app.querySelector('.ws-bar');
      const model = app.querySelector('.work-area .assembly');
      const r = (el) => (el ? Math.round(el.getBoundingClientRect().width) : 0);
      const rh = (el) => (el ? Math.round(el.getBoundingClientRect().height) : 0);
      return {
        appW: r(app), appH: rh(app),
        areaW: r(area), areaH: rh(area),
        trayW: r(tray), trayH: rh(tray),
        barH: rh(bar), modelW: r(model),
        bg: getComputedStyle(app).backgroundImage.indexOf('workbench-hd') > -1
      };
    });
    out.push({ size: w + 'x' + h, home: home, workshop: shop });
    await ctx.close();
  }
  await browser.close();
  fs.writeFileSync(path.join(__dirname, 'results', 'layout.json'), JSON.stringify(out, null, 2));
  out.forEach(o => console.log(JSON.stringify(o)));
  process.exit(0);
})();
