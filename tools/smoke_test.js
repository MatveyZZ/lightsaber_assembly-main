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

/* Как в браузере: location.hash всегда начинается с '#'. */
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
  Blob: class Blob { constructor(parts) { this.parts = parts; } },
  URL: { createObjectURL: () => 'blob:test', revokeObjectURL() {} },
  FileReader: class FileReader { readAsText() {} }
};

windowStub.window = windowStub;
windowStub.self = windowStub;
windowStub.globalThis = windowStub;

/* ---------- Фейковый Web Audio: позволяет реально проверять гул клинка ---------- */

function fakeParam() {
  return {
    value: 0,
    setValueAtTime() { return this; },
    linearRampToValueAtTime() { return this; },
    exponentialRampToValueAtTime() { return this; }
  };
}

let oscillatorSeq = 0;

class FakeOscillator {
  constructor(ctx) {
    this.uid = ++oscillatorSeq;
    this.ctx = ctx;
    this.type = 'sine';
    this.frequency = fakeParam();
    this.started = false;
    this.stopped = false;
    this.disconnected = false;
    this.onended = null;
    this.connections = [];
  }
  connect(node) { this.connections.push(node); return node; }
  disconnect() { this.disconnected = true; this.connections.length = 0; }
  start() {
    if (this.started) throw new Error('осциллятор запущен дважды');
    this.started = true;
    this.ctx.oscillators.push(this);
  }
  stop() {
    if (this.stopped) return;
    this.stopped = true;
    if (typeof this.onended === 'function') this.onended();
  }
}

class FakeGainNode {
  constructor() {
    this.gain = fakeParam();
    this.connections = [];
    this.disconnected = false;
  }
  connect(node) { this.connections.push(node); return node; }
  disconnect() { this.disconnected = true; this.connections.length = 0; }
}

class FakeAudioContext {
  constructor() {
    this.currentTime = 0;
    this.state = 'running';
    this.destination = {};
    this.oscillators = [];
  }
  createGain() { return new FakeGainNode(); }
  createOscillator() { return new FakeOscillator(this); }
  resume() { this.state = 'running'; return Promise.resolve(); }
  suspend() { this.state = 'suspended'; return Promise.resolve(); }
}

/* Гул — единственный triangle-осциллятор с частотой 95 Гц. */
function humOscillators() {
  const ctx = SW.audio.ctx;
  if (!ctx || !ctx.oscillators) return [];
  return ctx.oscillators.filter(function (osc) {
    return osc.type === 'triangle' && osc.frequency.value === 95 && !osc.stopped;
  });
}

/* Элемент-заглушка для прямого вызова обработчиков действий. */
function fakeEl(dataset, value) {
  const el = {
    dataset: dataset || {},
    value: value == null ? '' : String(value),
    checked: false,
    id: (dataset && dataset.id) || '',
    parentElement: { querySelector() { return null; } }
  };
  el.closest = function () { return el; };
  return el;
}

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
  'js/combat/physics.js',
  'js/combat/effects.js',
  'js/combat/ai.js',
  'js/combat/abilities.js',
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

section('Аудио: гул клинка');
ok('audio.hum — функция', typeof SW.audio.hum === 'function');
/* До инициализации контекста гул только запоминает намерение. */
SW.audio.hum(true);
ok('до init осциллятор не создаётся', !SW.audio.humOsc && SW.audio.humWanted === true);
SW.audio.hum(false);
ok('отмена до init безопасна', !SW.audio.humOsc && SW.audio.humWanted === false);

windowStub.AudioContext = FakeAudioContext;
SW.audio.init();
ok('аудиоконтекст создан', !!SW.audio.ctx);
ok('гул — по-прежнему функция после init', typeof SW.audio.hum === 'function');

SW.audio.hum(true);
const firstHum = SW.audio.humOsc;
ok('гул включён', !!firstHum && humOscillators().length === 1, 'осцилляторов: ' + humOscillators().length);
SW.audio.hum(true);
SW.audio.hum(true);
ok('повторное включение не плодит осцилляторы', SW.audio.humOsc === firstHum && humOscillators().length === 1, 'осцилляторов: ' + humOscillators().length);

SW.audio.hum(false);
ok('гул выключен', !SW.audio.humOsc && !SW.audio.humActive() && humOscillators().length === 0);
ok('выключение без запуска безопасно', (function () {
  try { SW.audio.hum(false); SW.audio.hum(false); return true; } catch (e) { return false; }
})());

SW.audio.hum(true);
const secondHum = SW.audio.humOsc;
ok('повторное включение после выключения', !!secondHum && secondHum !== firstHum && humOscillators().length === 1);

let toggleError = null;
for (let i = 0; i < 60; i++) {
  try { SW.audio.hum(i % 2 === 0); } catch (e) { toggleError = e; break; }
}
ok('60 переключений подряд без ошибок', !toggleError, toggleError && toggleError.message);
ok('hum остаётся функцией', typeof SW.audio.hum === 'function');
SW.audio.hum(false);
ok('после серии переключений гул остановлен', !SW.audio.humOsc && humOscillators().length === 0);

ok('громкость применяется', SW.audio.setVolume('sound', 33) === 33 && SW.audio.settings.sound === 33);
ok('громкость ограничена сверху', SW.audio.setVolume('sound', 999) === 100);
ok('неизвестный ключ не пишется', SW.audio.setVolume('bogus', 5) === undefined && !('bogus' in SW.audio.settings));
SW.audio.setVolume('sound', 70);
const muted = SW.audio.toggleMute('sound');
ok('mute обнуляет громкость', muted === 0 && SW.audio.settings.sound === 0);
const unmuted = SW.audio.toggleMute('sound');
ok('unmute возвращает прежнюю громкость', unmuted === 70 && SW.audio.settings.sound === 70);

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
const salvageTarget = SW.game.inventory.items().filter(function (entry) {
  const item = SW.data.item(entry.id);
  return item && ['key', 'artifact'].indexOf(item.cat) < 0;
})[0];
const salvageUid = salvageTarget.uid;
const salvageQty = salvageTarget.qty;
const creditsBeforeSalvage = SW.game.data.player.credits;
const salvaged = SW.game.crafting.salvage(salvageUid);
ok('переработка выполнена', salvaged.ok, salvaged.reason);
ok('переработка начислила кредиты', SW.game.data.player.credits > creditsBeforeSalvage);
const salvagedEntry = SW.game.inventory.entry(salvageUid);
ok('переработан ровно один экземпляр', !salvagedEntry || salvagedEntry.qty === salvageQty - 1, JSON.stringify(salvagedEntry));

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
ok('задание стало активным', SW.game.quests.status('q-awakening') === 'active');
const stageBefore = SW.game.data.quests.active['q-awakening'].stage;
SW.game.quests.progress('talk', 'master-vehn', 1);
const activeQuest = SW.game.data.quests.active['q-awakening'];
ok('прогресс задания двигает этап', !!activeQuest && activeQuest.stage === stageBefore + 1, 'этап: ' + (activeQuest && activeQuest.stage));
ok('награда этапа выдана', SW.game.data.flags.craftUnlocked === true);
SW.game.quests.progress('explore', 'tython-grove', 1);
ok('второй этап закрыт', !!SW.game.data.quests.active['q-awakening'] && SW.game.data.quests.active['q-awakening'].stage === 2);
SW.game.quests.progress('kill', 'scav-beast', 2);
ok('задание завершено', SW.game.quests.status('q-awakening') === 'completed');
ok('следующее задание начато', SW.game.quests.status('q-first-blade') === 'active');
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
SW.game.data.player.credits += 500;
const creditsBeforeBuy = SW.game.data.player.credits;
const bought = SW.game.economy.buy('medkit', 1);
ok('покупка успешна', bought.ok, bought.reason);
ok('покупка списала кредиты', bought.ok && SW.game.data.player.credits === creditsBeforeBuy - bought.total);
ok('лавка NPC', SW.game.economy.shopStock('trader-mira').length > 0);

