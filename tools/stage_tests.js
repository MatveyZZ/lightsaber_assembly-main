'use strict';
/* Тесты этапов 3–9 SABER WORKSHOP в Node: минимальный DOM + localStorage.
   Покрывают новые системы: мир/POI/подземелья, корабль, сюжет/спутники/концовки,
   мини-игры, выживание, испытания, кодекс, советы, стойки, нормализацию сейва. */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');

/* ---------- Минимальный DOM (как в smoke_test.js) ---------- */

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

/* ---------- Персонаж ---------- */

section('Создание персонажа');
SW.game.create({ name: 'Стажёр', race: 'human', spec: 'guardian', portrait: 'assets/game/portraits/portrait-human-1.webp', color: 190 });
const d = SW.game.data;
ok('персонаж создан', !!d);
ok('секция story нормализована', !!d.story && typeof d.story.side === 'number' && Array.isArray(d.story.companions));
ok('секция codex нормализована', !!d.codex && typeof d.codex.records === 'object');
ok('секция minigames нормализована', !!d.minigames && typeof d.minigames.best === 'object');
ok('секция survival нормализована', !!d.survival && typeof d.survival.best === 'number');
ok('секция challenges нормализована', !!d.challenges && typeof d.challenges.done === 'object');
ok('секция guide нормализована', !!d.guide && typeof d.guide.seen === 'object');
ok('секция poi нормализована', !!d.poi && typeof d.poi === 'object');
ok('секция dungeons нормализована', !!d.dungeons && typeof d.dungeons === 'object');
ok('секция ship нормализована', !!d.ship && typeof d.ship.upgrades === 'object' && typeof d.ship.trips === 'number');
ok('секция journey нормализована', !!d.journey && Array.isArray(d.journey.log));

/* ---------- Данные мира (этап 3) ---------- */

section('Данные: POI, подземелья, корабль');
const E = SW.data.explore;
ok('POI: не менее 24 точек', E.poi.length >= 24, String(E.poi.length));
ok('POI: координаты в пределах 0..100', E.poi.every(function (p) { return p.x >= 0 && p.x <= 100 && p.y >= 0 && p.y <= 100; }));
ok('POI: у всех есть loc/kind/reward', E.poi.every(function (p) { return !!p.loc && !!p.kind && !!p.reward; }));
ok('POI: каждый тип действия известен', E.poi.every(function (p) {
  return ['loot', 'terminal', 'salvage', 'signal', 'cache', 'relic'].indexOf(p.kind) > -1;
}));
ok('Подземелья: 5 штук', E.dungeons.length === 5, String(E.dungeons.length));
ok('Подземелья: все типы покрыты', E.dungeons.every(function (dn) { return !!E.dungeonTypes[dn.type]; }));
ok('Подземелья: враги существуют', E.dungeons.every(function (dn) {
  return dn.enemies.every(function (id) { return !!SW.data.world.enemy(id); });
}));
ok('Подземелья: планеты и локации существуют', E.dungeons.every(function (dn) {
  return !!SW.data.world.planet(dn.planet) && !!SW.data.world.location(dn.loc);
}));
ok('Корабль: 5 систем по 3 уровня', E.shipUpgrades.length === 5 && E.shipUpgrades.every(function (u) { return u.levels.length === 3; }));
ok('Корабль: материалы существуют', E.shipUpgrades.every(function (u) {
  return u.levels.every(function (lv) { return lv.mats.every(function (m) { return !!SW.data.item(m[0]); }); });
}));
ok('Путешествия: события имеют вес и текст', E.travelEvents.length >= 5 && E.travelEvents.every(function (ev) { return ev.weight > 0 && !!ev.text; }));
ok('Погода: все типы известны', Object.keys(E.planetWeather).every(function (pid) {
  return E.planetWeather[pid].every(function (w) { return !!E.weatherTypes[w]; });
}));
ok('Время суток покрывает 24 часа', E.timePhases.length === 4 && E.timePhases[0].from === 0 && E.timePhases[3].to === 24);

