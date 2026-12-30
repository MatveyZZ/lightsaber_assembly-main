'use strict';
/* Полный аудит графических ресурсов SABER WORKSHOP в реальном браузере.
 *
 * Проверяет три слоя:
 *   1. <img> на каждом маршруте (complete + naturalWidth > 0).
 *   2. CSS background-image каждого элемента на каждом маршруте
 *      (fetch + декодирование через Image, обычная проверка img их не видит).
 *   3. Динамические источники: все пути, которые формируют UI.portrait /
 *      enemySprite / planetIcon / locationArt / itemIcon, данные мира,
 *      детали конструктора, а также КАЖДЫЙ файл на диске (валидность WebP).
 *
 * Запуск: node tools/browser-qa/image-audit.js
 */

try { require('./serve.js'); } catch (e) { console.log('server:', e.message); }

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = process.env.QA_BASE || 'http://127.0.0.1:4173/';
const ROOT = path.resolve(__dirname, '..', '..');
const RESULTS = path.join(__dirname, 'results');
fs.mkdirSync(RESULTS, { recursive: true });

let pass = 0;
let fail = 0;
const problems = [];

function check(name, ok, detail) {
  if (ok) pass++;
  else { fail++; problems.push(name + (detail ? ' — ' + detail : '')); }
  console.log((ok ? '  ok   ' : '  FAIL ') + name + (ok || !detail ? '' : ' — ' + String(detail).slice(0, 300)));
}

function note(text) { console.log('  ..   ' + text); }

/* Рекурсивный список всех файлов под assets/ с изображениями. */
function listImageFiles(dir, out) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) listImageFiles(full, out);
    else if (/\.(webp|png|jpe?g)$/i.test(entry.name)) out.push(path.relative(ROOT, full).replace(/\\/g, '/'));
  }
  return out;
}

const ROUTES_HERO = [
  'home', 'profile', 'galaxy', 'planet/tython', 'planet/dantooine', 'planet/nar-shaddaa',
  'planet/ilum', 'planet/korriban', 'planet/citadel',
  'inventory', 'craft', 'skills', 'quests', 'achievements', 'collections', 'codex',
  'settings', 'orders', 'upgrades', 'ship', 'crew', 'activities', 'guide',
  'dialogue/master-vehn', 'shop/trader-mira', 'catalog', 'constructor/1',
  'constructor/2', 'constructor/3', 'constructor/4', 'preview/editor',
  'battle/raider', 'dungeon/tython-temple'
];

