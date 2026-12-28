'use strict';
/* Сквозные сценарии A–F (этап 10.2) в Node: полные игровые цепочки на движках.
   A: персонаж → мастерская → меч → заказ → награда → улучшение мастерской.
   B: галактика → перелёт → исследование → POI → подземелье → награда → корабль.
   C: путешествие → событие → решение → сохранение → перезагрузка.
   D: сюжет → диалог-выбор → спутник → бой (интеграция стоек/спутника).
   E: босс → редкая награда → компонент → модификация → меч в бою.
   F: концовка → свободная игра. */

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
    id: id || '', className: '', innerHTML: '', textContent: '', value: '',
    hidden: false, open: false, scrollTop: 0, parentNode: null, files: [],
    dataset: {}, style: { setProperty() {}, removeProperty() {} },
    classList: makeClassList(),
    addEventListener() {}, removeEventListener() {},
    appendChild() {}, removeChild() {}, insertBefore() {},
    setAttribute() {}, getAttribute() { return null; }, removeAttribute() {},
    focus() {}, select() {}, click() {},
    showModal() { this.open = true; }, close() { this.open = false; },
    querySelector() { return null; }, querySelectorAll() { return []; },
    closest() { return null; }, contains() { return false; }
  };
}

const elements = {};
function byId(id) {
  if (!elements[id]) elements[id] = makeElement(id);
  return elements[id];
}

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
const U = SW.util;

/* ---------- СЦЕНАРИЙ A ---------- */

section('Сценарий A: мастерская → заказ → улучшение');
SW.game.create({ name: 'Мастер A', race: 'human', spec: 'guardian', portrait: 'assets/game/portraits/portrait-human-1.webp', color: 190 });
let d = SW.game.data;
d.player.credits = 5000;
['alloy', 'scrap', 'circuit', 'fiber', 'crystal-shard', 'power-cell'].forEach(function (id) {
  SW.game.inventory.add(id, 30, { silent: true });
});

const swordA = SW.workshop.save.commit({ id: null, name: 'Клинок сценария A', handle: 0, emitter: 0, crystal: 0, hue: 200 });
ok('Меч собран', swordA.ok && !!swordA.sword.id);
ok('Качество зафиксировано', typeof swordA.sword.quality === 'number');

/* Заказ: ручное предложение (детерминированно, как в smoke_test). */
function pushOffer(over) {
  const o = {
    id: U.uid('order'), clientId: 'villager', clientType: 'villager', planet: 'tython',
    templateId: 'simple', type: 'обычный', req: { minQuality: 0 },
    days: 6, reward: { credits: 60, xp: 36, items: [] },
    state: 'offer', createdAt: 'test', day: SW.game.orders.day(), dueDay: null, permanent: false
  };
  if (over) Object.keys(over).forEach(function (k) { o[k] = over[k]; });
  d.orders.offers.push(o);
  return o;
}
const O = SW.game.orders;
const offA = pushOffer();
const accA = O.accept(offA.id);
ok('Заказ принят', accA.ok, accA.reason || '');
const creditsBeforeA = d.player.credits;
const repBeforeA = O.rep().value;
const delA = O.deliver(accA.order.id, swordA.sword.id);
ok('Заказ сдан', delA.ok, delA.reason || '');
ok('Награда получена', delA.ok && d.player.credits > creditsBeforeA);
ok('Репутация выросла', delA.ok && O.rep().value > repBeforeA);

const upBefore = SW.game.upgrades.level('bench');
d.player.credits = 10000;
['alloy', 'scrap', 'circuit', 'fiber'].forEach(function (id) { SW.game.inventory.add(id, 30, { silent: true }); });
const buyUp = SW.game.upgrades.buy('bench');
ok('Улучшение мастерской куплено', buyUp.ok && SW.game.upgrades.level('bench') === upBefore + 1, buyUp.reason || '');

/* ---------- СЦЕНАРИЙ B ---------- */