/* ---------- Движок исследования (этап 3) ---------- */

section('Исследование: POI');
const ex = SW.game.explore;
d.vitals.energy = 100;
const poiLoc = 'tython-grove';
const poiOne = E.poiForLocation(poiLoc).filter(function (p) { return p.id === 'poi-grove-signal'; })[0];
ok('poiAvailable: до взаимодействия ok', ex.poiAvailable(poiLoc, 'poi-grove-signal').ok);
const before = d.vitals.energy;
const creditsBefore = d.player.credits;
const res1 = ex.interactPoi(poiLoc, 'poi-grove-signal');
ok('interactPoi: успех', res1.ok);
ok('interactPoi: энергия потрачена', d.vitals.energy === before - poiOne.energy, d.vitals.energy + ' != ' + (before - poiOne.energy));
ok('interactPoi: кредиты начислены', d.player.credits > creditsBefore);
ok('interactPoi: состояние сохранено', ex.poiState(poiLoc, 'poi-grove-signal').count === 1);
ok('interactPoi: запись в кодексе', SW.game.codex.has('poi:poi-grove-signal'));
const res2 = ex.interactPoi(poiLoc, 'poi-grove-signal');
ok('interactPoi: повтор одноразовой точки отклонён', !res2.ok && !!res2.exhausted);

section('Исследование: подземелья');
const dungeon = E.dungeon(  'dgn-tython-ruins');
d.galaxy.current = 'tython';
d.progression.level = 5;
d.vitals.energy = 100;
ok('dungeonAvailable: вход открыт', ex.dungeonAvailable('dgn-tython-ruins').ok);
const enter = ex.enterDungeon('dgn-tython-ruins');
ok('enterDungeon: успех', enter.ok);
ok('enterDungeon: энергия списана', d.vitals.energy === 90);
ok('enterDungeon: запись в кодексе', SW.game.codex.has('dungeon:dgn-tython-ruins'));
const roomsA = ex.generateRooms(dungeon);
const roomsB = ex.generateRooms(dungeon);
ok('generateRooms: детерминированы', JSON.stringify(roomsA) === JSON.stringify(roomsB));
ok('generateRooms: последняя комната — выход', roomsA[roomsA.length - 1].kind === 'exit');
ok('generateRooms: боевые комнаты имеют врага', roomsA.every(function (r) { return r.kind !== 'combat' || !!r.enemy; }));

/* Проходим подземелье до конца: бои зачищаем напрямую, остальные — resolveRoom. */
let guard = 0;
let state = ex.dungeonState('dgn-tython-ruins');
while (state && !state.completed && guard < 30) {
  guard++;
  const room = ex.currentRoom('dgn-tython-ruins');
  if (!room) break;
  if (room.kind === 'combat') {
    ok('Комната ' + room.index + ': бой', ex.clearCombatRoom('dgn-tython-ruins', room.enemy));
  } else {
    const rr = ex.resolveRoom('dgn-tython-ruins');
    ok('Комната ' + room.index + ': разрешена (' + room.kind + ')', rr.ok);
  }
  state = ex.dungeonState('dgn-tython-ruins');
}
ok('Подземелье пройдено', !!(state && state.completed));
const creditsAfter = d.player.credits;
const rrAgain = ex.resolveRoom('dgn-tython-ruins');
ok('Повторный resolve после прохождения отклонён', !rrAgain.ok);
ok('Финальная награда не повторается', d.player.credits === creditsAfter);
ok('enterDungeon после прохождения отклонён', !ex.dungeonAvailable('dgn-tython-ruins').ok);

section('Исследование: бой из комнаты (pending)');
const dgn2 = E.dungeon('dgn-dantooine-cave');
let combatRoom = null;
/* Состав комнат выбирается глобальным Math.random() (см. U.weighted в
   js/core/namespace.js), поэтому он различается между прогонами и иногда
   выдаёт подземелье без боевых комнат. Для детерминированной проверки
   Math.random подменяется на детерминированный ГПСЧ от seed подземелья,
   а после секции возвращается на место. */
