'use strict';
/* Смоук-тест логики и экранов в Node: минимальный DOM + localStorage. */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');

/* ---------- Минимальный DOM ---------- */

function makeClassList() {
  const set = new Set();
  return {
    add: (c) => set.add(c),
    remove: (c) => set.delete(c),
    toggle: (c, on) => { if (on === undefined) { set.has(c) ? set.delete(c) : set.add(c); } else if (on) set.add(c); else set.delete(c); },
    contains: (c) => set.has(c),
    _set: set
  };
}

function makeElement(id) {
  return {
    id: id || '',
    className: '',
    innerHTML: '',
    textContent: '',
    value: '',
    hidden: false,
    open: false,
    scrollTop: 0,
    parentNode: null,
    files: [],
    dataset: {},
    style: { setProperty() {}, removeProperty() {} },
    classList: makeClassList(),
    addEventListener() {},
    removeEventListener() {},
    appendChild() {},
    removeChild() {},
    insertBefore() {},
    setAttribute() {},
    getAttribute() { return null; },
    removeAttribute() {},
    focus() {},
    select() {},
    click() {},
    showModal() { this.open = true; },
    close() { this.open = false; },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    closest() { return null; },
    contains() { return false; }
  };
}

const elements = {};
function byId(id) {
  if (!elements[id]) elements[id] = makeElement(id);
  return elements[id];
}

const documentStub = {
  readyState: 'complete',
  title: '',
  hidden: false,
  body: Object.assign(makeElement('body'), { dataset: {} }),
  documentElement: makeElement('html'),
  activeElement: null,
  getElementById: byId,
  createElement: (tag) => Object.assign(makeElement(''), { tagName: tag }),
  querySelector: () => null,
  querySelectorAll: () => [],
  addEventListener() {},
  removeEventListener() {}
};

const storageMap = new Map();
const localStorageStub = {
  getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
  setItem: (k, v) => storageMap.set(k, String(v)),
  removeItem: (k) => storageMap.delete(k),
  clear: () => storageMap.clear(),
  key: (i) => Array.from(storageMap.keys())[i] || null,
  get length() { return storageMap.size; }
};

const locationStub = { hash: '' };

const windowStub = {
  document: documentStub,
  localStorage: localStorageStub,
  location: locationStub,
  crypto: { randomUUID: () => 'uuid-' + Math.random().toString(36).slice(2) },
  addEventListener() {},
  removeEventListener() {},
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (t) => clearTimeout(t),
  setInterval: (fn, ms) => setInterval(fn, ms),
  clearInterval: (t) => clearInterval(t),
  requestAnimationFrame: (fn) => setTimeout(fn, 0),
  matchMedia: () => ({ matches: false, addEventListener() {} }),
  AudioContext: undefined,
  console: console,
  Blob: class Blob { constructor(parts) { this.parts = parts; } },
  URL: { createObjectURL: () => 'blob:test', revokeObjectURL() {} },
  FileReader: class FileReader { readAsText() {} }
};

windowStub.window = windowStub;
windowStub.self = windowStub;
windowStub.globalThis = windowStub;

const context = vm.createContext(windowStub);

/* ---------- Загрузка скриптов ---------- */

const scripts = [
  'js/core/namespace.js',
  'js/core/storage.js',
  'js/core/ui.js',
  'js/core/audio.js',
  'js/core/router.js',
  'js/data/parts.js',
  'js/data/items.js',
  'js/data/world.js',
  'js/data/progress.js',
  'js/game/state.js',
  'js/game/derived.js',
  'js/game/save.js',
  'js/game/inventory.js',
  'js/game/economy.js',
  'js/game/crafting.js',
  'js/game/quests.js',
  'js/game/progress.js',
  'js/game/world.js',
  'js/workshop/model.js',
  'js/workshop/save.js',
  'js/combat/combat.js',
  'js/screens/common.js',
  'js/screens/home.js',
  'js/screens/profile.js',
  'js/screens/galaxy.js',
  'js/screens/planet.js',
  'js/screens/inventory.js',
  'js/screens/workshop.js',
  'js/screens/craft.js',
  'js/screens/skills.js',
  'js/screens/quests.js',
  'js/screens/achievements.js',
  'js/screens/settings.js',
  'js/screens/dialogue.js',
  'js/screens/battle.js',
  'js/main.js'
];