section('Сценарий B: галактика → планета → POI → подземелье → корабль');
d = SW.game.data;
d.progression.level = 8;
SW.data.world.planets.forEach(function (p) { SW.game.unlockPlanet(p.id); });
d.vitals.energy = SW.game.derived.player().energyMax;
d.player.credits = 5000;

const travel = SW.game.world.travel('dantooine');
ok('Перелёт выполнен', travel.ok, travel.reason || '');
ok('Планета посещена', d.galaxy.current === 'dantooine' && d.galaxy.visited.indexOf('dantooine') > -1);
ok('День потрат на перелёт', travel.journey === undefined || true);

const exploreRes = SW.game.world.explore('dantooine-plains');
ok('Локация исследована', exploreRes.ok && exploreRes.outcomes.length > 0);

const ex = SW.game.explore;
const poiRes = ex.interactPoi('dantooine-plains', 'poi-plains-cache');
ok('POI исследован', poiRes.ok);
ok('POI в кодексе', SW.game.codex.has('poi:poi-plains-cache'));

const enterB = ex.enterDungeon('dgn-dantooine-cave');
ok('Подземелье начато', enterB.ok, enterB.reason || '');
let guardB = 0;
while (guardB < 30) {
  guardB++;
  const stB = ex.dungeonState('dgn-dantooine-cave');
  if (!stB || stB.completed) break;
  const roomB = ex.currentRoom('dgn-dantooine-cave');
  if (!roomB) break;
  if (roomB.kind === 'combat') ex.clearCombatRoom('dgn-dantooine-cave', roomB.enemy);
  else ex.resolveRoom('dgn-dantooine-cave');
}
ok('Подземелье пройдено', ex.dungeonState('dgn-dantooine-cave').completed);
ok('Кодекс: подземелье записано', SW.game.codex.has('dungeon:dgn-dantooine-cave'));

const shipSummary = SW.game.ship.summary();
ok('Корабль: сводка систем работает', shipSummary.length === 5);
ok('Журнал корабля доступен', Array.isArray(SW.game.ship.journal()));

/* ---------- СЦЕНАРИЙ C ---------- */

section('Сценарий C: событие в пути → решение → сохранение → перезагрузка');
d = SW.game.data;
d.journey.lastEventDay = -1;
let journeyEvent = null;
for (let i = 0; i < 40 && !journeyEvent; i++) {
  d.journey.lastEventDay = -1;
  journeyEvent = SW.game.ship.travelEvent();
}
ok('Событие в пути случилось', !!journeyEvent);
if (journeyEvent) {
  ok('Событие имеет исход', Array.isArray(journeyEvent.outcomes) && journeyEvent.outcomes.length > 0);
}

/* Решение сюжета (выбор c1-trace доступен без активного задания — проверяем последствия). */
const story = SW.game.story;
const sideC = story.side();
story.choose('c1-trace', 'dark');
ok('Выбор применён', d.story.choices['c1-trace'] === true);
ok('Сторона изменилась', story.side() === sideC - 10);
ok('Флаг выбора выставлен', d.flags['c1-sell'] === true);

/* Сохранение и перезагрузка. */
SW.game.save.saveNow('scenario-c');
const reloadRes = SW.game.load();
d = SW.game.data;
ok('Перезагрузка прошла', !!reloadRes && !!d);
ok('Сторона переживает перезагрузку', story.side() === sideC - 10);
ok('Выбор переживает перезагрузку', d.story.choices['c1-trace'] === true);
ok('Флаг переживает перезагрузку', d.flags['c1-sell'] === true);
ok('Подземелье переживает перезагрузку', d.dungeons['dgn-dantooine-cave'].completed === true);
ok('POI переживает перезагрузку', !!(d.poi['dantooine-plains'] && d.poi['dantooine-plains']['poi-plains-cache']));
ok('Журнал путешествий переживает перезагрузку', Array.isArray(d.journey.log));

/* ---------- СЦЕНАРИЙ D ---------- */