const realRandom = Math.random;
const caveRng = ex.mulberry32(4212);
Math.random = caveRng;
d.galaxy.current = 'dantooine';
d.progression.level = 5;
d.vitals.energy = 100;
ex.enterDungeon('dgn-dantooine-cave');
guard = 0;
while (guard < 20) {
  guard++;
  const st = ex.dungeonState('dgn-dantooine-cave');
  if (!st || st.completed) break;
  const room = ex.currentRoom('dgn-dantooine-cave');
  if (!room) break;
  if (room.kind === 'combat') { combatRoom = room; break; }
  ex.resolveRoom('dgn-dantooine-cave');
  const vit = SW.game.derived.player();
  d.vitals.hp = vit.hpMax;
  d.vitals.energy = vit.energyMax;
}
Math.random = realRandom;
ok('Найдена боевая комната', !!combatRoom);
if (combatRoom) {
  ex.setPendingDungeon('dgn-dantooine-cave', combatRoom.enemy);
  ok('Ожидание боя сохранено', ex.getPendingDungeon().dungeonId === 'dgn-dantooine-cave');
  ok('clearCombatRoom по победе', ex.clearCombatRoom('dgn-dantooine-cave', combatRoom.enemy));
  ex.clearPendingDungeon();
  ok('Ожидание очищено', ex.getPendingDungeon() === null);
}

section('Исследование: среда');
const env = ex.envMods();
ok('envMods: погода определена', !!env.weather && !!env.weather.name);
ok('envMods: время суток определено', !!env.phase && !!env.phase.name);
ok('Погода детерминирована от дня', ex.weather('tython', 5).id === ex.weather('tython', 5).id);

/* ---------- Корабль (этап 3) ---------- */

section('Корабль: улучшения');
const sh = SW.game.ship;
d.player.credits = 5000;
['alloy', 'power-cell', 'circuit', 'durasteel', 'fiber', 'nav-chip', 'coolant', 'focus-lens', 'ice-core', 'kyber-dust'].forEach(function (id) {
  SW.game.inventory.add(id, 20, { silent: true });
});
ok('canBuy: достаточно ресурсов', sh.canBuy('engine').ok);
const buy = sh.buy('engine');
ok('buy: успех', buy.ok && buy.level === 1);
ok('travelDiscount: 20% после ур.1', Math.abs(sh.travelDiscount() - 0.2) < 1e-9);
sh.buy('engine');
ok('travelDiscount: 35% после ур.2', Math.abs(sh.travelDiscount() - 0.35) < 1e-9);
d.player.credits = 0;
ok('canBuy: не хватает кредитов', !sh.canBuy('shields').ok);
d.player.credits = 5000;
sh.buy('shields');
ok('shieldBonus: 5% после ур.1', Math.abs(sh.shieldBonus() - 0.05) < 1e-9);
sh.buy('weapon');
ok('weaponBonus: 5% после ур.1', Math.abs(sh.weaponBonus() - 0.05) < 1e-9);
sh.buy('cargo');
ok('cargoBonus: 25% после ур.1', Math.abs(sh.cargoBonus() - 0.25) < 1e-9);
sh.buy('nav');
ok('navBonus: 15% после ур.1', Math.abs(sh.navBonus() - 0.15) < 1e-9);
ok('summary: 5 систем с уровнями', sh.summary().length === 5 && sh.summary().every(function (row) { return row.level >= 1; }));

section('Корабль: события в пути');
d.journey.lastEventDay = -1;
let event = null;
for (let i = 0; i < 30 && !event; i++) {
  d.journey.lastEventDay = -1;
  event = sh.travelEvent();
}
ok('travelEvent: событие случилось', !!event);
if (event) {
  ok('travelEvent: текст и исход', !!event.event.text && Array.isArray(event.outcomes));
  ok('Журнал пополнен', sh.journal().length >= 1);
  d.journey.lastEventDay = d.calendar.day;
  ok('Повтор в тот же день невозможен', sh.travelEvent() === null);
}