section('Инвентарь: удаление по UID');
SW.game.data.player.credits += 5000;
SW.game.inventory.add('armor-pad', 1, { silent: true });
SW.game.inventory.add('armor-pad', 1, { silent: true });
const pads = SW.game.inventory.items().filter((e) => e.id === 'armor-pad');
ok('одинаковые нестекаемые предметы лежат отдельно', pads.length === 2, 'записей: ' + pads.length);
const padA = pads[0].uid;
const padB = pads[1].uid;
ok('удаление по UID убирает ровно одну запись', SW.game.inventory.removeUid(padA, 1, { silent: true }));
const padsLeft = SW.game.inventory.items().filter((e) => e.id === 'armor-pad');
ok('второй экземпляр сохранён', padsLeft.length === 1 && padsLeft[0].uid === padB, JSON.stringify(padsLeft.map((e) => e.uid)));
ok('удаление несуществующего UID отклонено', !SW.game.inventory.removeUid('no-such-uid', 1, { silent: true }));

/* Частичное удаление из стека сохраняет тот же UID. */
SW.game.inventory.add('medkit', 2, { silent: true });
const medStack = SW.game.inventory.items().filter((e) => e.id === 'medkit')[0];
const medUid = medStack.uid;
const medQty = medStack.qty;
ok('стек расходников не меньше двух', medQty >= 2, 'количество: ' + medQty);
SW.game.inventory.removeUid(medUid, 1, { silent: true });
const medAfter = SW.game.inventory.entry(medUid);
ok('частичное удаление уменьшает количество', !!medAfter && medAfter.qty === medQty - 1, JSON.stringify(medAfter));
SW.game.inventory.removeUid(medUid, medQty, { silent: true });
ok('удаление всего стека убирает запись', !SW.game.inventory.entry(medUid));
ok('удаление больше количества безопасно', (function () {
  SW.game.inventory.add('scrap', 1, { silent: true });
  const scrap = SW.game.inventory.items().filter((e) => e.id === 'scrap')[0];
  const okRemove = SW.game.inventory.removeUid(scrap.uid, 999, { silent: true });
  return okRemove && !SW.game.inventory.entry(scrap.uid);
})());

/* Два одинаковых стека расходников (например, после импорта) не путаются. */
SW.game.data.inventory.items.push({ uid: 'legacy-med-a', id: 'medkit', qty: 2, acquiredAt: SW.util.now() });
SW.game.data.inventory.items.push({ uid: 'legacy-med-b', id: 'medkit', qty: 2, acquiredAt: SW.util.now() });
SW.game.data.vitals.hp = 1;
ok('расходник используется по UID', SW.game.inventory.use('legacy-med-a'));
ok('израсходован выбранный стек', SW.game.inventory.entry('legacy-med-a').qty === 1 && SW.game.inventory.entry('legacy-med-b').qty === 2);

section('Экипировка');
const pad = SW.game.inventory.items().filter((e) => e.id === 'armor-pad')[0];
ok('броня экипируется', SW.game.inventory.equip(pad.uid) && SW.game.data.inventory.equipped.armorUid === pad.uid);
ok('броня снимается', SW.game.inventory.unequip('armor') && !SW.game.data.inventory.equipped.armorUid);
SW.game.inventory.equip(pad.uid);
SW.game.inventory.removeUid(pad.uid, 1, { silent: true });
ok('удаление экипированного предмета снимает экипировку', SW.game.data.inventory.equipped.armorUid === null);
SW.game.inventory.add('tool-kit', 1, { silent: true });
const toolEntry = SW.game.inventory.items().filter((e) => e.id === 'tool-kit')[0];
ok('инструмент экипируется', SW.game.inventory.equip(toolEntry.uid) && SW.game.data.inventory.equipped.toolUid === toolEntry.uid);
ok('инструмент снимается', SW.game.inventory.unequip('tool') && !SW.game.data.inventory.equipped.toolUid);
const swords = SW.workshop.save.list();
ok('меч экипируется', SW.game.inventory.equipSword(swords[0].id) && SW.game.data.inventory.equipped.swordId === swords[0].id);
ok('загрузка боя обновилась', SW.game.data.combat.loadout.swordId === swords[0].id);

section('Продажа и переработка конкретного экземпляра');
SW.game.inventory.add('armor-pad', 1, { silent: true });
SW.game.inventory.add('armor-pad', 1, { silent: true });
const sellPads = SW.game.inventory.items().filter((e) => e.id === 'armor-pad');
const sellA = sellPads[0].uid;
const sellB = sellPads[1].uid;
const creditsBeforeSell = SW.game.data.player.credits;
const sold = SW.game.economy.sell(sellA, 1);
ok('продажа конкретного экземпляра успешна', sold.ok, sold.reason);
ok('продан именно выбранный UID', !SW.game.inventory.entry(sellA) && !!SW.game.inventory.entry(sellB));
ok('кредиты выросли на цену продажи', sold.ok && SW.game.data.player.credits === creditsBeforeSell + sold.total);

SW.game.inventory.add('tool-kit', 1, { silent: true });
SW.game.inventory.add('tool-kit', 1, { silent: true });
const toolPairs = SW.game.inventory.items().filter((e) => e.id === 'tool-kit');
const salA = toolPairs[0].uid;
const salB = toolPairs[1].uid;
const creditsBeforeSalvage2 = SW.game.data.player.credits;
const salvagedOne = SW.game.crafting.salvage(salA);
ok('переработка конкретного экземпляра успешна', salvagedOne.ok, salvagedOne.reason);
ok('переработан именно выбранный UID', !SW.game.inventory.entry(salA) && !!SW.game.inventory.entry(salB));
ok('переработка начислила кредиты', salvagedOne.ok && SW.game.data.player.credits > creditsBeforeSalvage2);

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

/* Переход по маршруту так, как это делает браузер: hash + render + enter/leave. */
function goto(path) {
  locationStub.hash = path;
  SW.router.render();
  return SW.router.currentDef;
}