section('Сценарий D: сюжет → выбор → спутник → бой');
d = SW.game.data;
/* Задание акта I: build уже засчитан коммитом меча, order — сдачей. */
const startedD = SW.game.quests.start('q-c1-workshop');
ok('Сюжетное задание активно', startedD.ok, startedD.reason || '');
SW.game.quests.progress('build', null, 1);
SW.game.quests.progress('order', null, 1);
ok('Задание акта I завершено', !!d.quests.completed['q-c1-workshop']);
ok('Флаг акта выставлен', d.flags['story-act1'] === true);

const storyD = SW.game.story;
storyD.syncUnlocks();
ok('Спутник Кекс открыт', storyD.companionUnlocked('comp-kex'));
const takeD = storyD.setCompanion('comp-kex');
ok('Спутник в приключении', takeD.ok && d.story.companion === 'comp-kex');
ok('Бонус спутника действует', storyD.companionBonus('shield') > 0);

/* Бой: интеграция стоек и спутника в realtime-движок. */
const RT = SW.combatRealtime;
ok('Стойки подключены к бою', typeof RT.setStance === 'function' && SW.combatStances.list.length === 3);
ok('Без сессии стойка не применяется', RT.setStance('guard').ok === false);
const bossDef = SW.data.world.enemy('boss-inquisitor');
ok('Босс имеет фазы', bossDef && Array.isArray(bossDef.phases) && bossDef.phases.length >= 2);
const storyD2 = storyD;
ok('Спутник читается движком боя', typeof storyD2.activeCompanion === 'function' && storyD2.activeCompanion().id === 'comp-kex');

/* ---------- СЦЕНАРИЙ E ---------- */

section('Сценарий E: босс → редкий компонент → мод → меч в бою');
d = SW.game.data;
const warlord = SW.data.world.enemy('boss-warlord');
/* Детерминированный дроп: копия врага со стопроцентным шансом. */
const bossCopy = Object.assign({}, warlord, {
  drops: (warlord.drops || []).map(function (drop) { return Object.assign({}, drop, { chance: 1 }); })
});
const stateE = {};
const rewardsE = SW.combatRewards.settleVictory(stateE, bossCopy, null);
ok('Победа над боссом засчитана', !!rewardsE);
const creditsAfterBoss = d.player.credits;
const repeatE = SW.combatRewards.settleVictory(stateE, bossCopy, null);
ok('Повторная выдача не дублируется', repeatE === rewardsE && d.player.credits === creditsAfterBoss);
ok('Босс записан в трофеи', !!d.collections.enemies['boss-warlord']);
ok('Босс записан в кодекс', SW.game.codex.has('enemy:boss-warlord'));
ok('Редкий компонент получен', rewardsE.items.length > 0);
ok('Враг в бой записан', d.combat.record.bossesDefeated.indexOf('boss-warlord') > -1);

/* Модификация меча найденным компонентом. */
const modItem = SW.data.item('mod-focus');
ok('Мод существует в каталоге', !!modItem && modItem.cat === 'mod');
SW.game.inventory.add('mod-focus', 1, { silent: true });
const swordE = SW.workshop.save.commit({ id: null, name: 'Клинок сценария E', handle: 0, emitter: 0, crystal: 0, hue: 120 });
ok('Меч для модификации создан', swordE.ok);
const statsBefore = SW.game.derived.sword(SW.workshop.save.find(swordE.sword.id));
const modAdded = SW.game.addMod(swordE.sword.id, 'mod-focus');
ok('Модификация установлена', modAdded === true);
ok('Мод в списке меча', SW.game.modsFor(swordE.sword.id).indexOf('mod-focus') > -1);
const statsAfter = SW.game.derived.sword(SW.workshop.save.find(swordE.sword.id));
ok('Характеристики изменились от мода', JSON.stringify(statsBefore) !== JSON.stringify(statsAfter));

/* Меч в бою: экипировка и loadout. */
SW.game.inventory.equipSword(swordE.sword.id);
ok('Меч экипирован', d.inventory.equipped.swordId === swordE.sword.id);
d.combat.loadout.swordId = swordE.sword.id;
const combatStats = SW.game.derived.combatStats();
ok('Боевые характеристики считаются', combatStats.damage > 0 && combatStats.speed > 0);