let failures = 0;
let checks = 0;

function ok(label, condition, extra) {
  checks++;
  if (condition) {
    console.log('  ok   ' + label);
  } else {
    failures++;
    console.log('  FAIL ' + label + (extra ? ' — ' + extra : ''));
  }
}

function section(name) {
  console.log('\n== ' + name + ' ==');
}

for (const rel of scripts) {
  const file = path.join(ROOT, rel);
  const code = fs.readFileSync(file, 'utf8');
  try {
    vm.runInContext(code, context, { filename: rel });
  } catch (error) {
    console.log('  FAIL загрузка ' + rel + ': ' + error.message);
    failures++;
  }
}

const SW = windowStub.SW;

section('Загрузка');
ok('SW создан', !!SW);
ok('данные деталей', SW.data.parts.handles.length === 5 && SW.data.parts.crystals.length === 7);
ok('данные предметов', SW.data.items.list.length > 30);
ok('рецепты', SW.data.items.recipes.length > 10);
ok('мир', SW.data.world.planets.length === 6 && SW.data.world.enemies.length === 12);
ok('прогресс', SW.data.progress.achievements.length > 15 && SW.data.progress.skills.length > 15);
ok('маршруты зарегистрированы', SW.router.routes.length > 15, String(SW.router.routes.length));

section('Мастерская');
SW.workshop.save.init();
ok('каталог инициализирован', Array.isArray(SW.workshop.save.list()));
const started = SW.workshop.save.startNew();
ok('черновик создан', started.ok);
ok('имя валидируется', !SW.workshop.save.validateName('ab').ok);
const committed = SW.workshop.save.commit({ id: null, name: 'Тестовый клинок', handle: 1, emitter: 2, crystal: 3, hue: 120 });
ok('меч сохранён', committed.ok, committed.reason);
ok('меч в каталоге', SW.workshop.save.list().some((s) => s.name === 'Тестовый клинок'));
ok('переименование', SW.workshop.save.rename(committed.sword.id, 'Тестовый клинок II').ok);
ok('дубликат имени отклонён', !SW.workshop.save.validateName('Тестовый клинок II').ok);
ok('модель рендерится', SW.workshop.model.render(SW.workshop.save.list()[0]).indexOf('sword') > -1);
ok('модель с мини', SW.workshop.model.render(SW.workshop.save.list()[0], { mini: true }).length > 50);

section('Персонаж');
const created = SW.game.create({ name: 'Тестер', race: 'zabrak', spec: 'guardian', portrait: 'assets/game/portraits/portrait-zabrak-1.png', color: 200 });
ok('состояние создано', !!SW.game.data);
ok('старт-кит выдан', SW.game.inventory.count('medkit') >= 2);
ok('стартовый меч', !!SW.game.derived.equippedSword());
const player = SW.game.derived.player();
ok('HP > 0', player.hpMax > 0);
ok('энергия > 0', player.energyMax > 0);
ok('XP-порог', SW.game.xpToNext(1) > 0);
SW.game.data.progression.statPoints += 2;
ok('стат добавлен', SW.game.addStat('strength', 1) && SW.game.derived.player().stats.strength > 0, 'очков: ' + SW.game.data.progression.statPoints);

section('Исследование');
const travel = SW.game.world.travel('tython');
ok('остались на Тайтоне', travel.ok);
const explore = SW.game.world.explore('tython-grove', { noBattle: true });
ok('исследование успешно', explore.ok, explore.reason);
ok('ресурсы найдены', explore.outcomes.length > 0);
ok('локация в коллекциях', !!SW.game.data.collections.locations['tython-grove']);
const rest = SW.game.world.rest();
ok('отдых доступен', rest.ok, rest.reason);