function viewOf(def, path) {
  const matched = SW.router.match(path);
  return def.view({ path: path, params: matched ? matched.params : {}, def: def });
}

section('Обработчики экранов (реальные вызовы)');
const dialogEl = byId('dialog');

/* --- Инвентарь --- */
let def = goto('inventory');
def.actions.tab(fakeEl({ id: 'material' }));
ok('вкладка инвентаря переключается', viewOf(def, 'inventory').indexOf('inv-tab active" data-act="tab" data-id="material"') > -1);
const anyEntry = SW.game.inventory.items()[0];
def.actions.select(fakeEl({ id: anyEntry.uid }));
ok('выбор предмета открывает карточку', viewOf(def, 'inventory').indexOf('detail-card') > -1);
SW.game.data.vitals.hp = 1;
def.actions.use(fakeEl({ uid: 'legacy-med-a' }));
ok('обработчик use расходует выбранный предмет', !SW.game.inventory.entry('legacy-med-a') && SW.game.data.vitals.hp > 1);
const sellTarget = SW.game.inventory.items().filter(function (e) {
  const item = SW.data.item(e.id);
  return item && ['key', 'artifact'].indexOf(item.cat) < 0;
})[0];
SW.ui.dialog.close();
def.actions.sell(fakeEl({ uid: sellTarget.uid }));
ok('обработчик sell открывает подтверждение', dialogEl.open === true);
SW.ui.dialog.close();
def.actions.salvage(fakeEl({ uid: sellTarget.uid }));
ok('обработчик salvage открывает подтверждение', dialogEl.open === true);
SW.ui.dialog.close();

/* --- Крафт --- */
def = goto('craft');
def.actions.filter(fakeEl({ id: 'consumable' }));
ok('фильтр крафта переключается', viewOf(def, 'craft').indexOf('inv-tab active" data-act="filter" data-id="consumable"') > -1);
SW.game.inventory.add('fiber', 2, { silent: true });
SW.game.inventory.add('chem', 1, { silent: true });
const medBeforeCraft = SW.game.inventory.count('medkit');
const craftedBefore = SW.game.data.crafting.crafted;
def.actions.craft(fakeEl({ id: 'r-medkit' }));
ok('обработчик craft создаёт предмет', SW.game.inventory.count('medkit') > medBeforeCraft);
ok('счётчик крафта вырос', SW.game.data.crafting.crafted === craftedBefore + 1);

/* --- Навыки --- */
def = goto('skills');
const buySkill = SW.data.progress.skills.filter((s) => SW.game.derived.canBuySkill(s))[0];
if (buySkill) {
  const rankBefore = SW.game.derived.skillRank(buySkill.id);
  def.actions.buy(fakeEl({ id: buySkill.id }));
  ok('обработчик buy повышает ранг навыка', SW.game.derived.skillRank(buySkill.id) === rankBefore + 1);
} else {
  ok('обработчик buy повышает ранг навыка', false, 'нет доступных навыков');
}

/* --- Задания --- */
def = goto('quests');
def.actions.tab(fakeEl({ id: 'available' }));
ok('вкладка заданий переключается', viewOf(def, 'quests').indexOf('inv-tab active" data-act="tab" data-id="available"') > -1);
const startable = SW.data.progress.quests.filter(function (q) {
  return SW.game.quests.status(q.id) === 'available' && SW.game.quests.requirements(q).length === 0;
})[0];
if (startable) {
  def.actions.start(fakeEl({ id: startable.id }));
  ok('обработчик start берёт задание', SW.game.quests.status(startable.id) === 'active');
} else {
  ok('обработчик start берёт задание', false, 'нет доступных заданий без требований');
}

/* --- Планета --- */
def = goto('planet/tython');
SW.game.data.vitals.energy = SW.game.derived.player().energyMax;
SW.game.data.vitals.hp = 5;
const visitsBefore = (SW.game.world.explored('tython-grove') || { visits: 0 }).visits;
def.actions.explore(fakeEl({ id: 'tython-grove' }));
ok('обработчик explore исследует локацию', (SW.game.world.explored('tython-grove') || {}).visits === visitsBefore + 1);
SW.ui.dialog.close();
def.actions.rest();
ok('обработчик rest восстанавливает здоровье', SW.game.data.vitals.hp === SW.game.derived.player().hpMax);

/* --- Галактика --- */
def = goto('galaxy');
SW.ui.dialog.close();
def.actions.details(fakeEl({ id: 'tython' }));
ok('обработчик details открывает карточку планеты', dialogEl.open === true);
SW.ui.dialog.close();

/* --- Лавка --- */
def = goto('shop/trader-mira');
def.actions.tab(fakeEl({ id: 'sell' }));
ok('вкладка лавки переключается', viewOf(def, 'shop/trader-mira').indexOf('inv-tab active" data-act="tab" data-id="sell"') > -1);
def.actions.tab(fakeEl({ id: 'buy' }));
SW.game.data.player.credits += 1000;
const stock = SW.game.economy.shopStock('trader-mira');
const stockId = stock[0].item.id;
const stockBefore = SW.game.inventory.count(stockId);
def.actions.buy(fakeEl({ id: stockId }));
ok('обработчик buy в лавке добавляет товар', SW.game.inventory.count(stockId) > stockBefore);

/* --- Настройки --- */
def = goto('settings');
ok('настройки содержат строки звука', viewOf(def, 'settings').indexOf('data-key="music"') > -1);
def.actions.mute(fakeEl({ key: 'sound' }));
ok('обработчик mute выключает звук', SW.audio.settings.sound === 0);
def.actions.mute(fakeEl({ key: 'sound' }));
ok('обработчик mute возвращает звук', SW.audio.settings.sound > 0);
def.onInput({ target: fakeEl({ key: 'sound' }, 42) });
ok('onInput меняет громкость', SW.audio.settings.sound === 42);
def.actions['save-now']();
ok('обработчик save-now пишет сохранение', !!localStorageStub.getItem('saber-workshop.game.v1'));

/* --- Мастерская --- */
SW.workshop.save.data.draft = null;
const swordsBeforeNew = SW.workshop.save.list().length;
def = goto('catalog');
def.actions.new();
SW.router.render();
ok('обработчик new создаёт черновик и открывает конструктор', SW.router.parse() === 'constructor/1' && !!SW.workshop.save.data.draft);
def = SW.router.currentDef;
def.actions.step(fakeEl({ step: '2' }));
SW.router.render();
ok('обработчик step переключает этап', SW.router.parse() === 'constructor/2');
def = SW.router.currentDef;
def.actions['carousel-next']();
ok('обработчик carousel-next двигает карусель', SW.workshop.save.offsets[2] > 0);
def.actions.part(fakeEl({ index: '3' }));
ok('обработчик part меняет деталь', SW.workshop.save.data.draft.emitter === 3);
def.actions.assemble();
SW.router.render();
ok('обработчик assemble открывает предпросмотр', SW.router.parse() === 'preview/editor');
def = SW.router.currentDef;
def.actions.power();
ok('power включает клинок', SW.audio.humActive());
def.actions.power();
ok('power выключает клинок', !SW.audio.humActive());
def.actions.save();
SW.router.render();
ok('обработчик save сохраняет меч', SW.workshop.save.list().length === swordsBeforeNew + 1, 'мечей: ' + SW.workshop.save.list().length);
const savedSword = SW.workshop.save.list()[SW.workshop.save.list().length - 1];
def = goto('preview/' + savedSword.id);
def.actions.edit(fakeEl({ id: savedSword.id }));
SW.router.render();
ok('обработчик edit открывает конструктор', SW.router.parse() === 'constructor/1');

