'use strict';
/* Этап 2.1: миграционные тесты сохранений.
   Проверяют, что старые данные читаются без потерь, а новые поля появляются аддитивно. */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');

function makeClassList() {
  const set = new Set();
  return {
    add: (c) => set.add(c),
    remove: (c) => set.delete(c),
    toggle: (c, on) => { if (on === undefined) { set.has(c) ? set.delete(c) : set.add(c); } else if (on) set.add(c); else set.delete(c); },
    contains: (c) => set.has(c)
  };
}

function makeElement(id) {
  return {
    id: id || '', className: '', innerHTML: '', textContent: '', value: '', hidden: false,
    open: false, scrollTop: 0, parentNode: null, files: [], dataset: {},
    style: { setProperty() {}, removeProperty() {} },
    classList: makeClassList(),
    addEventListener() {}, removeEventListener() {}, appendChild() {}, removeChild() {},
    insertBefore() {}, setAttribute() {}, getAttribute() { return null; }, removeAttribute() {},
    focus() {}, select() {}, click() {},
    showModal() { this.open = true; }, close() { this.open = false; },
    querySelector() { return null; }, querySelectorAll() { return []; },
    closest() { return null; }, contains() { return false; }
  };
}

const elements = {};
function byId(id) { if (!elements[id]) elements[id] = makeElement(id); return elements[id]; }