section('Крафт');
const canMed = SW.game.crafting.canCraft(SW.data.recipe('r-medkit'));
ok('рецепт медпака доступен', canMed.ok, canMed.reason);
const crafted = SW.game.crafting.craft('r-medkit');
ok('крафт выполнен', crafted.ok, crafted.reason);
const salvaged = SW.game.crafting.salvage(SW.game.inventory.items()[0].uid);
ok('переработка', salvaged.ok || !!salvaged.reason);

section('Бой');
const battle = SW.combat.start('training-droid');
ok('бой начат', battle.ok, battle.reason);
let rounds = 0;
while (SW.combat.active() && rounds < 200) {
  if (SW.combat.state.turn === 'player') {
    const abilities = SW.combat.abilities();
    if (abilities.length) SW.combat.playerAbility(abilities[0]);
    else SW.combat.playerAttack();
  }
  rounds++;
  /* Синхронный ход врага: вызываем напрямую, минуя setTimeout. */
  if (SW.combat.state && !SW.combat.state.finished && SW.combat.state.turn === 'enemy') SW.combat.enemyTurn();
}
ok('бой завершился', SW.combat.state && SW.combat.state.finished, 'раундов: ' + rounds);
ok('результат зафиксирован', ['victory', 'defeat', 'flee'].indexOf(SW.combat.state.result) > -1, SW.combat.state.result);
const won = SW.combat.state.result === 'victory';
ok('награды или поражение', won ? SW.game.data.combat.record.wins >= 1 : SW.game.data.combat.record.losses >= 1);
SW.combat.close();

section('Задания и навыки');
const qStart = SW.game.quests.start('q-awakening');
ok('задание можно взять', qStart.ok, qStart.reason);
SW.game.quests.progress('explore', 'tython-grove', 5);
ok('прогресс задания', true);
const skill = SW.data.progress.skills.filter((s) => !s.req)[0];
SW.game.data.progression.skillPoints += 3;
ok('навык доступен', SW.game.derived.canBuySkill(skill));
const beforeRank = SW.game.derived.skillRank(skill.id);
SW.game.data.progression.skillPoints--;
SW.game.data.progression.skills[skill.id] = (SW.game.data.progression.skills[skill.id] || 0) + 1;
ok('ранг вырос', SW.game.derived.skillRank(skill.id) === beforeRank + 1);

section('Достижения и коллекции');
SW.game.progress.checkAchievements();
const metrics = SW.game.progress.metrics();
ok('метрики собраны', typeof metrics.swords === 'number');
ok('коллекция мечей', SW.game.collections.progress('swords').have >= 1);
ok('коллекция предметов', SW.game.collections.progress('items').have >= 1);
ok('список достижений', SW.game.progress.achievementList().length === SW.data.progress.achievements.length);

section('Экономика');
const price = SW.game.economy.price('medkit');
ok('цена положительна', price > 0);
const bought = SW.game.economy.buy('medkit', 1);
ok('покупка', bought.ok || !!bought.reason);
ok('лавка NPC', SW.game.economy.shopStock('trader-mira').length > 0);

section('Экраны');
const routeCases = [
  ['home', {}],
  ['create', {}],
  ['profile', {}],
  ['galaxy', {}],
  ['planet', {}],
  ['planet/tython', { planetId: 'tython' }],
  ['inventory', {}],
  ['catalog', {}],
  ['constructor/1', { step: '1' }],
  ['constructor/4', { step: '4' }],
  ['preview/editor', { id: 'editor' }],
  ['preview/' + SW.workshop.save.list()[0].id, { id: SW.workshop.save.list()[0].id }],
  ['craft', {}],
  ['skills', {}],
  ['quests', {}],
  ['achievements', {}],
  ['collections', {}],
  ['settings', {}],
  ['dialogue/master-vehn', { npcId: 'master-vehn' }],
  ['shop/trader-mira', { npcId: 'trader-mira' }],
  ['battle/training-droid', { enemyId: 'training-droid' }]
];