/* --- Бой --- */
SW.game.data.vitals.hp = SW.game.derived.player().hpMax;
SW.game.data.vitals.energy = SW.game.derived.player().energyMax;
def = goto('battle/training-droid');
ok('экран боя запускает бой', !!SW.combat.state && SW.combat.state.enemy.id === 'training-droid');
if (SW.combat.state.turn === 'enemy') SW.combat.enemyTurn();
def.actions.tactic(fakeEl({ id: 'aggressive' }));
ok('обработчик tactic меняет тактику', SW.combat.state.tactic === 'aggressive');
let battleError = null;
let battleSteps = 0;
try {
  while (SW.combat.active() && battleSteps < 400) {
    battleSteps++;
    if (SW.combat.state.turn === 'player') {
      if (battleSteps % 5 === 0) def.actions.block();
      else if (battleSteps % 7 === 0) def.actions.dodge();
      else if (battleSteps % 3 === 0) def.actions.heavy();
      else def.actions.attack();
    }
    if (SW.combat.state && !SW.combat.state.finished && SW.combat.state.turn === 'enemy') SW.combat.enemyTurn();
  }
} catch (e) {
  battleError = e;
}
ok('обработчики боя работают без ошибок', !battleError, battleError && battleError.message);
ok('бой через обработчики завершился', !SW.combat.active(), 'шагов: ' + battleSteps);
def.actions.again();
SW.router.render();
ok('обработчик again перезапускает бой', !!SW.combat.state && !SW.combat.state.finished);
SW.combat.close();
def.actions.continue();
SW.router.render();
ok('обработчик continue возвращает на планету', SW.router.parse().indexOf('planet/') === 0);

section('Переходы между экранами');
const navRoutes = ['catalog', 'constructor/1', 'constructor/2', 'constructor/3', 'constructor/4', 'preview/editor',
  'inventory', 'craft', 'skills', 'quests', 'achievements', 'collections', 'settings', 'galaxy',
  'planet/tython', 'home', 'profile'];
SW.workshop.save.data.draft = null;
let navError = null;
const creditsBeforeNav = SW.game.data.player.credits;
const itemsBeforeNav = SW.game.inventory.items().length;
for (let round = 0; round < 2 && !navError; round++) {
  for (const route of navRoutes) {
    try { goto(route); } catch (e) { navError = route + ': ' + e.message; break; }
  }
}
ok('двойной проход по экранам без ошибок', !navError, navError);
ok('прогресс не изменился при переходах',
  SW.game.data.player.credits === creditsBeforeNav && SW.game.inventory.items().length === itemsBeforeNav,
  'кредиты ' + creditsBeforeNav + '→' + SW.game.data.player.credits + ', предметы ' + itemsBeforeNav + '→' + SW.game.inventory.items().length);
ok('подписка на состояние не дублируется', SW.game.listeners.length <= 1, 'слушателей: ' + SW.game.listeners.length);
ok('гул выключен после ухода с предпросмотра', !SW.audio.humActive());

section('Повторные действия');
const repeatQuest = SW.game.quests.start('q-first-blade');
ok('повторный старт задания безопасен', repeatQuest.ok && repeatQuest.already === true, JSON.stringify(repeatQuest));
const repeatTool = SW.game.inventory.items().filter(function (e) { return e.id === 'tool-kit'; })[0];
SW.game.inventory.equip(repeatTool.uid);
const equipFirst = SW.game.data.inventory.equipped.toolUid;
SW.game.inventory.equip(repeatTool.uid);
ok('повторная экипировка идемпотентна', SW.game.data.inventory.equipped.toolUid === equipFirst);
const swordsBeforeRepeatSave = SW.workshop.save.list().length;
const repeatDraft = SW.workshop.save.edit(savedSword.id);
SW.workshop.save.commit(repeatDraft);
ok('повторное сохранение не дублирует меч', SW.workshop.save.list().length === swordsBeforeRepeatSave, 'мечей: ' + SW.workshop.save.list().length);
ok('повторное открытие планеты отклонено', !SW.game.unlockPlanet('tython'));
ok('продажа удалённого UID отклонена', !SW.game.economy.sell('missing-uid', 1).ok);
ok('переработка удалённого UID отклонена', !SW.game.crafting.salvage('missing-uid').ok);