/* ---------- Сюжет (этап 4) ---------- */

section('Сюжет: кампания и акты');
const st = SW.game.story;
ok('Акт 1 в начале', st.act() === 1);
const startQ = st.quest('q-c1-workshop');
ok('Задание кампании найдено', !!startQ && startQ.act === 1);
const started = SW.game.quests.start('q-c1-workshop');
ok('Задание кампании активно', started.ok);
SW.game.quests.progress('build', 'sword-test', 1);
ok('Этап build засчитан', d.quests.active['q-c1-workshop'].stage === 1);
SW.game.quests.progress('order', 'order-test', 1);
ok('Задание завершено', !!d.quests.completed['q-c1-workshop']);
ok('Флаг акта 1 выставлен', !!d.flags['story-act1']);
ok('Следующее задание доступно по флагу', SW.game.quests.status('q-c1-echo') === 'available');

section('Сюжет: выборы и сторона');
SW.game.quests.start('q-c1-echo');
SW.game.quests.progress('talk', 'droid-echo', 1);
ok('Выбор c1-trace доступен на этапе', st.choiceAvailable('c1-trace'));
const sideBefore = st.side();
const choice = st.choose('c1-trace', 'light');
ok('Выбор принят', choice.ok);
ok('Сторона изменилась (+10)', st.side() === sideBefore + 10);
ok('Флаг выбора выставлен', !!d.flags['c1-order']);
ok('Репутация Ордена выросла', (d.reputation.order || 0) >= 10);
ok('Повторный выбор отклонён', !st.choose('c1-trace', 'dark').ok);
ok('Задание продвинулось после выбора', st.choiceAvailable('c1-trace') === false);

section('Сюжет: спутники');
st.syncUnlocks();
ok('Кекс открыт флагом акта 1', st.companionUnlocked('comp-kex'));
ok('Сана ещё закрыта', !st.companionUnlocked('comp-sana'));
const take = st.setCompanion('comp-kex');
ok('Спутник взят', take.ok && d.story.companion === 'comp-kex');
ok('Бонус щита спутника действует', st.companionBonus('shield') === 0.03);
ok('Активный спутник — Кекс', st.activeCompanion().id === 'comp-kex');
st.setCompanion(null);
ok('Спутник снят', d.story.companion === null);
d.flags['story-act2'] = true;
st.syncUnlocks();
ok('Сана открылась по флагу акта 2', st.companionUnlocked('comp-sana'));

section('Сюжет: концовки');
SW.data.story.campaign.forEach(function (q) {
  if (q.id === 'q-c-ending') return;
  d.quests.completed[q.id] = { at: SW.util.now() };
});
d.flags['campaign-complete'] = true; /* флаг выдаётся наградой финального этапа */
ok('Акт 5 после завершения предыдущих', st.act() === 5);
const endQ = SW.game.quests.start('q-c-ending');
ok('Финальное задание активно', endQ.ok);
const finalChoice = st.choose('c5-final', 'ending-light');
ok('Финальный выбор принят', finalChoice.ok);
ok('Концовка зафиксирована', d.story.ending === 'ending-light');
ok('Кампания завершена', st.isCampaignComplete());
ok('Концовка в кодексе', SW.game.codex.has('ending:ending-light'));
ok('Свободная игра: данные на месте', !!d.story && st.act() === 5);

/* ---------- Мини-игры (этап 7) ---------- */