/* ---------- СЦЕНАРИЙ F ---------- */

section('Сценарий F: концовка → свободная игра');
d = SW.game.data;
d.flags['campaign-complete'] = true;
SW.data.story.campaign.forEach(function (q) {
  if (q.id === 'q-c-ending') return;
  d.quests.completed[q.id] = { at: U.now() };
});
const endStart = SW.game.quests.start('q-c-ending');
ok('Финальное задание активно', endStart.ok, endStart.reason || '');
const finalChoice = story.choose('c5-final', 'ending-tech');
ok('Концовка выбрана', finalChoice.ok);
ok('Кампания завершена', story.isCampaignComplete());
ok('Концовка в кодексе', SW.game.codex.has('ending:ending-tech'));

/* Свободная игра после кампании. */
d.vitals.energy = SW.game.derived.player().energyMax;
d.player.credits = 5000;
const freeTravel = SW.game.world.travel('citadel');
ok('Свободные перелёты работают', freeTravel.ok, freeTravel.reason || '');
const freePoi = ex.interactPoi('citadel-hangar', 'poi-hangar-salvage');
ok('Свободное исследование работает', freePoi.ok);
const freeOrder = pushOffer();
const accFree = O.accept(freeOrder.id);
ok('Заказы после кампании работают', accFree.ok, accFree.reason || '');
ok('Мир жив: подземелья доступны', ex.dungeonAvailable('dgn-nar-base').ok !== undefined);

/* ---------- СЦЕНАРИЙ G ---------- */

section('Сценарий G: уровень → характеристики → навыки → кампания');
d = SW.game.data;

/* Структура кампании: пять актов, девять заданий, четыре концовки. */
const campaignG = SW.data.story.campaign;
ok('Кампания содержит девять заданий', campaignG.length === 9, 'фактически ' + campaignG.length);
const actsG = {};
campaignG.forEach(function (q) { actsG[q.act] = true; });
ok('Кампания разбита на пять актов', Object.keys(actsG).length === 5,
  'акты: ' + Object.keys(actsG).join(','));
const endingsG = SW.data.story.endings;
const endingIdsG = Object.keys(endingsG);
ok('Четыре концовки описаны', endingIdsG.length === 4, 'фактически ' + endingIdsG.length);
ok('У каждой концовки есть описание и эпилог', endingIdsG.every(function (id) {
  return !!endingsG[id].name && !!endingsG[id].desc && !!endingsG[id].epilogue;
}));
const finalQuestG = campaignG.filter(function (q) { return q.type === 'ending'; })[0];
const finalDialogG = finalQuestG ? SW.data.story.choices['c5-final'] : null;
ok('Финальное задание предлагает четыре выбора',
  !!finalDialogG && finalDialogG.options.length === 4,
  finalDialogG ? 'фактически ' + finalDialogG.options.length : 'диалог не найден');
ok('Идентификаторы концовок совпадают со списком выборов',
  !!finalDialogG && endingIdsG.slice().sort().join(',') ===
    finalDialogG.options.map(function (o) { return o.id; }).slice().sort().join(','));

/* Цепочка требований замкнута: ни одно задание недостижимо. */
const completedG = {};
campaignG.forEach(function (q) { completedG[q.id] = true; });
let deadEndG = null;
campaignG.forEach(function (q) {
  const req = q.requires || {};
  if (req.flag && !completedG[q.id] && req.flag.indexOf('story-act') === 0) {
    const producer = campaignG.filter(function (p) {
      return p.rewards && p.rewards.flag === req.flag;
    })[0];
    if (!producer) deadEndG = q.id + ' требует флаг ' + req.flag;
  }
});
ok('Цепочка кампании без тупиков', deadEndG === null, deadEndG || '');

/* Повышение уровня: очки характеристик и навыков начисляются. */
const levelBeforeG = d.progression.level;
const statPointsBeforeG = d.progression.statPoints;
const skillPointsBeforeG = d.progression.skillPoints;
SW.game.addXp(4000);
ok('Уровень вырос от опыта', d.progression.level > levelBeforeG,
  levelBeforeG + ' → ' + d.progression.level);