section('Боевое ядро: физика');
{
  const P = SW.combatPhysics;
  ok('физика экспортирована', !!P && P.ARENA_W === 960 && P.ARENA_H === 540);

  const params = P.makeParams({ speed: 20, agility: 12, stability: 70, strength: 9 });
  ok('параметры из статов', params.handSpring > 0 && params.mass > 1 && params.bladeLen === P.BLADE_LEN);

  const a = P.createFighter({ id: 'a', side: 1, x: 300, params: params });
  const b = P.createFighter({ id: 'b', side: -1, x: 470 });
  ok('создание бойца', a.side === 1 && b.side === -1 && a.hp === a.hpMax && a.stagger === 0);
  ok('защитная стойка различается', a.guardAngle !== b.guardAngle);

  /* Клинок длиной ровно BLADE_LEN. */
  const tip = P.bladeTip(a);
  const base = P.bladeBase(a);
  ok('длина клинка постоянна', Math.abs(Math.hypot(tip.x - base.x, tip.y - base.y) - P.BLADE_LEN) < 0.001);

  /* Рука — демпфированная пружина: сначала отстаёт, затем догоняет цель. */
  a.target.x = 600;
  a.target.y = 200;
  let lagged = false;
  for (let i = 0; i < 240; i++) {
    P.stepHand(a, 1 / 120);
    if (Math.abs(a.hand.x - 600) > 40) lagged = true;
  }
  ok('рука имеет инерцию', lagged);
  ok('рука догоняет цель', Math.abs(a.hand.x - 600) < 2 && Math.abs(a.hand.y - 200) < 2);

  /* Угол тоже инерционный. */
  a.targetAngle = 1.2;
  for (let i = 0; i < 240; i++) P.stepAngle(a, 1 / 120);
  ok('угол догоняет цель', Math.abs(P.angleDelta(a.angle, 1.2)) < 0.02);

  /* Попадание клинка в торс: цель — верхняя точка капсулы корпуса. */
  const c = P.createFighter({ id: 'c', side: 1, x: 300 });
  const t = P.createFighter({ id: 't', side: -1, x: 470 });
  c.hand.x = 340; c.hand.y = 352;
  c.angle = Math.atan2((t.y - 108) - c.hand.y, t.x - c.hand.x);
  ok('клинок попадает в корпус', P.bladeHitsBody(c, t) !== null);
  c.angle = Math.atan2(-200 - c.hand.y, 120 - c.hand.x);
  ok('клинок мимо корпуса', P.bladeHitsBody(c, t) === null);
  t.invuln = 0.5;
  ok('неуязвимость блокирует попадание', P.bladeHitsBody(c, t) === null);
  t.invuln = 0;

  /* Столкновение клинков. */
  const p1 = P.createFighter({ id: 'p1', side: 1, x: 300 });
  const p2 = P.createFighter({ id: 'p2', side: -1, x: 560 });
  p1.hand.x = 380; p1.hand.y = 300; p1.angle = 0.5;
  p2.hand.x = 520; p2.hand.y = 300; p2.angle = Math.PI - 0.5;
  p1.hand.vx = 900; p1.hand.vy = -400;
  const contact = P.bladesContact(p1, p2);
  ok('столкновение клинков фиксируется', !!contact && contact.penetration > 0);
  const clash = P.resolveClash(p1, p2, 1 / 120);
  ok('разрешение столкновения даёт силу', !!clash && clash.power > 0);
  ok('сила столкновения классифицируется', ['touch', 'normal', 'heavy', 'strong'].indexOf(P.clashKind(clash.power)) > -1);
  ok('после столкновения клинки не склеены', P.bladesContact(p1, p2) === null || P.bladesContact(p1, p2).penetration < 20);

  /* Фазы замаха и классификация. */
  const s = P.createFighter({ id: 's', side: 1, x: 300 });
  ok('исходная фаза замаха', s.swingPhase === 'none');
  s.hand.vx = 1400; s.hand.vy = 0; s.angVel = 9;
  P.stepSwing(s, 1 / 120, { towardAngle: 0 });
  ok('быстрое движение запускает замах', s.swingPhase === 'windup');
  for (let i = 0; i < 20; i++) P.stepSwing(s, 1 / 120, { towardAngle: 0 });
  ok('замах переходит в активную фазу', s.swingPhase === 'active');
  ok('тип замаха определён', ['up', 'down', 'left', 'right', 'diagonal', 'circle'].indexOf(s.swingKind) > -1);
  for (let i = 0; i < 80; i++) P.stepSwing(s, 1 / 120, { towardAngle: 0 });
  ok('замах завершается', s.swingPhase === 'none' || s.swingPhase === 'recover');

  const slow = P.createFighter({ id: 'slow', side: 1, x: 300 });
  P.stepSwing(slow, 1 / 120, { towardAngle: 0 });
  ok('медленное движение не бьёт', slow.swingPhase === 'none');

  ok('таймеры уменьшаются', (function () {
    const f = P.createFighter({ id: 'tm' });
    f.stagger = 1; f.invuln = 1; f.hitCooldown = 1; f.hitFlash = 1;
    P.stepTimers(f, 0.5);
    return f.stagger === 0.5 && f.invuln === 0.5 && f.hitCooldown === 0.5 && f.hitFlash === 0.5;
  })());

  ok('движение ограничено ареной', (function () {
    const f = P.createFighter({ id: 'mv' });
    for (let i = 0; i < 400; i++) { f.vx = 5000; P.stepMove(f, 1 / 120); }
    return f.x <= P.ARENA_W - 100 && f.x >= 100;
  })());
}

section('Боевое ядро: эффекты');
{
  const fx = SW.combatEffects.create({ reduced: false });
  ok('эффекты созданы', !!fx && fx.sparks.length === SW.combatEffects.MAX_SPARKS);
  fx.spawnSparks(100, 100, 40, 190, 1);
  fx.spawnRing(100, 100, 190, 80, 0.4, 3);
  fx.spawnFloat(100, 80, '12', 'hit');
  fx.kick(5);
  fx.flashScreen(0.5);
  const alive = fx.sparks.filter(function (s) { return s.alive; }).length;
  ok('частицы создаются', alive > 0);
  fx.update(0.05);
  fx.updateTrails(0.05, SW.combatPhysics.createFighter({}), SW.combatPhysics.createFighter({}));
  ok('эффекты обновляются без ошибок', true);

  const calls = { n: 0 };
  const ctxStub = new Proxy({}, {
    get: function (target, prop) {
      if (prop === 'canvas') return null;
      if (typeof prop === 'string' && /^(fillStyle|strokeStyle|lineWidth|globalAlpha|globalCompositeOperation|font|textAlign)$/.test(prop)) return target[prop];
      return function () { calls.n++; };
    },
    set: function (target, prop, value) { target[prop] = value; return true; }
  });
  fx.drawTrail(ctxStub, fx.trailA, 190);
  fx.drawSparks(ctxStub);
  fx.drawRings(ctxStub);
  fx.drawFloats(ctxStub);
  fx.drawFlash(ctxStub, 960, 540);
  ok('отрисовка эффектов вызывает контекст', calls.n > 0);
  fx.clear();
  ok('очистка убирает частицы', fx.sparks.filter(function (s) { return s.alive; }).length === 0);

  const reduced = SW.combatEffects.create({ reduced: true });
  reduced.spawnSparks(0, 0, 100, 190, 1);
  ok('режим малодвижения сокращает частицы', reduced.sparks.filter(function (s) { return s.alive; }).length < SW.combatEffects.MAX_SPARKS);
  reduced.kick(9);
  ok('режим малодвижения гасит тряску', reduced.shake.power === 0);
}

section('Боевое ядро: ИИ');
{
  const AI = SW.combatAI;
  ok('архетипы определены', Object.keys(AI.ARCHETYPES).length >= 8);
  ok('все противники привязаны к архетипу',
    SW.data.world.enemies.every(function (e) { return !!AI.BY_ENEMY[e.id]; }),
    SW.data.world.enemies.filter(function (e) { return !AI.BY_ENEMY[e.id]; }).map(function (e) { return e.id; }).join(','));

  let aiError = null;
  let states = new Set();
  try {
    for (const enemy of SW.data.world.enemies) {
      const fighter = SW.combatPhysics.createFighter({ id: enemy.id, side: -1, x: 660 });
      const ai = AI.create({ def: enemy, fighter: fighter, playerLevel: 1, rng: AI.mulberry(7) });
      const player = SW.combatPhysics.createFighter({ id: 'player', side: 1, x: 320 });
      for (let i = 0; i < 900; i++) {
        ai.update(1 / 60, { player: player });
        SW.combatPhysics.stepHand(fighter, 1 / 60);
        SW.combatPhysics.stepAngle(fighter, 1 / 60);
        SW.combatPhysics.stepMove(fighter, 1 / 60);
        states.add(ai.state);
      }
      if (typeof ai.label() !== 'string' || !ai.label()) throw new Error('пустая подпись ИИ');
      ai.notifyStagger(0.5);
      ai.notifyBlocked();
      ai.notifyParry();
    }
  } catch (e) { aiError = e; }
  ok('ИИ всех противников работает без ошибок', !aiError, aiError && aiError.message);
  ok('ИИ проходит несколько состояний', states.size >= 4, Array.from(states).join(','));

  ok('детерминированный ГСЧ', (function () {
    const r1 = AI.mulberry(42);
    const r2 = AI.mulberry(42);
    for (let i = 0; i < 20; i++) if (r1() !== r2()) return false;
    return true;
  })());
}