async function collectImages(page) {
  return page.evaluate(async function () {
    const found = [];
    /* 1. <img> элементы. */
    document.querySelectorAll('img').forEach(function (img) {
      found.push({ kind: 'img', url: img.currentSrc || img.src, el: img.className || img.tagName });
    });
    /* 2. CSS background-image всех элементов (включая псевдо-слои через данные). */
    const urls = {};
    document.querySelectorAll('body, body *').forEach(function (el) {
      const bg = getComputedStyle(el).backgroundImage;
      if (!bg || bg === 'none') return;
      const re = /url\((["']?)(.*?)\1\)/g;
      let m;
      while ((m = re.exec(bg))) {
        if (!m[2] || m[2].indexOf('data:') === 0) continue;
        try { urls[new URL(m[2], location.href).href] = true; } catch (e) { /* ignore */ }
      }
    });
    Object.keys(urls).forEach(function (u) { found.push({ kind: 'css-bg', url: u, el: '' }); });
    return found;
  });
}

async function verifyUrls(page, found) {
  /* Декодируем каждый уникальный URL в браузере: ловит и 404, и битые файлы. */
  const unique = {};
  found.forEach(function (f) {
    if (!unique[f.url]) unique[f.url] = { kind: f.kind, els: [] };
    unique[f.url].kind = unique[f.url].kind === 'img' ? 'img' : f.kind;
    if (f.el) unique[f.url].els.push(f.el);
  });
  const results = await page.evaluate(async function (list) {
    function load(url) {
      return new Promise(function (resolve) {
        const img = new Image();
        const done = function (ok, why) { resolve({ url: url, ok: ok, why: why || '' }); };
        img.onload = function () { done(img.naturalWidth > 0 && img.naturalHeight > 0, img.naturalWidth ? '' : 'нулевой размер'); };
        img.onerror = function () { done(false, 'ошибка загрузки/декодирования'); };
        img.src = url;
        setTimeout(function () { done(false, 'таймаут'); }, 15000);
      });
    }
    const out = [];
    for (const url of list) out.push(await load(url));
    return out;
  }, Object.keys(unique));
  return results.map(function (r) {
    const meta = unique[r.url] || { kind: '?', els: [] };
    return { url: r.url, ok: r.ok, why: r.why, kind: meta.kind, els: meta.els.slice(0, 3) };
  });
}

async function main() {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const netErrors = [];
  page.on('response', function (r) {
    if (r.status() >= 400 && /\.(webp|png|jpe?g|css|js|ttf)/i.test(r.url())) netErrors.push(r.status() + ' ' + r.url());
  });

  /* Создание персонажа, чтобы маршруты открывались полным набором контента. */
  await page.goto(BASE + '?ia=0#create', { waitUntil: 'load' });
  await page.waitForTimeout(400);
  if (await page.locator('#hero-name').count()) {
    await page.fill('#hero-name', 'Аудит Картинок');
    await page.click('[data-act="start"]');
    await page.waitForTimeout(700);
    if (await page.locator('#dialog[open]').count()) {
      await page.click('#dialog [data-dlg="0"]');
      await page.waitForTimeout(400);
    }
  }

  /* --- Слой 1+2: маршруты, img и CSS-фоны --- */
  console.log('\n== Маршруты: <img> и CSS background-image ==');
  const allRouteImages = {};
  for (const route of ROUTES_HERO) {
    await page.goto(BASE + '?ia=' + encodeURIComponent(route) + '#' + route, { waitUntil: 'load' });
    await page.waitForTimeout(500);
    const found = await collectImages(page);
    const results = await verifyUrls(page, found);
    const bad = results.filter(function (r) { return !r.ok; });
    allRouteImages[route] = { total: results.length, bad: bad };
    check('[route] ' + route + ': изображения загружены (' + results.length + ' уник.)',
      bad.length === 0, bad.map(function (b) { return b.url + ' (' + b.why + ')'; }).join(' | '));
  }

  /* --- Слой 3а: динамические источники из игровых данных --- */
  console.log('\n== Динамические источники (UI.* + данные мира) ==');
  await page.goto(BASE + '?ia=dynamic#home', { waitUntil: 'load' });
  await page.waitForTimeout(500);
  const dynamic = await page.evaluate(function () {
    const list = [];
    const add = function (url, source) { if (url) list.push({ url: url, source: source }); };
    const W = SW.data.world;
    W.enemies.forEach(function (e) { add(SW.ui.enemySprite(e.id), 'enemySprite:' + e.id); });
    W.planets.forEach(function (p) { add(SW.ui.planetIcon(p.id), 'planetIcon:' + p.id); });
    W.locations.forEach(function (l) { add(SW.ui.locationArt(l), 'locationArt:' + l.id); });
    W.npcs.forEach(function (n) { add(n.portrait, 'npc:' + n.id); });
    (W.planets || []).forEach(function (p) { if (p.art) add(p.art, 'planetArt:' + p.id); });
    SW.data.items.list.forEach(function (it) { add(SW.ui.itemIcon(it), 'itemIcon:' + it.id); });
    const P = SW.data.parts;
    P.handles.forEach(function (h) { add(h.src, 'handle:' + h.id); });
    P.emitters.forEach(function (e) { add(e.src, 'emitter:' + e.id); });
    P.crystals.forEach(function (c) { add(c.src, 'crystal:' + c.id); });
    add(SW.ui.portrait(null), 'portrait:default');
    add(SW.ui.portrait(SW.game.data ? SW.game.data.player : null), 'portrait:player');
    /* Фоны маршрутов из game.css. */
    ['hub', 'create', 'galaxy', 'inventory', 'craft', 'skills', 'quests', 'achievements',
      'collections', 'settings', 'dialogue', 'shop', 'arena',
      'planet-tython', 'planet-dantooine', 'planet-nar-shaddaa', 'planet-ilum',
      'planet-korriban', 'planet-citadel'].forEach(function (b) {
      add('assets/game/bg/' + b + '.webp', 'bg:' + b);
    });
    return list;
  });
  const dynResults = await verifyUrls(page, dynamic.map(function (d) { return { kind: 'dyn', url: new URL(d.url, BASE).href, el: d.source }; }));
  const dynBad = dynResults.filter(function (r) { return !r.ok; });
  check('[dynamic] все динамические пути (' + dynResults.length + ') декодируются',
    dynBad.length === 0, dynBad.map(function (b) { return b.els[0] + ':' + b.url + ' (' + b.why + ')'; }).join(' | '));

  /* --- Слой 3б: валидность каждого файла на диске --- */
  console.log('\n== Файлы на диске: декодирование каждого изображения ==');
  const files = listImageFiles(path.join(ROOT, 'assets'), []);
  const fileResults = await page.evaluate(async function (list) {
    function load(url) {
      return new Promise(function (resolve) {
        const img = new Image();
        img.onload = function () { resolve({ url: url, ok: img.naturalWidth > 0, w: img.naturalWidth, h: img.naturalHeight }); };
        img.onerror = function () { resolve({ url: url, ok: false, w: 0, h: 0 }); };
        img.src = url;
        setTimeout(function () { resolve({ url: url, ok: false, w: 0, h: 0, timeout: true }); }, 15000);
      });
    }
    const out = [];
    /* Пакетами по 24, чтобы не создавать сотни одновременных запросов. */
    for (let i = 0; i < list.length; i += 24) {
      const batch = list.slice(i, i + 24);
      const res = await Promise.all(batch.map(load));
      out.push.apply(out, res);
    }
    return out;
  }, files.map(function (f) { return BASE + f; }));
  const fileBad = fileResults.filter(function (r) { return !r.ok; });
  const zero = fileResults.filter(function (r) { return r.ok && (r.w === 0 || r.h === 0); });
  check('[disk] все файлы (' + fileResults.length + ') декодируются браузером',
    fileBad.length === 0, fileBad.map(function (b) { return b.url; }).join(' | '));
  check('[disk] нет изображений нулевого размера', zero.length === 0, zero.map(function (b) { return b.url; }).join(' | '));

  /* --- Сетевые ошибки за весь прогон --- */
  check('[network] нет 4xx/5xx на ресурсах за прогон', netErrors.length === 0, netErrors.slice(0, 8).join(' | '));

  /* --- Отчёт --- */
  let routeImgs = 0;
  let routeBad = 0;
  Object.keys(allRouteImages).forEach(function (r) {
    routeImgs += allRouteImages[r].total;
    routeBad += allRouteImages[r].bad.length;
  });
  const report = {
    when: new Date().toISOString(),
    routes: Object.keys(allRouteImages).length,
    routeImagesUnique: routeImgs,
    routeImagesBroken: routeBad,
    dynamicChecked: dynResults.length,
    dynamicBroken: dynBad.length,
    filesChecked: fileResults.length,
    filesBroken: fileBad.length,
    problems: problems
  };
  fs.writeFileSync(path.join(RESULTS, 'image-audit.json'), JSON.stringify(report, null, 2));
  console.log('\nМаршрутов: ' + report.routes + ' | изображений на маршрутах (уник.): ' + routeImgs +
    ' | битых: ' + routeBad + ' | динамических: ' + dynResults.length + ' (битых ' + dynBad.length + ')' +
    ' | файлов на диске: ' + fileResults.length + ' (битых ' + fileBad.length + ')');
  console.log('Итого проверок: ' + (pass + fail) + ', пройдено: ' + pass + ', провалено: ' + fail);
  console.log('Отчёт: tools/browser-qa/results/image-audit.json');

  await browser.close();
  process.exit(fail ? 1 : 0);
}

main().catch(function (e) { console.error(e); process.exit(2); });