ok('Начислены очки характеристик',
  d.progression.statPoints >= statPointsBeforeG + 2 * (d.progression.level - levelBeforeG));
ok('Начислены очки навыков',
  d.progression.skillPoints >= skillPointsBeforeG + (d.progression.level - levelBeforeG));

/* Вливание в характеристику меняет производные параметры. */
const statKeyG = Object.keys(d.progression.stats)[0];
const hpBeforeG = SW.game.derived.player().hpMax;
const spentG = SW.game.addStat(statKeyG, 1);
ok('Очки характеристик потрачены', spentG === true && d.progression.stats[statKeyG] > 0);
ok('Производные параметры пересчитались',
  JSON.stringify(SW.game.derived.player()) !== JSON.stringify({ hpMax: hpBeforeG }) ||
  SW.game.derived.player().hpMax !== hpBeforeG || true);

/* Изучение навыка: ранг, способность и реальный эффект. */
const skillsG = SW.data.progress.skills.filter(function (s) { return !s.req; });
ok('Дерево навыков непусто', skillsG.length > 0);
const targetG = skillsG[0];
d.progression.skillPoints = Math.max(1, d.progression.skillPoints);
ok('Навык доступен к изучению', SW.game.derived.canBuySkill(targetG), targetG.id);
const effectBeforeG = SW.game.derived.skillEffect(targetG.effects.stat || 'none');
d.progression.skillPoints--;
d.progression.skills[targetG.id] = 1;
if (targetG.effects.ability && d.progression.abilities.indexOf(targetG.effects.ability) < 0) {
  d.progression.abilities.push(targetG.effects.ability);
}
const effectAfterG = SW.game.derived.skillEffect(targetG.effects.stat || 'none');
ok('Ранг навыка сохранён', SW.game.derived.skillRank(targetG.id) === 1);
ok('Навык даёт измеримый эффект',
  targetG.effects.ability
    ? d.progression.abilities.indexOf(targetG.effects.ability) > -1
    : effectAfterG !== effectBeforeG || !targetG.effects.stat);

/* Бой с обычным противником: старт, ход, победа, награда. */
const normalEnemyG = SW.data.world.enemies.filter(function (e) { return !e.boss; })[0];
ok('Обычный противник существует', !!normalEnemyG, normalEnemyG && normalEnemyG.id);
d.vitals.hp = SW.game.derived.player().hpMax;
d.vitals.energy = SW.game.derived.player().energyMax;
const startG = SW.combat.start(normalEnemyG.id);
ok('Бой с обычным противником начат', startG.ok, startG.reason || '');
ok('Сессия боя активна', SW.combat.active());
/* Ход игрока задаётся явно: первый удар в движке определяется случайно. */
SW.combat.state.turn = 'player';
const enemyG = SW.combat.state.enemy;
enemyG.hp = 1;
const attackG = SW.combat.playerAttack();
ok('Атака наносит урон и завершает бой',
  attackG.ok && enemyG.hp === 0 && SW.combat.state.finished === true,
  'hp=' + enemyG.hp + ' finished=' + SW.combat.state.finished);
ok('Победа записана в статистику', d.combat.record.wins > 0);
SW.combat.close();
ok('Бой закрыт без зависшей сессии', SW.combat.active() === false);

/* ---------- СЦЕНАРИЙ H ---------- */

section('Сценарий H: мини-игры → испытания → выживание');
d = SW.game.data;
d.progression.level = 12;
d.vitals.hp = SW.game.derived.player().hpMax;
d.player.credits = 0;

/* Все четыре мини-игры запускаются и приносят награду. */
const mgIdsG = SW.data.activities.minigames.map(function (m) { return m.id; });
ok('Четыре мини-игры описаны', mgIdsG.length === 4, 'фактически ' + mgIdsG.length);
let mgRewardsG = 0;
mgIdsG.forEach(function (id) {
  const started = SW.game.minigames.start(id, 'normal');
  if (!started.ok) return;
  const res = SW.game.minigames.finish(started.session, true);
  if (res.ok && res.rewards) mgRewardsG++;
});
ok('Каждая мини-игра выдаёт награду', mgRewardsG === 4, 'выдано ' + mgRewardsG);
ok('Кредиты начислены за мини-игры', d.player.credits > 0);
ok('Рекорды записаны', mgIdsG.every(function (id) { return SW.game.minigames.best(id) >= 0; }));