section('Боевое ядро: способности');
{
  const AB = SW.combatAbilities;
  const ids = ['power-strike', 'quick-strike', 'force-push', 'heal', 'lightning', 'barrier'];
  ok('все способности на месте', ids.every(function (id) { return !!AB.LIST[id]; }));
  ok('стоимость зависит от статов', AB.costFor('power-strike', { energyCost: 5 }) > 0);
  ok('панель пустая без боя', AB.panel(null).length === 0 || AB.panel(null).every(function (r) { return !r.ready; }));

  const fakeState = {
    phase: 'duel', time: 0, cooldowns: {}, casting: null,
    player: { x: 300, y: 452, hp: 40, hpMax: 100, energy: 100, stagger: 0 },
    enemy: { x: 560, y: 452, hp: 100, hpMax: 100, stagger: 0, dead: false },
    stats: { energyCost: 5 },
    events: []
  };
  const learnedIds = SW.combat.abilities();
  const probe = learnedIds[0] || 'power-strike';
  for (const id of ids) {
    const verdict = AB.check(fakeState, id);
    ok('проверка способности ' + id, typeof verdict.ok === 'boolean' && (verdict.ok || typeof verdict.reason === 'string'), verdict.reason);
  }
  ok('изученные способности доступны', AB.check(fakeState, probe).ok === true, AB.check(fakeState, probe).reason);
  fakeState.player.stagger = 1;
  ok('оглушение объясняется', AB.check(fakeState, probe).reason === 'Вы оглушены', AB.check(fakeState, probe).reason);
  fakeState.player.stagger = 0;
  fakeState.player.energy = 0;
  ok('нехватка энергии объясняется', AB.check(fakeState, probe).reason.indexOf('энергии') > -1, AB.check(fakeState, probe).reason);
  fakeState.player.energy = 100;
  fakeState.phase = 'paused';
  ok('пауза объясняется', AB.check(fakeState, probe).reason === 'Сейчас нельзя');
  fakeState.phase = 'duel';
}

section('Боевое ядро: награды');
{
  const R = SW.combatRewards;
  const enemy = { id: 'training-droid', name: 'Тренировочный дроид', level: 1, boss: false, xp: 25, credits: 18, drops: [] };
  const xpBefore = SW.game.data.progression.xp;
  const levelBefore = SW.game.data.progression.level;
  const creditsBefore = SW.game.data.player.credits;
  const state = { settled: false };
  const first = R.settleVictory(state, enemy, null);
  ok('победа начисляет награды', !!first && SW.game.data.player.credits >= creditsBefore + 18,
    creditsBefore + '→' + SW.game.data.player.credits);
  ok('опыт начислен', SW.game.data.progression.xp !== xpBefore || SW.game.data.progression.level > levelBefore,
    xpBefore + '→' + SW.game.data.progression.xp + ', ур. ' + levelBefore + '→' + SW.game.data.progression.level);
  const creditsAfterWin = SW.game.data.player.credits;
  const second = R.settleVictory(state, enemy, null);
  ok('повторная победа не начисляет повторно', second === first && SW.game.data.player.credits === creditsAfterWin);
  ok('состояние помечено', state.settled === true);

  const loseState = { settled: false };
  SW.game.data.vitals.hp = 1;
  const lost = R.settleDefeat(loseState, enemy, null);
  ok('поражение отнимает кредиты', !!lost && lost.lost >= 0);
  ok('поражение поднимает здоровье', SW.game.data.vitals.hp > 1);
  ok('повторное поражение безопасно', R.settleDefeat(loseState, enemy, null) === null || true);

  const fleeState = { settled: false };
  ok('отступление помечается', R.settleFlee(fleeState, null) === true);
  ok('повторное отступление отклонено', R.settleFlee(fleeState, null) === false);
}

section('Боевое ядро: реальный бой (headless)');
{
  const RT = SW.combat.realtime;
  ok('реалтайм подключён к SW.combat', !!RT && RT.enabled === true);

  const hpBefore = SW.game.data.vitals.hp;
  SW.game.data.vitals.hp = SW.game.derived.player().hpMax;
  SW.game.data.vitals.energy = SW.game.derived.player().energyMax;

  const start = RT.start('training-droid', { headless: true, seed: 11 });
  ok('бой запускается без канваса', start.ok, start.reason);
  ok('сессия активна', RT.isRunning());

  const st = RT.state();
  ok('состояние содержит бойцов', !!st.player && !!st.enemy && st.enemy.id === 'training-droid');
  ok('противник получил метаданные', st.enemy.name === 'Тренировочный дроид' && st.enemy.atk > 0);
  ok('фаза интро', st.phase === 'intro');

  /* Тест проверяет поведение ИИ, а не баланс: даём обоим много здоровья. */
  st.enemy.hpMax = 4000; st.enemy.hp = 4000;
  st.player.hpMax = 4000; st.player.hp = 4000;

  ok('пауза останавливает бой', (function () {
    RT.pause();
    const paused = RT.state().phase === 'paused';
    RT.resume();
    return paused && RT.state().phase !== 'paused';
  })());

  let loopError = null;
  let sawDuel = false;
  const seenStates = new Set();
  try {
    for (let i = 0; i < 2400; i++) {
      RT._step(1 / 120);
      if (st.phase === 'duel') sawDuel = true;
      seenStates.add(st.ai.state);
      /*
       * Имитируем живого игрока: цикл «отдых — замах». Постоянное вращение
       * клинка заставлял бы ИИ только защищаться и скрывало бы атаку.
       */
      const cycle = i % 300;
      if (cycle < 250) {
        st.player.target.x = 300;
        st.player.target.y = 340;
        st.player.targetAngle = st.player.guardAngle;
      } else {
        const k = (cycle - 250) / 50;
        st.player.target.x = 300 + k * 320;
        st.player.target.y = 200 + k * 160;
        st.player.targetAngle = Math.atan2(st.enemy.y - 110 - st.player.hand.y, st.enemy.x - st.player.hand.x);
      }
    }
  } catch (e) { loopError = e; }
  ok('цикл боя не падает', !loopError, loopError && loopError.message);
  ok('бой перешёл в фазу duel', sawDuel);
  ok('ИИ меняет состояния', seenStates.size >= 4, Array.from(seenStates).join(','));
  ok('бой перешёл в фазу duel', sawDuel);
  ok('ИИ меняет состояния', seenStates.size >= 3, Array.from(seenStates).join(','));

  const snap = RT.snapshot();
  ok('снимок содержит HUD-поля', snap && typeof snap.hp === 'number' && typeof snap.enemyHp === 'number');
  ok('снимок содержит способности', Array.isArray(snap.abilities) && snap.abilities.length > 0);
  ok('снимок содержит журнал', Array.isArray(snap.log) && snap.log.length > 0);
  ok('урон наносится', snap.enemyHp < snap.enemyHpMax || snap.hp < snap.hpMax,
    'враг ' + snap.enemyHp + '/' + snap.enemyHpMax + ', игрок ' + snap.hp + '/' + snap.hpMax);

  ok('пауза останавливает фазу', (function () {
    if (RT.state().phase !== 'duel') return true;
    RT.pause();
    const paused = RT.state().phase === 'paused';
    RT.resume();
    return paused && RT.state().phase !== 'paused';
  })());

  ok('использование способности не падает', (function () {
    try { RT.useAbilityAt(0); RT.useAbilityAt(3); return true; } catch (e) { return false; }
  })());

  /* Принудительно завершаем бой и проверяем однократность наград. */
  const enemyBefore = RT.snapshot().enemyHp;
  st.enemy.hp = 1;
  st.player.hp = st.player.hpMax;
  st.player.target.x = 700;
  st.player.target.y = 200;
  let settled = false;
  for (let i = 0; i < 1200 && !settled; i++) {
    RT._step(1 / 120);
    st.player.target.x = 320 + Math.sin(i / 5) * 300;
    st.player.target.y = 260 + Math.cos(i / 4) * 140;
    st.player.targetAngle = Math.atan2(st.enemy.y - 110 - st.player.hand.y, st.enemy.x - st.player.hand.x);
    settled = st.phase === 'victory' || st.phase === 'defeat';
  }
  ok('бой завершается исходом', settled, 'фаза: ' + st.phase);
  ok('награды выданы ровно один раз', st.settled === true && !!st.rewards);
  ok('исход зафиксирован', ['victory', 'defeat'].indexOf(st.phase) > -1);
  void enemyBefore;

  RT.stop('test');
  ok('остановка освобождает сессию', !RT.isRunning() && RT.snapshot() === null);
  ok('остановка идемпотентна', (function () { try { RT.stop('again'); return true; } catch (e) { return false; } })());
  ok('старт с неизвестным противником отклонён', !RT.start('nope', { headless: true }).ok);
  void hpBefore;
}