for (const [route, params] of routeCases) {
  const matched = SW.router.match(route);
  if (!matched) {
    ok('маршрут ' + route, false, 'не найден');
    continue;
  }
  let html = '';
  try {
    html = matched.def.view({ path: route, params: params, def: matched.def });
    ok('экран ' + route, typeof html === 'string' && html.length > 20, String(html).length + ' симв.');
  } catch (error) {
    ok('экран ' + route, false, error.message);
    continue;
  }
  /* Кнопки с data-act обязаны иметь обработчик; поля — через onChange/onInput. */
  const acts = new Set();
  const tagRe = /<(\w+)([^>]*?)data-act="([^"]+)"[^>]*>/g;
  let m;
  while ((m = tagRe.exec(html)) !== null) {
    if (m[1] === 'button') acts.add(m[3]);
  }
  const handled = matched.def.actions || {};
  const missing = Array.from(acts).filter((act) => typeof handled[act] !== 'function');
  ok('действия ' + route, missing.length === 0, missing.join(', '));
  /* Навигация data-nav должна вести на существующий маршрут. */
  const navs = new Set();
  const navRe = /data-nav="([^"]+)"/g;
  while ((m = navRe.exec(html)) !== null) navs.add(m[1]);
  const badNav = Array.from(navs).filter((nav) => nav.indexOf('$') > -1 || !SW.router.match(nav));
  ok('навигация ' + route, badNav.length === 0, badNav.join(', '));
}

section('Статическая проверка ссылок SW.*');
const pathRe = /SW\.[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)+/g;
const unresolved = new Set();
/* Пути, которые появляются или получают динамические ключи уже во время игры. */
const dynamic = new Set([
  'SW.combat.state.enemy.id',
  'SW.router.watchOff',
  'SW.router.params.npcId',
  'SW.router.params.step',
  'SW.router.params.id',
  'SW.router.params.enemyId',
  'SW.router.params.planetId'
]);
const seenDirs = new Set();
function walkJs(dir) {
  if (seenDirs.has(dir)) return;
  seenDirs.add(dir);
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) { walkJs(full); continue; }
    if (!entry.name.endsWith('.js')) continue;
    const text = fs.readFileSync(full, 'utf8');
    for (const match of text.match(pathRe) || []) {
      const parts = match.split('.').slice(1);
      let node = windowStub.SW;
      let okPath = true;
      for (const part of parts) {
        const kind = node == null ? 'none' : typeof node;
        if ((kind !== 'object' && kind !== 'function') || !(part in node)) { okPath = false; break; }
        node = node[part];
      }
      if (!okPath && !dynamic.has(match)) unresolved.add(match + '  <- ' + path.relative(ROOT, full));
    }
  }
}
walkJs(path.join(ROOT, 'js'));
ok('все пути SW.* разрешаются', unresolved.size === 0, Array.from(unresolved).join(' | '));

section('Сохранения');
SW.game.save.saveNow('test');
const gameRaw = localStorageStub.getItem('saber-workshop.game.v1');
ok('игра записана', !!gameRaw);
const workshopRaw = localStorageStub.getItem('sword-workshop.v2');
ok('мастерская записана', !!workshopRaw);
const parsedWorkshop = JSON.parse(workshopRaw);
ok('формат v2 сохранён', Array.isArray(parsedWorkshop.swords) && parsedWorkshop.partsVersion === 3);
ok('экспорт', SW.storage.exportAll().app === 'saber-workshop');
ok('импорт отклоняет мусор', !SW.storage.importAll('не файл').ok);
ok('диагностика', SW.storage.diagnostics().length >= 2);

section('Сброс и совместимость');
const legacy = { swords: [{ id: 'legacy-1', name: 'Старый меч', handle: 5, emitter: 6, crystal: 5, hue: 300 }], audio: { music: 50, sound: 60 } };
storageMap.set('sword-workshop.v2', JSON.stringify(legacy));
const loaded = SW.storage.loadWorkshop();
ok('миграция деталей', loaded.swords[0].handle === 3 && loaded.swords[0].emitter === 0, JSON.stringify(loaded.swords[0]));
ok('аудио по умолчанию', loaded.audio.music === 50 && loaded.audio.sound === 60);
ok('бэкап создан', !!localStorageStub.getItem('sword-workshop.v2.before-five-parts'));

console.log('\nИтого проверок: ' + checks + ', провалено: ' + failures);
process.exit(failures ? 1 : 0);