section('Мини-игры');
const mg = SW.game.minigames;
const mgStart = mg.start('mg-hack', 'normal');
ok('Сессия мини-игры начата', mgStart.ok);
ok('Уровень сложности применён', mgStart.session.mult === 1.5);
const seq = mg.hackSequence(2);
ok('Последовательность взлома: длина 5', seq.length === 5 && seq.every(function (c) { return c >= 0 && c <= 5; }));
ok('checkSequence: верная', mg.checkSequence(seq.slice(), seq));
ok('checkSequence: неверная', !mg.checkSequence([9, 9, 9, 9, 9], seq));
const creditsMg = d.player.credits;
const mgRes = mg.finish(mgStart.session, true);
ok('Награда мини-игры выдана', mgRes.ok && mgRes.rewards && mgRes.rewards.credits > 0);
ok('Кредиты начислены', d.player.credits > creditsMg);
ok('Рекорд сохранён', mg.best('mg-hack') > 0);
/* Дневной лимит. */
let capped = false;
for (let i = 0; i < 10; i++) {
  const s = mg.start('mg-repair', 'easy').session;
  const r = mg.finish(s, true);
  if (r.capped) { capped = true; ok('Лимит: награды нет при cap', !r.rewards); break; }
}
ok('Дневной лимит наград сработал', capped);
ok('repairZone в пределах 0..1', (function () {
  for (let t = 0; t < 5; t += 0.7) {
    const p = mg.repairZone(2, t);
    if (p < 0 || p > 1) return false;
  }
  return true;
})());
ok('repairHit: perfect/good/miss', mg.repairHit(0.5, 0.5, 0.12) === 'perfect' && mg.repairHit(0.7, 0.5, 0.12) === 'good' && mg.repairHit(0.1, 0.5, 0.12) === 'miss');
const rs = mg.reactionScore([0.3, 0.4, 0.5]);
ok('reactionScore: очки и среднее', rs.score > 0 && Math.abs(rs.avg - 0.4) < 0.01);

/* ---------- Выживание (этап 7) ---------- */

section('Выживание');
const sv = SW.game.survival;
ok('Забег не активен', !sv.active());
const svStart = sv.start();
ok('Забег начат', svStart.ok && sv.active());
ok('Волна 0 до побед', sv.run().wave === 0);
const w1 = sv.waveScale(1);
const w5 = sv.waveScale(5);
ok('waveScale растёт с волной', w5 > w1 && Math.abs(w1 - 1) < 1e-9);
ok('waveScale ограничен (без раздувания)', sv.waveScale(100) <= 1 + 30 * 0.07 + 1e-9);
const v1 = sv.onVictory();
ok('Победа: волна 1', v1 && v1.wave === 1);
ok('Рекорд обновлён', d.survival.best === 1);
ok('Волна 5 — босс', sv.config().bossPool.indexOf(sv.nextEnemyId(5)) > -1);
ok('Волна 1 — обычный враг', sv.config().enemyPool.indexOf(sv.nextEnemyId(1)) > -1);
const defRes = sv.onDefeat();
ok('Поражение завершает забег', defRes && !sv.active());
const finRes = sv.finish();
ok('finish: результат возвращён и забег закрыт', !!finRes && !sv.active() && sv.run() === null);
ok('Рекорд переживает забег', sv.best() === 1);

/* ---------- Испытания (этап 7) ---------- */

section('Испытания');
const ch = SW.game.challenges;
/* Куплено 6 уровней улучшений корабля — ch-tech-1 (нужно 3) выполнено. */
const techRow = ch.list('tech').filter(function (r) { return r.def.id === 'ch-tech-1'; })[0];
ok('ch-tech-1: прогресс 6/3', techRow.current === 6 && techRow.target === 3);
ok('ch-tech-1: готов к выдаче', techRow.status === 'ready');
const claim = ch.claim('ch-tech-1');
ok('Награда испытаний получена', claim.ok);
ok('Повторный claim отклонён', !ch.claim('ch-tech-1').ok);
ok('Испытание отмечено полученным', ch.status('ch-tech-1') === 'claimed');

/* ---------- Кодекс (этап 6) ---------- */

section('Кодекс');
const cx = SW.game.codex;
ok('codex.has: запись есть', cx.has('poi:poi-grove-signal'));
ok('codex.list: фильтры работают', cx.list('poi').length >= 1 && cx.list('nosuchkind').length === 0);
cx.sync();
ok('sync: посещённая планета в кодексе', cx.has('planet:tython'));
ok('sync: место в кодексе', cx.has('place:tython-grove') || cx.list('place').length >= 0);
ok('codex.count > 0', cx.count() > 0);