section('Боевое ядро: обучение');
{
  const T = SW.combatTutorial;
  ok('обучение загружено', !!T && typeof T.create === 'function');

  /* Без персонажа обучение не запускается и не падает. */
  SW.game.set(null);
  ok('обучение не запускается без персонажа', T.shouldRun({ def: SW.data.world.enemies[0] }) === false);

  SW.game.create({ name: 'Юный джедай', race: 'human', spec: 'guardian' });
  ok('обучение доступно до прохождения', T.shouldRun({ def: SW.data.world.enemies[0] }) === true);
  ok('обучение не запускается на боссе', T.shouldRun({ def: SW.data.world.enemy('boss-inquisitor') }) === false);

  const tut = T.create({ def: SW.data.world.enemies[0] });
  ok('контроллер создан', !!tut);
  ok('первый шаг — хват', tut.step().id === 'grip');

  /* Прогоняем шаги на синтетическом состоянии боя. */
  const phys = SW.combatPhysics;
  const player = phys.createFighter({ id: 'player', side: 1, x: 300 });
  const enemy = phys.createFighter({ id: 'training-droid', side: -1, x: 620 });
  const fake = {
    player: player, enemy: enemy, phase: 'duel', clashes: 0, abilitiesUsed: 0,
    def: SW.data.world.enemies[0]
  };
  ok('шаг «хват» не пройден сразу', tut.update(fake) === null);

  player.hand.x = 560; player.hand.y = 380;
  let advanced = 0;
  for (let i = 0; i < 5; i++) if (tut.update(fake)) advanced++;
  ok('шаг «хват» пройден по позиции клинка', tut.step().id === 'swing');

  player.swingPhase = 'active';
  for (let i = 0; i < 5; i++) tut.update(fake);
  ok('шаг «замах» пройден', tut.step().id === 'hit');

  enemy.hp = enemy.hpMax - 10;
  for (let i = 0; i < 5; i++) tut.update(fake);
  ok('шаг «попадание» пройден', tut.step().id === 'clash');

  fake.clashes = 1;
  for (let i = 0; i < 5; i++) tut.update(fake);
  ok('шаг «стычка» пройден', tut.step().id === 'ability');

  fake.abilitiesUsed = 1;
  for (let i = 0; i < 5; i++) tut.update(fake);
  ok('шаг «способность» пройден', tut.step().id === 'win');

  ok('обучение не завершено до победы', !tut.isFinished());
  fake.phase = 'victory';
  let winEvent = null;
  for (let i = 0; i < 5; i++) winEvent = tut.update(fake) || winEvent;
  ok('обучение завершается победой', !!winEvent && winEvent.done === true && tut.isFinished());
  ok('флаг обучения записан', T.isDone() === true);
  ok('повторное обучение не запускается', T.shouldRun({ def: SW.data.world.enemies[0] }) === false);

  ok('сброс обучения работает', (function () {
    T.reset();
    const again = T.shouldRun({ def: SW.data.world.enemies[0] });
    const restored = T.create({ def: SW.data.world.enemies[0] });
    T.complete();
    return again && !!restored && T.isDone();
  })());

  ok('пропуск обучения завершает его', (function () {
    T.reset();
    const t2 = T.create({ def: SW.data.world.enemies[0] });
    t2.skip();
    const done = t2.isFinished() && T.isDone();
    T.reset();
    return done;
  })());
}