const documentStub = {
  readyState: 'complete', title: '', hidden: false,
  body: Object.assign(makeElement('body'), { dataset: {} }),
  documentElement: makeElement('html'),
  activeElement: null,
  getElementById: byId,
  createElement: (tag) => Object.assign(makeElement(''), { tagName: tag }),
  querySelector: () => null, querySelectorAll: () => [],
  addEventListener() {}, removeEventListener() {}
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

let hashValue = '';
const locationStub = {};
Object.defineProperty(locationStub, 'hash', {
  get: function () { return hashValue ? '#' + hashValue : ''; },
  set: function (value) { hashValue = String(value == null ? '' : value).replace(/^#/, ''); }
});

const windowStub = {
  document: documentStub,
  localStorage: localStorageStub,
  location: locationStub,
  crypto: { randomUUID: () => 'uuid-' + Math.random().toString(36).slice(2) },
  addEventListener() {}, removeEventListener() {},
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (t) => clearTimeout(t),
  setInterval: (fn, ms) => setInterval(fn, ms),
  clearInterval: (t) => clearInterval(t),
  requestAnimationFrame: (fn) => setTimeout(fn, 0),
  matchMedia: () => ({ matches: false, addEventListener() {} }),
  AudioContext: undefined,
  console: console,
  Blob: class Blob { constructor(parts) { this.parts = parts; this.size = Buffer.byteLength(String((parts && parts[0]) || ''), 'utf8'); } },
  URL: { createObjectURL: () => 'blob:test', revokeObjectURL() {} },
  FileReader: class FileReader { readAsText() {} }
};
windowStub.window = windowStub;
windowStub.self = windowStub;
windowStub.globalThis = windowStub;

const context = vm.createContext(windowStub);

const scripts = [
  'js/core/namespace.js',
  'js/core/storage.js',
  'js/core/ui.js',
  'js/core/audio.js',
  'js/core/router.js',
  'js/data/parts.js',
  'js/data/items.js',
  'js/data/workshop.js',
  'js/data/world.js',
  'js/data/progress.js',
  'js/data/explore.js',
  'js/data/story.js',
  'js/data/activities.js',
  'js/game/state.js',
  'js/game/quality.js',
  'js/game/upgrades.js',
  'js/game/orders.js',
  'js/game/derived.js',
  'js/game/save.js',
  'js/game/inventory.js',
  'js/game/economy.js',
  'js/game/crafting.js',
  'js/game/quests.js',
  'js/game/progress.js',
  'js/game/world.js',
  'js/game/explore.js',
  'js/game/ship.js',
  'js/game/codex.js',
  'js/game/story.js',
  'js/game/minigames.js',
  'js/game/survival.js',
  'js/game/challenges.js',
  'js/game/guide.js',
  'js/workshop/model.js',
  'js/workshop/save.js',
  'js/combat/combat.js',
  'js/combat/physics.js',
  'js/combat/effects.js',
  'js/combat/ai.js',
  'js/combat/abilities.js',
  'js/combat/stances.js',
  'js/combat/rewards.js',
  'js/combat/tutorial.js',
  'js/combat/input.js',
  'js/combat/realtime.js',
  'js/screens/common.js',
  'js/screens/home.js',
  'js/screens/profile.js',
  'js/screens/galaxy.js',
  'js/screens/planet.js',
  'js/screens/inventory.js',
  'js/screens/workshop.js',
  'js/screens/upgrades.js',
  'js/screens/orders.js',
  'js/screens/craft.js',
  'js/screens/skills.js',
  'js/screens/quests.js',
  'js/screens/achievements.js',
  'js/screens/settings.js',
  'js/screens/dialogue.js',
  'js/screens/ship.js',
  'js/screens/dungeon.js',
  'js/screens/codex.js',
  'js/screens/activities.js',
  'js/screens/crew.js',
  'js/screens/guide.js',
  'js/screens/battle.js',
  'js/main.js'
];

let failures = 0;
let checks = 0;

function ok(label, condition, extra) {
  checks++;
  if (condition) console.log('  ok   ' + label);
  else { failures++; console.log('  FAIL ' + label + (extra ? ' — ' + extra : '')); }
}

function section(name) { console.log('\n== ' + name + ' =='); }

for (const rel of scripts) {
  const code = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  try { vm.runInContext(code, context, { filename: rel }); } catch (error) {
    console.log('  FAIL загрузка ' + rel + ': ' + error.message);
    failures++;
  }
}

const SW = windowStub.SW;
const WK = SW.config.workshopKey;
const GK = SW.config.gameKey;

function reset() {
  storageMap.clear();
  SW.game.set(null);
}

/* ---------- 1. Старое сохранение мастерской (без quality и workshopUp) ---------- */

section('Миграция мастерской: формат до этапа 2');

reset();
localStorageStub.setItem(WK, JSON.stringify({
  swords: [
    { id: 'sword-old-1', name: 'Старый клинок', handle: 0, emitter: 1, crystal: 2, hue: 210 },
    { id: 'sword-old-2', name: 'Второй', handle: 3, emitter: 4, crystal: 6, hue: 0 }
  ],
  draft: { id: null, name: 'Черновик', handle: 2, emitter: 2, crystal: 4, hue: 90, dirty: true },
  audio: { music: 40, sound: 55, lastMusic: 40, lastSound: 55 },
  partsVersion: 3
}));

const migrated = SW.storage.loadWorkshop();
ok('загрузка без ошибок', !!migrated && Array.isArray(migrated.swords));
ok('мечей сохранено', migrated.swords.length === 2);
ok('индексы деталей не изменены', migrated.swords[0].handle === 0 && migrated.swords[0].emitter === 1 && migrated.swords[0].crystal === 2);
ok('hue сохранён', migrated.swords[0].hue === 210 && migrated.swords[1].hue === 0);
ok('качество старого меча — 0 (Обычное)', migrated.swords[0].quality === 0);
ok('бросок старого меча — 0', migrated.swords[0].qualityRoll === 0);
ok('origin по умолчанию — built', migrated.swords[0].origin === 'built');
ok('audio сохранён', migrated.audio.music === 40 && migrated.audio.sound === 55);
ok('черновик сохранён', !!migrated.draft && migrated.draft.name === 'Черновик');

/* ---------- 2. Кругооборот записи с качеством ---------- */

section('Кругооборот: качество и его сохранность');

migrated.swords[0].quality = 4;
migrated.swords[0].qualityRoll = 7;
migrated.swords[0].origin = 'built';
migrated.draft.quality = 3;
migrated.draft.qualityRoll = 2;
SW.workshop.save.init();
SW.workshop.save.data = migrated;
ok('запись прошла', SW.workshop.save.persist() === true);

const reread = SW.storage.loadWorkshop();
ok('quality пережил цикл', reread.swords[0].quality === 4);
ok('qualityRoll пережил цикл', reread.swords[0].qualityRoll === 7);
ok('origin пережил цикл', reread.swords[0].origin === 'built');
ok('поля качества черновика пережили цикл', reread.draft.quality === 3 && reread.draft.qualityRoll === 2);
ok('второй меч остаётся нейтральным', reread.swords[1].quality === 0 && reread.swords[1].qualityRoll === 0);

/* ---------- 3. Битые и посторонние поля ---------- */

section('Устойчивость к мусору');

reset();
localStorageStub.setItem(WK, JSON.stringify({
  swords: [
    { id: 'x', name: 'Битый', handle: 99, emitter: -5, crystal: 'abc', hue: 999, quality: 999, qualityRoll: -3, origin: 42 },
    null,
    'строка'
  ],
  partsVersion: 3
}));

const broken = SW.storage.loadWorkshop();
ok('посторонние записи мечей отброшены', broken.swords.length === 1);
ok('индексы деталей заclampаны', broken.swords[0].handle === 4 && broken.swords[0].emitter === 0);
ok('hue заclampан', broken.swords[0].hue === 360);
ok('ступень качества заclampана', broken.swords[0].quality === 4);
ok('отрицательный бросок — 0', broken.swords[0].qualityRoll === 0);
ok('нестроковый origin заменён', broken.swords[0].origin === 'built');

reset();
localStorageStub.setItem(WK, '{ сломанный json');
const corrupt = SW.storage.loadWorkshop();
ok('повреждённый JSON не роняет загрузку', Array.isArray(corrupt.swords) && corrupt.swords.length === 0);

/* ---------- 4. Старое игровое сохранение ---------- */

section('Миграция игрового сохранения');

reset();
SW.game.create({ name: 'Мигрант', race: 'human', spec: 'guardian' });
const raw = JSON.parse(localStorageStub.getItem(GK));
delete raw.orders;
delete raw.calendar;
localStorageStub.setItem(GK, JSON.stringify(raw));

const loaded = SW.game.load();
ok('загрузка старого сейва', loaded.ok === true);
ok('orders создан по умолчанию', !!SW.game.data.orders && Array.isArray(SW.game.data.orders.offers) && SW.game.data.orders.offers.length === 0);
ok('orders.active — объект', SW.game.data.orders.active && typeof SW.game.data.orders.active === 'object');
ok('orders.clients — объект', SW.game.data.orders.clients && typeof SW.game.data.orders.clients === 'object');
ok('history — массив', Array.isArray(SW.game.data.orders.history));
ok('workshopUp создан', !!SW.game.data.workshopUp && SW.game.data.workshopUp.rep === 0 && Object.keys(SW.game.data.workshopUp.levels).length === 0);
ok('calendar создан', SW.game.data.calendar.day === 1);
ok('день: current() = 1', SW.game.day.current() === 1);
ok('остальные разделы не потеряны', SW.game.data.player.name === 'Мигрант' && SW.game.data.progression.level >= 1);
ok('лимит инвентаря не изменён', SW.game.data.inventory.capacity === 32);

/* Частичный и битый orders из сейва. */
reset();
localStorageStub.setItem(GK, JSON.stringify({
  meta: { createdAt: 'x', updatedAt: 'x', revision: 1 },
  player: { id: 'p', name: 'Частичный', credits: 50 },
  orders: {
    offers: [
      { id: 'o-1', clientId: 'c-1', state: 'offer' },
      { id: 'o-2', clientId: 'c-1', state: 'unknown-state' },
      'мусор',
      null,
      { clientId: 'c-2', state: 'offer' }
    ],
    active: { 'BAD KEY': 1, 'ok-key': { id: 'a-1' } },
    history: 'не массив',
    clients: null
  },
  workshopUp: { levels: { bench: 9, 'BAD KEY': 2, tools: 'x' }, rep: 500, delivered: -5 },
  calendar: { day: 17 }
}));
const partial = SW.game.load();
ok('частичный orders читается', partial.ok === true);
ok('мусорные предложения отброшены', SW.game.data.orders.offers.length === 1 && SW.game.data.orders.offers[0].id === 'o-1');
ok('неизвестное состояние отброшено', SW.game.data.orders.offers.every(function (o) { return o.state === 'offer'; }));
ok('history-мусор схлопнут в массив', Array.isArray(SW.game.data.orders.history) && SW.game.data.orders.history.length === 0);
ok('нечёткий ключ active отброшен', SW.game.data.orders.active['BAD KEY'] === undefined && !!SW.game.data.orders.active['ok-key']);
ok('уровни улучшений заclampаны', SW.game.data.workshopUp.levels.bench === 3 && SW.game.data.workshopUp.levels.tools === 0);
ok('репутация заclampана', SW.game.data.workshopUp.rep === 100);
ok('отрицательные счётчики — 0', SW.game.data.workshopUp.delivered === 0);
ok('day из сейва сохранён', SW.game.data.calendar.day === 17);
ok('next() увеличивает день', SW.game.day.next() === 18 && SW.game.day.current() === 18);

/* ---------- 5. Экспорт/импорт ---------- */

section('Экспорт и импорт');

reset();
SW.game.create({ name: 'Экспортёр', race: 'zabrak', spec: 'sentinel' });
SW.workshop.save.startNew();
SW.workshop.save.commit({ id: null, name: 'Клинок экспорта', handle: 1, emitter: 2, crystal: 3, hue: 120 });
const payload = SW.storage.exportAll();
ok('экспорт содержит мастерскую', !!payload.workshop && payload.workshop.swords.length >= 1);
ok('экспорт содержит игру', !!payload.game && payload.game.player.name === 'Экспортёр');
ok('импорт своего же экспорта', SW.storage.importAll(JSON.stringify(payload)).ok === true);
ok('импорт сохранил мечи', SW.storage.loadWorkshop().swords.some((s) => s.name === 'Клинок экспорта'));

/* ---------- 6. Совместимость со старым partsVersion ---------- */

section('Совместимость со старым каталогом деталей');

reset();
localStorageStub.setItem(WK, JSON.stringify({
  swords: [{ id: 'legacy', name: 'Легаси', handle: 1, emitter: 2, crystal: 4, hue: 30 }],
  partsVersion: 2
}));
const legacy = SW.storage.loadWorkshop();
ok('легаси-индексы перemapлены', legacy.swords[0].handle === 1 && legacy.swords[0].emitter === 0 && legacy.swords[0].crystal === 4);
ok('partsVersion обновлён', legacy.partsVersion === 3);
ok('качество легаси-меча нейтрально', legacy.swords[0].quality === 0 && legacy.swords[0].qualityRoll === 0);

/* ---------- 7. Ассортимент поставщика (этап 2.5) ---------- */

section('Ассортимент поставщика в сейве');

reset();
SW.game.create({ name: 'Снабженец', race: 'human', spec: 'guardian' });
SW.game.data.orders.supply = { day: 12, items: ['scrap', 'kyber-dust', 'ancient-relic'] };
SW.game.save.saveNow('supply');
const supplyLoad = SW.game.load();
ok('день поставщика сохранён', supplyLoad.data.orders.supply.day === 12);
ok('ассортимент сохранён', supplyLoad.data.orders.supply.items.join(',') === 'scrap,kyber-dust,ancient-relic');
ok('поставщик не влияет на цены NPC-магазинов', (function () {
  const shop = SW.data.world.npcs.filter(function (npc) { return !!npc.shop; })[0];
  const atLow = SW.game.economy.shopStock(shop.id).map(function (r) { return r.item.id + ':' + r.price; }).join(',');
  SW.game.data.workshopUp.rep = 100;
  const atHigh = SW.game.economy.shopStock(shop.id).map(function (r) { return r.item.id + ':' + r.price; }).join(',');
  SW.game.data.workshopUp.rep = 0;
  return atLow === atHigh && atLow.length > 0;
})());

reset();
localStorageStub.setItem(GK, JSON.stringify({
  meta: { createdAt: 'x', updatedAt: 'x', revision: 1 },
  player: { id: 'p', name: 'Поставка', credits: 20 },
  orders: { supply: { day: 'abc', items: 'не массив' } }
}));
const supplyBroken = SW.game.load();
ok('битый supply не ломает загрузку', supplyBroken.ok === true);
ok('битый supply схлопнут в пустой', supplyBroken.data.orders.supply.day === 0 && supplyBroken.data.orders.supply.items.length === 0);

reset();
SW.game.create({ name: 'Пустой', race: 'human', spec: 'guardian' });
delete JSON.parse(localStorageStub.getItem(GK)).orders;
localStorageStub.setItem(GK, JSON.stringify({
  meta: { createdAt: 'x', updatedAt: 'x', revision: 1 },
  player: { id: 'p', name: 'Без orders', credits: 20 },
  calendar: { day: 3 }
}));
const supplyLegacy = SW.game.load();
ok('старое сохранение без supply: секция создана',
  supplyLegacy.data.orders.supply.day === 0 && Array.isArray(supplyLegacy.data.orders.supply.items));

/* ---------- 7.5. Разборка и моды в сейве (этап 2.6) ---------- */

section('Разборка и моды в сейве');

reset();
SW.workshop.save.init();
SW.workshop.save.data.swords = [];
SW.workshop.save.data.draft = null;
SW.game.create({ name: 'Разбор', race: 'human', spec: 'guardian' });
const disSword = SW.workshop.save.list()[0];
const disSpare = SW.workshop.save.commit({ id: null, name: 'Запас', handle: 2, emitter: 2, crystal: 2, hue: 30 }).sword;
/* Стартовый меч снимаем с экипировки: разборка проверяет только резерв. */
SW.game.data.inventory.equipped.swordId = null;
SW.game.data.combat.loadout.swordId = null;
SW.game.inventory.add('mod-servo', 1, { silent: true });
SW.game.addMod(disSpare.id, 'mod-servo');
/* Резерв меча под активный заказ (аддитивное поле этапа 2.6). */
const disOrder = {
  id: 'order-dis', clientId: 'villager', clientType: 'villager', planet: 'tython',
  templateId: 'simple', type: 'обычный', req: { minQuality: 0 }, days: 6,
  reward: { credits: 60, xp: 36, items: [] }, state: 'active', createdAt: 'test',
  day: 1, dueDay: 7, permanent: false, swordId: disSword.id
};
SW.game.data.orders.active[disOrder.id] = disOrder;
SW.game.save.saveNow('dismantle');
const disLoad = SW.game.load();
ok('резерв меча под заказ пережил перезагрузку',
  disLoad.data.orders.active[disOrder.id].swordId === disSword.id);
ok('мод на мече пережил перезагрузку', SW.game.modsFor(disSpare.id).join(',') === 'mod-servo');
ok('заказной меч не разбирается', /заказ/i.test(SW.workshop.save.dismantleBlock(disSword.id) || ''),
  SW.workshop.save.dismantleBlock(disSword.id) || 'нет блокировки');

/* Снятие резерва и разборка: каталог и моды сохраняются. */
delete SW.game.data.orders.active[disOrder.id].swordId;
const disResult = SW.workshop.save.dismantle(disSpare.id);
ok('разборка прошла', disResult.ok === true, disResult.reason || '');
SW.game.save.saveNow('after-dismantle');
const disReload = SW.game.load();
ok('разобранный меч не вернулся после перезагрузки', !SW.workshop.save.find(disSpare.id));
ok('каталог после перезагрузки содержит только оставшийся меч',
  SW.workshop.save.list().length === 1 && SW.workshop.save.list()[0].id === disSword.id,
  'мечей: ' + SW.workshop.save.list().length);
ok('мод из разобранного меча остался в инвентаре', SW.game.inventory.count('mod-servo') === 1,
  'шт.: ' + SW.game.inventory.count('mod-servo'));

/* Старый сейв без swordId в active-заказе: разборка не блокируется. */
reset();
localStorageStub.setItem(GK, JSON.stringify({
  meta: { createdAt: 'x', updatedAt: 'x', revision: 1 },
  player: { id: 'p', name: 'Без резерва', credits: 20 },
  orders: { active: { 'order-old': { id: 'order-old', clientId: 'villager', state: 'active' } } }
}));
const legacyReserve = SW.game.load();
ok('старый активный заказ без swordId загружается', legacyReserve.ok === true && !!legacyReserve.data.orders.active['order-old']);

reset();
SW.workshop.save.init();
SW.workshop.save.data.swords = [];
SW.workshop.save.data.draft = null;
SW.game.create({ name: 'Моды', race: 'human', spec: 'guardian' });
const modSword = SW.workshop.save.list()[0];
const modSpare = SW.workshop.save.commit({ id: null, name: 'Мод-донор', handle: 1, emitter: 1, crystal: 1, hue: 60 }).sword;
SW.game.inventory.add('mod-guard', 1, { silent: true });
SW.game.addMod(modSword.id, 'mod-guard');
SW.game.save.saveNow('mods');
const modReload = SW.game.load();
ok('мод пережил цикл записи', SW.game.modsFor(modSword.id).join(',') === 'mod-guard');
const modRemoved = SW.game.removeMod(modSword.id, 0);
ok('снятие мода прошло', modRemoved.ok === true && modRemoved.modId === 'mod-guard');
SW.game.save.saveNow('mod-removed');
const modAfter = SW.game.load();
ok('снятый мод не восстановился после перезагрузки', SW.game.modsFor(modSword.id).length === 0);
ok('снятый мод остался в инвентаре', SW.game.inventory.count('mod-guard') === 1);

/* ---------- 8. Размер сейва и цикл «загрузка → запись → загрузка» ---------- */

section('Размер и целостность цикла');

reset();
SW.game.create({ name: 'Цикл', race: 'human', spec: 'consular' });
const beforeState = JSON.parse(JSON.stringify(SW.game.data));
delete beforeState.meta;
SW.game.save.saveNow('test');
const afterLoad = SW.game.load();
const afterState = JSON.parse(JSON.stringify(afterLoad.data));
delete afterState.meta;
ok('цикл не теряет данные', JSON.stringify(beforeState) === JSON.stringify(afterState));

for (let i = 0; i < 40; i++) {
  SW.game.data.orders.history.push({ id: 'h-' + i, clientId: 'c', state: 'done' });
}
SW.game.save.saveNow('overflow');
const trimmed = SW.game.load();
ok('history ограничен 30 записями', trimmed.data.orders.history.length === 30);
ok('размер сейва в разумных пределах', SW.storage.size(SW.config.gameKey) < 20 * 1024, 'байт: ' + SW.storage.size(SW.config.gameKey));

/* ---------- 9. Этап 3: аддитивные секции мира (poi, dungeons, ship, journey) ---------- */

section('Этап 3: мир и исследование в сейве');

/* 9.1. Старое сохранение (формат этапа 2) без новых секций. */
reset();
localStorageStub.setItem(GK, JSON.stringify({
  meta: { createdAt: 'x', updatedAt: 'x', revision: 1 },
  player: { id: 'p', name: 'До этапа 3', credits: 77 },
  galaxy: { current: 'tython', unlocked: ['tython'], visited: ['tython'] },
  exploration: { locations: { 'tython-grove': { visits: 3, secretFound: true } } },
  calendar: { day: 5 }
}));
const legacy3 = SW.game.load();
ok('старое сохранение загружается без новых секций', legacy3.ok === true);
ok('poi по умолчанию — пустой объект', !!legacy3.data.poi && Object.keys(legacy3.data.poi).length === 0);
ok('dungeons по умолчанию — пустой объект', !!legacy3.data.dungeons && Object.keys(legacy3.data.dungeons).length === 0);
ok('ship по умолчанию — нулевые улучшения', legacy3.data.ship.upgrades.engine === 0 &&
  legacy3.data.ship.upgrades.shields === 0 && legacy3.data.ship.upgrades.nav === 0 &&
  legacy3.data.ship.upgrades.cargo === 0 && legacy3.data.ship.upgrades.weapon === 0 &&
  legacy3.data.ship.trips === 0);
ok('journey по умолчанию — пустой журнал', legacy3.data.journey.lastEventDay === 0 && legacy3.data.journey.log.length === 0);
ok('загрузка не изменила кредиты и день (без side effects)',
  legacy3.data.player.credits === 77 && legacy3.data.calendar.day === 5);
ok('старые данные exploration сохранены', legacy3.data.exploration.locations['tython-grove'].visits === 3);

/* 9.2. Кругооборот новых секций: запись → загрузка → идентичное состояние. */
reset();
SW.game.create({ name: 'Мир 3', race: 'human', spec: 'guardian' });
const d3 = SW.game.data;
d3.poi['tython-grove'] = { 'poi-cache': { at: 'now', done: true, count: 2 } };
d3.dungeons['dng-ruins-1'] = { entered: 2, room: 3, cleared: ['r1', 'r2'], completed: false, at: 'now' };
d3.ship.upgrades.engine = 2;
d3.ship.upgrades.nav = 1;
d3.ship.trips = 4;
d3.journey.lastEventDay = 7;
d3.journey.log = [{ day: 7, text: 'Сигнал бедствия' }];
SW.game.save.saveNow('stage3');
const reload3 = SW.game.load();
ok('состояние POI переживло цикл',
  reload3.data.poi['tython-grove']['poi-cache'].done === true &&
  reload3.data.poi['tython-grove']['poi-cache'].count === 2);
ok('прогресс подземелья пережил цикл',
  reload3.data.dungeons['dng-ruins-1'].room === 3 &&
  reload3.data.dungeons['dng-ruins-1'].cleared.join(',') === 'r1,r2' &&
  reload3.data.dungeons['dng-ruins-1'].completed === false);
ok('улучшения корабля пережили цикл',
  reload3.data.ship.upgrades.engine === 2 && reload3.data.ship.upgrades.nav === 1 && reload3.data.ship.trips === 4);
ok('событие путешествия пережило цикл',
  reload3.data.journey.lastEventDay === 7 && reload3.data.journey.log[0].text === 'Сигнал бедствия');
ok('повторная загрузка не дублирует записи', (function () {
  const again = SW.game.load();
  return Object.keys(again.data.poi).length === 1 &&
    again.data.poi['tython-grove']['poi-cache'].count === 2 &&
    again.data.dungeons['dng-ruins-1'].cleared.length === 2;
})());

/* 9.3. Нормализация мусора в новых секциях. */
reset();
localStorageStub.setItem(GK, JSON.stringify({
  meta: { createdAt: 'x', updatedAt: 'x', revision: 1 },
  player: { id: 'p', name: 'Мусор', credits: 10 },
  poi: {
    'ok-loc': { 'ok-poi': { at: 'x', done: 1, count: '5' }, 'bad[]': { at: 'x' }, broken: 42 },
    'BAD KEY!': { x: { at: 'x' } },
    arr: []
  },
  dungeons: { 'dng-1': { entered: -5, room: 999, cleared: ['a', '', null, 7], completed: 'yes', junk: 1 }, list: [1, 2] },
  ship: { upgrades: { engine: 9, shields: -2, nav: 'x', unknown: 3 }, trips: -1 },
  journey: { lastEventDay: -3, log: [{ day: 1, text: 'ok' }, { day: 2 }, 'junk', { text: 'no day' }] }
}));
const junk3 = SW.game.load();
ok('валидные POI сохранены, мусор отброшен',
  !!junk3.data.poi['ok-loc'] && !!junk3.data.poi['ok-loc']['ok-poi'] &&
  !junk3.data.poi['ok-loc']['bad[]'] && !junk3.data.poi['BAD KEY!'] && !junk3.data.poi.arr);
ok('count нормализован в число', junk3.data.poi['ok-loc']['ok-poi'].count === 5);
ok('done приводится к булеву', junk3.data.poi['ok-loc']['ok-poi'].done === true);
ok('подземелье: entered и room ограничены',
  junk3.data.dungeons['dng-1'].entered === 0 && junk3.data.dungeons['dng-1'].room === 64);
ok('подземелье: cleared очищен от мусора', junk3.data.dungeons['dng-1'].cleared.join(',') === 'a');
ok('подземелье: completed — булево', junk3.data.dungeons['dng-1'].completed === true);
ok('улучшения ограничены 0–3, неизвестные отброшены',
  junk3.data.ship.upgrades.engine === 3 && junk3.data.ship.upgrades.shields === 0 &&
  junk3.data.ship.upgrades.nav === 0 && junk3.data.ship.upgrades.unknown === undefined);
ok('journey: отрицательные значения исправлены',
  junk3.data.journey.lastEventDay === 0 &&
  junk3.data.journey.log.length === 2 &&
  junk3.data.journey.log[1].day === 0);

/* 9.4. Нормализаторы чистые: повторный вызов не меняет результат. */
reset();
SW.game.create({ name: 'Чистота', race: 'human', spec: 'guardian' });
const pure = { 'loc-1': { 'poi-1': { at: 'x', done: false, count: 1 } } };
const n1 = SW.game.normalize.poi(pure);
const n2 = SW.game.normalize.poi(n1);
ok('нормализатор poi идемпотентен', JSON.stringify(n1) === JSON.stringify(n2));
ok('нормализатор dungeon идемпотентен',
  JSON.stringify(SW.game.normalize.dungeons({ 'd-1': { entered: 1, room: 1, cleared: ['a'], completed: true, at: 'x' } })) ===
  JSON.stringify(SW.game.normalize.dungeons(SW.game.normalize.dungeons({ 'd-1': { entered: 1, room: 1, cleared: ['a'], completed: true, at: 'x' } }))));

/* ---------- 10. Ревизия, атомарный импорт, многовкладочность ---------- */

section('Ревизия: последовательные сохранения');

reset();
SW.game.create({ name: 'Ревизор', race: 'human', spec: 'guardian' });
const rev0 = SW.game.data.meta.revision;
ok('после создания ревизия записана на диск', SW.storage.diskRevision() === rev0 && rev0 >= 1);

const revSeq = [];
for (let i = 0; i < 5; i++) {
  SW.game.data.player.credits += 10;
  SW.game.save.saveNow('seq-' + i);
  revSeq.push(SW.game.data.meta.revision);
}
ok('каждое сохранение увеличивает ревизию в памяти',
  revSeq.every(function (value, index) { return value === rev0 + index + 1; }), revSeq.join(','));
ok('ревизия на диске совпадает с ревизией в памяти', SW.storage.diskRevision() === revSeq[revSeq.length - 1]);
ok('состояние в памяти и на диске синхронны',
  JSON.parse(localStorageStub.getItem(GK)).meta.revision === SW.game.data.meta.revision);
ok('последовательные сохранения не дублируют номер', new Set(revSeq).size === revSeq.length);

/* Перезапуск: загрузка после записи и повторная запись. */
SW.game.load();
ok('после перезагрузки ревизия не откатилась', SW.game.data.meta.revision === revSeq[revSeq.length - 1]);
SW.game.data.player.credits += 5;
SW.game.save.saveNow('after-reload');
ok('сохранение после перезагрузки снова увеличивает ревизию',
  SW.game.data.meta.revision === revSeq[revSeq.length - 1] + 1);

section('Ревизия: новый персонаж поверх старого сейва');

reset();
SW.game.create({ name: 'Первый', race: 'human', spec: 'guardian' });
SW.game.save.saveNow('first');
const firstRev = SW.game.data.meta.revision;
SW.game.create({ name: 'Второй', race: 'zabrak', spec: 'sentinel' });
ok('новый персонаж не откатывает ревизию', SW.game.data.meta.revision > firstRev,
  SW.game.data.meta.revision + ' vs ' + firstRev);
ok('новый персонаж записан', SW.game.load().data.player.name === 'Второй');

section('Импорт: атомарность и валидация');

reset();
SW.game.create({ name: 'До импорта', race: 'human', spec: 'guardian' });
SW.workshop.save.startNew();
SW.workshop.save.commit({ id: null, name: 'Клинок до', handle: 1, emitter: 1, crystal: 1, hue: 10 });
const beforeW = localStorageStub.getItem(WK);
const beforeG = localStorageStub.getItem(GK);

ok('мусор отклоняется', !SW.storage.importAll('не файл').ok);
ok('чужой файл отклоняется', !SW.storage.importAll(JSON.stringify({ app: 'other' })).ok);
ok('пустой файл отклоняется', !SW.storage.importAll(JSON.stringify({ app: 'saber-workshop' })).ok);
ok('файл более новой версии отклоняется',
  !SW.storage.importAll(JSON.stringify({ app: 'saber-workshop', version: '99.0.0', game: { meta: {}, player: {} } })).ok);
ok('битая игровая часть отклоняется',
  !SW.storage.importAll(JSON.stringify({ app: 'saber-workshop', game: { meta: { revision: 1 } } })).ok);
ok('битая мастерская отклоняется',
  !SW.storage.importAll(JSON.stringify({ app: 'saber-workshop', workshop: { swords: 'нет' } })).ok);
ok('после отклонения мастерская не изменилась', localStorageStub.getItem(WK) === beforeW);
ok('после отклонения игра не изменилась', localStorageStub.getItem(GK) === beforeG);
ok('импорт без данных отклоняется', !SW.storage.importAll(JSON.stringify({ app: 'saber-workshop', workshop: null, game: null })).ok);

/* Успешный импорт обеих частей. */
const exportPayload = SW.storage.exportAll();
exportPayload.game.player.name = 'После импорта';
exportPayload.workshop.swords.push({ id: 'imp-1', name: 'Импортированный', handle: 2, emitter: 2, crystal: 2, hue: 40 });
ok('импорт обеих частей проходит', SW.storage.importAll(JSON.stringify(exportPayload)).ok === true);
ok('импорт применил имя персонажа', SW.game.data.player.name === 'После импорта');
ok('импорт применил мечи', SW.workshop.save.list().some(function (s) { return s.id === 'imp-1'; }));
ok('ревизия импорта выше прежней', SW.storage.diskRevision() > 1);
ok('состояние в памяти совпало с диском',
  JSON.parse(localStorageStub.getItem(GK)).meta.revision === SW.game.data.meta.revision);
ok('резервная копия создана', !!localStorageStub.getItem(GK + '.before-import'));

/* Автосохранение после импорта не откатывает импортированное состояние. */
SW.game.data.player.credits += 1;
SW.game.save.saveNow('after-import');
ok('импортированный прогресс пережил автосохранение', SW.game.load().data.player.name === 'После импорта');

section('Многовкладочность: конфликт ревизий');

reset();
SW.game.create({ name: 'Вкладка A', race: 'human', spec: 'guardian' });
SW.game.save.saveNow('tab-a');
const tabA = SW.game.data.meta.revision;

/* Вкладка B открыта раньше и отстала по ревизии. */
const tabB = SW.game.normalizeState(JSON.parse(beforeG));
tabB.meta.revision = 1;
SW.game.set(tabB);
tabB.player.credits = 999999;
SW.game.save.dirty = true;
const conflictResult = SW.storage.writeGame(SW.game.data);
ok('запись отставшего состояния отклонена', conflictResult.ok === false && conflictResult.reason === 'conflict',
  JSON.stringify(conflictResult));
ok('отставная запись не затёрла диск', SW.storage.diskRevision() === tabA);
ok('откат не изменил ревизию в памяти', SW.game.data.meta.revision === 1);

/* Явное разрешение перезаписывает. */
const forced = SW.storage.writeGame(SW.game.data, { force: true });
ok('принудительная запись проходит', forced.ok === true);
ok('принудительная запись увеличивает ревизию', SW.storage.diskRevision() === tabA + 1);

console.log('\nИтого: ' + (checks - failures) + '/' + checks + ' проверок пройдено.');
if (failures) {
  console.log('ПРОВАЛЕНО: ' + failures);
  process.exit(1);
}
console.log('МИГРАЦИЯ СОХРАНЕНИЙ: OK');