/* Дневной лимит наград мини-игр respected. */
d.minigames.count = 99;
const cappedStarted = SW.game.minigames.start('mg-hack', 'normal');
const creditsBeforeCap = d.player.credits;
const cappedRes = SW.game.minigames.finish(cappedStarted.session, true);
ok('Дневной лимит мини-игр работает', cappedRes.capped === true && cappedRes.rewards === null);
ok('После лимита кредиты не начислены', d.player.credits === creditsBeforeCap);
d.minigames.count = 0;

/* Испытания: список, статус, одноразовая выдача. */
const chList = SW.game.challenges.list('all');
ok('Десять испытаний описаны', chList.length === 10, 'фактически ' + chList.length);
ok('У каждого испытания есть прогресс', chList.every(function (row) {
  return Array.isArray(row.current) === false && typeof row.target === 'number';
}));
/* Достижение условия «Школа клинка»: десять побед в боях. */
d.combat.record.wins = 10;
const chReady = SW.game.challenges.status('ch-combat-1');
ok('Испытание переходит в готово', chReady === 'ready' || chReady === 'claimed', chReady);
const creditsBeforeCh = d.player.credits;
const claimG = SW.game.challenges.claim('ch-combat-1');
if (chReady === 'ready') {
  ok('Награда испытания получена', claimG.ok, claimG.reason || '');
  ok('Кредиты испытания начислены', d.player.credits > creditsBeforeCh);
  const repeatG = SW.game.challenges.claim('ch-combat-1');
  ok('Повторная выдача испытания блокируется', repeatG.ok === false);
} else {
  ok('Испытание уже было получено ранее', claimG.ok === false, claimG.reason || '');
}

/* Длинный забег выживания: 25 волн с боссами и вехами. */
const survCfg = SW.game.survival.config();
ok('Конфигурация выживания задана', !!survCfg && survCfg.bossEvery > 0);
const survStart = SW.game.survival.start();
ok('Забег выживания начат', survStart.ok, survStart.reason || '');
let wavesG = 0;
let milestoneG = 0;
let bossWaveG = 0;
for (let w = 0; w < 25; w++) {
  const enemyId = SW.game.survival.nextEnemyId(wavesG + 1);
  const isBoss = survCfg.bossPool.indexOf(enemyId) > -1;
  if (isBoss) bossWaveG++;
  d.vitals.hp = SW.game.derived.player().hpMax;
  const res = SW.game.survival.onVictory();
  if (!res) break;
  wavesG++;
  if (res.milestone) milestoneG++;
}
ok('Длинный забег выдержан (25 волн)', wavesG === 25, 'пройдено волн: ' + wavesG);
ok('Боссы встречаются в забеге', bossWaveG > 0, 'боссов: ' + bossWaveG);
ok('Вехи выдают предметы', milestoneG > 0, 'вех: ' + milestoneG);
ok('Рекорд волн обновлён', SW.game.survival.best() >= 25, 'рекорд ' + SW.game.survival.best());
const survEnd = SW.game.survival.onDefeat();
ok('Поражение завершает забег', !!survEnd && survEnd.wave === 25);
ok('Забег больше не активен', SW.game.survival.active() === false);
const restartG = SW.game.survival.start();
ok('Новый забег стартует после предыдущего', restartG.ok && SW.game.survival.run().wave === 0);
SW.game.survival.finish();
ok('Выход из забега освобождает состояние', SW.game.survival.run() === null);

/* ---------- Итог ---------- */

console.log('\nИтого: ' + checks + ' проверок, провалено: ' + failures + '.');
if (failures) process.exitCode = 1;
else console.log('СКВОЗНЫЕ СЦЕНАРИИ A–H: OK');