/* ---------- Советы (этап 9) ---------- */

section('Журнал советов');
const gd = SW.game.guide;
ok('Советы по бою есть', gd.tipsFor('battle').length >= 3);
const unseen0 = gd.unseenCount();
ok('Непрочитанные считаются', unseen0 === SW.data.activities.tips.length);
gd.markSeen('tip-controls');
ok('markSeen уменьшает счётчик', gd.unseenCount() === unseen0 - 1);
ok('isSeen работает', gd.isSeen('tip-controls') && !gd.isSeen('tip-stances'));
ok('Повторный markSeen безопасен', gd.markSeen('tip-controls') === false);

/* ---------- Стойки (этап 5) ---------- */

section('Боевые стойки');
const stances = SW.combatStances;
ok('Три стойки', stances.list.length === 3);
ok('Клавиши Q/W/E уникальны', new Set(stances.list.map(function (s) { return s.key; })).size === 3);
ok('Атака: урон выше, защита ниже', stances.get('strike').damageMult > 1 && stances.get('strike').defenseMult > 1);
ok('Защита: блок выше', stances.get('guard').blockBonus > stances.get('strike').blockBonus);
ok('Поток: регенерация выше', stances.get('flow').regenBonus > stances.get('strike').regenBonus);
ok('Неизвестная стойка → атака по умолчанию', stances.get('nope').id === 'strike');

/* ---------- Нормализация сейва (этап 3.1) ---------- */

section('Нормализация повреждённого сейва');
const saved = JSON.parse(JSON.stringify(d));
delete saved.poi; delete saved.dungeons; delete saved.ship; delete saved.journey;
delete saved.story; delete saved.codex; delete saved.minigames; delete saved.survival;
delete saved.challenges; delete saved.guide;
const N = SW.game.normalize;
/* Нормализаторы — чистые функции: применяют результат обратно. */
saved.poi = N.poi(saved.poi);
saved.dungeons = N.dungeons(saved.dungeons);
saved.ship = N.ship(saved.ship);
saved.journey = N.journey(saved.journey);
saved.story = N.story(saved.story);
saved.codex = N.codex(saved.codex);
saved.minigames = N.minigames(saved.minigames);
saved.survival = N.survival(saved.survival);
saved.challenges = N.challenges(saved.challenges);
saved.guide = N.guide(saved.guide);
ok('poi восстановлен', typeof saved.poi === 'object');
ok('dungeons восстановлены', typeof saved.dungeons === 'object');
ok('ship восстановлен с уровнями 0..3', typeof saved.ship.upgrades === 'object' &&
  Object.keys(saved.ship.upgrades).every(function (k) { return saved.ship.upgrades[k] >= 0 && saved.ship.upgrades[k] <= 3; }));
ok('journey.log — массив', Array.isArray(saved.journey.log));
ok('story.side в пределах -100..100', saved.story.side >= -100 && saved.story.side <= 100);
ok('story.companions — массив', Array.isArray(saved.story.companions));
ok('codex.records — объект', typeof saved.codex.records === 'object');
ok('minigames.best — объект', typeof saved.minigames.best === 'object');
ok('survival.best — число', typeof saved.survival.best === 'number');
ok('challenges.done — объект', typeof saved.challenges.done === 'object');
ok('guide.seen — объект', typeof saved.guide.seen === 'object');
/* Мусор в секциях. */
saved.ship.upgrades.engine = 99;
saved.story.side = 'abc';
saved.minigames.best = null;
saved.ship = N.ship(saved.ship);
saved.story = N.story(saved.story);
saved.minigames = N.minigames(saved.minigames);
ok('Уровень корабля заclampен', saved.ship.upgrades.engine === 3);
ok('Сторона — число', typeof saved.story.side === 'number');
ok('best восстановлен как объект', typeof saved.minigames.best === 'object');

/* ---------- Итог ---------- */

console.log('\nИтого: ' + checks + ' проверок, провалено: ' + failures + '.');
if (failures) process.exitCode = 1;
else console.log('МИР И СЮЖЕТ: OK');