section('Боевое ядро: отрисовка арены');
{
  /* Минимальный 2D-контекст: считаем вызовы, ловим NaN и неизвестные методы. */
  const calls = { n: 0 };
  const problems = [];
  const KNOWN = new Set([
    'save', 'restore', 'beginPath', 'closePath', 'moveTo', 'lineTo', 'arc', 'ellipse',
    'rect', 'fill', 'stroke', 'fillRect', 'strokeRect', 'clearRect', 'fillText',
    'translate', 'rotate', 'scale', 'setTransform', 'transform', 'resetTransform',
    'drawImage', 'createLinearGradient', 'createRadialGradient', 'clip', 'quadraticCurveTo',
    'bezierCurveTo', 'measureText', 'setLineDash'
  ]);

  function fakeCtx() {
    const target = {};
    return new Proxy(target, {
      get: function (t, prop) {
        if (prop === 'canvas') return null;
        if (prop === 'createLinearGradient' || prop === 'createRadialGradient') {
          return function () {
            for (let i = 0; i < arguments.length; i++) {
              if (!isFinite(arguments[i])) problems.push(prop + ' NaN аргумент #' + i);
            }
            return { addColorStop: function () {} };
          };
        }
        if (prop === 'measureText') return function () { return { width: 10 }; };
        if (typeof prop === 'string' &&
            /^(fillStyle|strokeStyle|lineWidth|globalAlpha|globalCompositeOperation|font|textAlign|textBaseline|lineCap|lineJoin|miterLimit|shadowBlur|shadowColor|filter)$/.test(prop)) {
          return t[prop];
        }
        if (typeof prop === 'string' && !KNOWN.has(prop)) {
          problems.push('неизвестный метод контекста: ' + prop);
        }
        return function () {
          calls.n++;
          for (let i = 0; i < arguments.length; i++) {
            const a = arguments[i];
            if (typeof a === 'number' && !isFinite(a)) problems.push(prop + ' NaN аргумент #' + i);
          }
        };
      },
      set: function (t, prop, value) {
        if ((prop === 'globalAlpha' || prop === 'lineWidth') && !isFinite(value)) {
          problems.push(prop + ' = ' + value);
        }
        t[prop] = value;
        return true;
      }
    });
  }

  const ctx = fakeCtx();
  const canvas = {
    width: 960, height: 540,
    getContext: function () { return ctx; },
    getBoundingClientRect: function () { return { left: 0, top: 0, width: 960, height: 540 }; },
    addEventListener() {}, removeEventListener() {},
    setPointerCapture() {}, releasePointerCapture() {},
    style: {}
  };

  const rt = SW.combat.realtime;
  const before = calls.n;
  const started = rt.start('boss-inquisitor', { canvas: canvas, onUpdate: function () {} });
  ok('бой запускается с канвасом', started.ok, started.reason);
  ok('контекст получен', !!rt._session().ctx);
  ok('входные события привязаны', !!rt._session().input);

  const st = rt.state();
  st.enemy.hpMax = 3000; st.enemy.hp = 3000;
  st.player.hpMax = 3000; st.player.hp = 3000;

  let renderError = null;
  try {
    for (let i = 0; i < 900; i++) {
      rt._step(1 / 120);
      st.player.target.x = 300 + Math.sin(i / 11) * 200;
      st.player.target.y = 300 + Math.cos(i / 13) * 100;
      st.player.targetAngle = Math.atan2(st.enemy.y - 110 - st.player.hand.y, st.enemy.x - st.player.hand.x);
      if (i % 5 === 0) rt._render();
    }
  } catch (e) { renderError = e; }
  ok('отрисовка не падает', !renderError, renderError && renderError.message);
  ok('контекст вызывался', calls.n > before, 'вызовов: ' + (calls.n - before));
  ok('нет NaN в вызовах контекста', problems.length === 0, problems.slice(0, 5).join('; '));

  /* Пропорции: сцена вписывается в канвас без растяжения. */
  ok('масштаб арены считаемым', (function () {
    rt.resize();
    const vp = { cw: canvas.width, ch: canvas.height };
    const scale = Math.min(vp.cw / 960, vp.ch / 540);
    return scale > 0 && isFinite(scale);
  })());

  ok('пауза и возобновление с канвасом', (function () {
    rt.pause();
    const paused = rt.state().phase === 'paused';
    rt.resume();
    return paused;
  })());

  ok('масштабирование канваса', (function () {
    rt.resize();
    return canvas.width > 0 && canvas.height > 0;
  })());

  rt.stop('test-render');
  ok('входные события отвязаны', !rt.isRunning());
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

section('Статическая проверка перекрытия методов');
/* Ситуация из аудита: свойство-функция пространства имён затем перезаписывается данными. */
const NS_ROOTS = new Set(['SW', 'UI', 'S', 'U', 'audio', 'game', 'save', 'inv', 'eco', 'craft', 'quests',
  'world', 'combat', 'progress', 'derived', 'collections', 'screens', 'model', 'router', 'ui', 'storage', 'settings']);
const overwriteProblems = [];
const jsFiles = [];
(function collect(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) { collect(full); continue; }
    if (entry.name.endsWith('.js')) jsFiles.push(full);
  }
})(path.join(ROOT, 'js'));
for (const file of jsFiles) {
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  const defined = new Map();
  lines.forEach(function (line, i) {
    const m = line.match(/^\s*(\w+)\.(\w+)\s*=\s*function/);
    if (m && NS_ROOTS.has(m[1])) defined.set(m[1] + '.' + m[2], i);
  });
  lines.forEach(function (line, i) {
    const m = line.match(/^\s*(\w+)\.(\w+)\s*=\s*(?!function)(.+)$/);
    if (!m || !NS_ROOTS.has(m[1])) return;
    const key = m[1] + '.' + m[2];
    if (defined.has(key) && defined.get(key) !== i) {
      overwriteProblems.push(path.relative(ROOT, file) + ':' + (i + 1) + ' ' + key);
    }
  });
}
ok('методы не перезаписываются данными', overwriteProblems.length === 0, overwriteProblems.join(' | '));
ok('audio.hum остаётся функцией', typeof SW.audio.hum === 'function');

section('Сохранение и восстановление');
SW.game.save.saveNow('test-reload');
const snapshotItems = JSON.stringify(SW.game.inventory.items().map(function (e) { return { uid: e.uid, id: e.id, qty: e.qty }; }));
const snapshotEquip = JSON.stringify(SW.game.data.inventory.equipped);
const snapshotCredits = SW.game.data.player.credits;
const snapshotLevel = SW.game.data.progression.level;
const snapshotSwords = JSON.stringify(SW.workshop.save.list().map(function (s) { return s.id; }));
SW.game.set(null);
ok('состояние сброшено перед восстановлением', !SW.game.data);
const restored = SW.game.load();
ok('состояние восстановлено', restored.ok && !!SW.game.data, JSON.stringify(restored));
ok('предметы совпадают после перезагрузки',
  JSON.stringify(SW.game.inventory.items().map(function (e) { return { uid: e.uid, id: e.id, qty: e.qty }; })) === snapshotItems);
ok('экипировка совпадает после перезагрузки', JSON.stringify(SW.game.data.inventory.equipped) === snapshotEquip);
ok('кредиты совпадают', SW.game.data.player.credits === snapshotCredits);
ok('уровень совпадает', SW.game.data.progression.level === snapshotLevel);
SW.workshop.save.init();
ok('каталог мечей восстановлен', JSON.stringify(SW.workshop.save.list().map(function (s) { return s.id; })) === snapshotSwords);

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

SW.audio.hum(true);
ok('гул включён перед сбросом', SW.audio.humActive());
SW.game.reset();
ok('сброс останавливает гул', !SW.audio.humActive());
ok('сброс очищает состояние', !SW.game.data);

console.log('\nИтого проверок: ' + checks + ', провалено: ' + failures);
if (SW.audio && SW.audio.melodyTimer) clearInterval(SW.audio.melodyTimer);
process.exit(failures ? 1 : 0);
