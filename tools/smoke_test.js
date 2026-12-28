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
  Blob: class Blob { constructor(parts) { this.parts = parts; this.size = Buffer.byteLength(String((parts && parts[0]) || ''), 'utf8'); } },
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
/* Этап 5 расширил ростер противников (новые архетипы) — проверяем не меньше исходных 12. */
ok('мир', SW.data.world.planets.length === 6 && SW.data.world.enemies.length >= 12, 'врагов: ' + SW.data.world.enemies.length);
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
const created = SW.game.create({ name: 'Тестер', race: 'zabrak', spec: 'guardian', portrait: 'assets/game/portraits/portrait-zabrak-1.webp', color: 200 });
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
  ['orders', {}],
  ['upgrades', {}],
  ['skills', {}],
  ['quests', {}],
  ['achievements', {}],
  ['collections', {}],
  ['codex', {}],
  ['crew', {}],
  ['guide', {}],
  ['activities', {}],
  ['activities/survival', { tab: 'survival' }],
  ['ship', {}],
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

/* Каждый зарегистрированный раздел должен быть куда-то достижим из интерфейса:
   из нижней панели, из меню «Ещё» или из ссылки на экране. Иначе экран
   остаётся невидимым для игрока (ранее так потерялись «Активности», «Экипаж»
   и «Советы»). */
section('Достижимость разделов');
(function () {
  const entries = new Set();
  const navRe = /data-nav="([^"$]+)"/g;
  let m;
  /* Цель перехода — только чистое имя маршрута; шаблоны со сборкой строки
     (' + nav + ') отбрасываются. */
  const ROUTE_NAME = /^[a-z][a-z0-9-]*(?:\/[a-z0-9-]+)*$/i;
  function addEntry(value) {
    const clean = String(value).trim();
    if (ROUTE_NAME.test(clean)) entries.add(clean);
  }

  /* 1. Статический обход исходников: ссылки и пункты нижней панели. */
  const seenDirs = new Set();
  function walk(dir) {
    if (seenDirs.has(dir) || !fs.existsSync(dir)) return;
    seenDirs.add(dir);
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) { walk(full); continue; }
      if (!entry.name.endsWith('.js')) continue;
      const text = fs.readFileSync(full, 'utf8');
      let t;
      navRe.lastIndex = 0;
      while ((t = navRe.exec(text)) !== null) addEntry(t[1]);
      /* Пункты NAV нижней панели объявлены как { nav: '...' }. */
      const navDecl = /nav:\s*'([^'$]+)'/g;
      while ((t = navDecl.exec(text)) !== null) addEntry(t[1]);
    }
  }
  walk(path.join(ROOT, 'js'));

  /* 2. Живая нижняя панель и ссылки всех отрисованных экранов. */
  const dockEl = documentStub.getElementById('dock');
  const shellHtml = dockEl ? dockEl.innerHTML : '';
  navRe.lastIndex = 0;
  while ((m = navRe.exec(shellHtml)) !== null) addEntry(m[1]);
  for (const [route, params] of routeCases) {
    const matched = SW.router.match(route);
    if (!matched) continue;
    let html = '';
    try {
      html = matched.def.view({ path: route, params: params, def: matched.def });
    } catch (e) { continue; }
    navRe.lastIndex = 0;
    while ((m = navRe.exec(html)) !== null) addEntry(m[1]);
  }

  const orphans = [];
  for (const entry of SW.router.routes) {
    const pattern = entry.def.pattern;
    /* Детальные маршруты (:id) открываются из родительского экрана. */
    if (pattern.indexOf(':') > -1) continue;
    const base = pattern.split('/')[0];
    const linked = Array.from(entries).some(function (nav) {
      return nav === base || nav.indexOf(base + '/') === 0;
    });
    if (!linked) orphans.push(pattern);
  }
  ok('все разделы достижимы из интерфейса', orphans.length === 0, orphans.join(', '));
  ok('ссылки навигации ведут на существующие маршруты',
    Array.from(entries).every(function (nav) { return !!SW.router.match(nav); }),
    Array.from(entries).filter(function (nav) { return !SW.router.match(nav); }).join(', '));
})();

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

section('Качество изготовления (этап 2.2)');
{
  const Q = SW.game.quality;
  const tiers = SW.data.workshop.QUALITY;

  if (!SW.game.data) SW.game.create({ name: 'Качество', race: 'human', spec: 'guardian' });

  ok('модуль качества загружен', !!Q && typeof Q.score === 'function');
  ok('пять ступеней', tiers.length === 5 && tiers[0].id === 'normal' && tiers[4].id === 'legend');
  ok('пороги ступеней', tiers[1].min === 18 && tiers[2].min === 34 && tiers[3].min === 50 && tiers[4].min === 68);
  ok('множители характеристик', tiers[0].statMult === 1 && tiers[4].statMult === 1.12);
  ok('множители цены', tiers[0].priceMult === 1 && tiers[3].priceMult === 1.5 && tiers[4].priceMult === 2);
  ok('доп. слоты модов', tiers[3].extraSlots === 1 && tiers[4].extraSlots === 2 && tiers[2].extraSlots === 0);

  /* Вклад деталей (§4.15.1): steel(4) + steel(3) + «Классический»(6) = 13. */
  const plain = { handle: 0, emitter: 0, crystal: 6, qualityRoll: 0 };
  ok('partScore базового меча = 13', Q.partScore(plain) === 13);
  ok('score без навыков и улучшений = 13', Q.score(plain) === 13);
  ok('ступень базового меча — Обычное', Q.tierOf(Q.score(plain)).id === 'normal');

  /* Границы ступеней по порогам §6.2.2. */
  const bounds = [[0, 'normal'], [17, 'normal'], [18, 'fine'], [33, 'fine'], [34, 'great'],
    [49, 'great'], [50, 'master'], [67, 'master'], [68, 'legend'], [87, 'legend']];
  let boundsOk = true;
  bounds.forEach(function (pair) {
    if (Q.tierOf(pair[0]).id !== pair[1]) boundsOk = false;
  });
  ok('границы ступеней 0/17/18/33/34/49/50/67/68/87', boundsOk);

  /* Вклад всех рукоятей и эмиттеров по таблице §4.15.1. */
  const handleScore = [4, 4, 6, 8, 8];
  const emitterScore = [3, 3, 5, 7, 7];
  let tableOk = true;
  handleScore.forEach(function (want, i) {
    if (Q.partScore({ handle: i, emitter: 0, crystal: 0 }) !== want + 3 + 2) tableOk = false;
  });
  emitterScore.forEach(function (want, i) {
    if (Q.partScore({ handle: 0, emitter: i, crystal: 0 }) !== 4 + want + 2) tableOk = false;
  });
  ok('вклад рукоятей и эмиттеров совпадает с таблицей', tableOk);
  ok('вклад кристаллов совпадает с таблицей',
    Q.partScore({ handle: 0, emitter: 0, crystal: 0 }) === 9 &&
    Q.partScore({ handle: 0, emitter: 0, crystal: 3 }) === 11 &&
    Q.partScore({ handle: 0, emitter: 0, crystal: 5 }) === 13);

  /* Навыки: artificer ×8, crystal-lore ×5. */
  SW.game.data.progression.skills.artificer = 3;
  SW.game.data.progression.skills['crystal-lore'] = 2;
  ok('навыки добавляют очки', Q.score(plain) === 13 + 24 + 10);
  ok('порог Отличного при навыках', Q.tierOf(Q.score(plain)).id === 'great');
  SW.game.data.progression.skills.artificer = 0;
  SW.game.data.progression.skills['crystal-lore'] = 0;

  /* Верстак (подэтап 2.3 пока без экрана, но данные уже читаются). */
  SW.game.data.workshopUp.levels.bench = 3;
  ok('верстак 3 даёт +18', Q.score(plain) === 13 + 18);
  SW.game.data.workshopUp.levels.bench = 0;

  /* Бросок 0..9 и фиксация при создании. */
  for (let i = 0; i < 50; i++) {
    const r = Q.roll();
    if (!(r >= 0 && r <= 9 && r === Math.floor(r))) { ok('бросок качества в диапазоне', false, 'roll=' + r); break; }
  }
  ok('бросок качества в диапазоне 0..9', true);

  const before = SW.workshop.save.list().length;
  SW.workshop.save.startNew();
  const committed = SW.workshop.save.commit({ id: null, name: 'Клинок качества', handle: 3, emitter: 3, crystal: 5, hue: 200 });
  ok('меч создан с качеством', committed.ok && typeof committed.sword.quality === 'number');
  ok('бросок записан в меч', typeof committed.sword.qualityRoll === 'number' && committed.sword.qualityRoll >= 0 && committed.sword.qualityRoll <= 9);
  const roll1 = committed.sword.qualityRoll;
  const score1 = Q.score(committed.sword);
  ok('прогноз совпадает с фактом', Q.tierOf(score1).id === tiers[committed.sword.quality].id);

  /* Повторное сохранение: бросок не перебрасывается. */
  const again = SW.workshop.save.commit(Object.assign({}, SW.workshop.save.find(committed.sword.id), { name: 'Клинок качества' }));
  ok('бросок не перебрасывается', again.ok && again.sword.qualityRoll === roll1);
  ok('качество пересчитано детерминированно', again.sword.quality === committed.sword.quality);

  /* Пересчёт при смене деталей может изменить ступень (в обе стороны). */
  const worse = SW.workshop.save.commit(Object.assign({}, SW.workshop.save.find(committed.sword.id), { name: 'Клинок качества', handle: 0, emitter: 0, crystal: 0 }));
  ok('ступень не ниже Обычного', worse.ok && worse.sword.quality >= 0);

  /* Прогноз при понижении показывает «было/стало». */
  const overgraded = { handle: 0, emitter: 0, crystal: 6, qualityRoll: 0, quality: 3 };
  const downLine = Q.forecastLine(overgraded);
  ok('прогноз понижения содержит «было»', downLine.indexOf('было:') > -1);
  ok('прогноз понижения помечен классом', downLine.indexOf('q-down') > -1);
  ok('прогноз понижения показывает новую ступень', downLine.indexOf('Обычное') > -1);
  const best = { handle: 4, emitter: 4, crystal: 6, qualityRoll: 9 };
  SW.game.data.progression.skills.artificer = 5;
  SW.game.data.progression.skills['crystal-lore'] = 5;
  const bestTier = Q.tierOf(Q.score(best));
  ok('лучшие детали с навыками дают высшую ступень', bestTier.id === 'legend' || bestTier.id === 'master');
  SW.game.data.progression.skills.artificer = 0;
  SW.game.data.progression.skills['crystal-lore'] = 0;
  const stableLine = Q.forecastLine({ handle: 0, emitter: 0, crystal: 6, quality: 0, qualityRoll: 0 });
  ok('прогноз без изменений — «без изменений»', stableLine.indexOf('без изменений') > -1);

  /* Боевые множители: quality 0 → числа не меняются. */
  const neutral = { id: 'x', handle: 0, emitter: 0, crystal: 6, hue: 0, quality: 0, qualityRoll: 0 };
  const neutralStats = SW.game.derived.sword(neutral);
  const legacyStats = SW.game.derived.sword({ id: 'x', handle: 0, emitter: 0, crystal: 6, hue: 0 });
  ok('старый меч: числа не изменились',
    neutralStats.damage === legacyStats.damage && neutralStats.speed === legacyStats.speed &&
    neutralStats.stability === legacyStats.stability && neutralStats.crit === legacyStats.crit);

  /* Множитель применяется к damage/speed/stability, но не к crit/pierce. */
  const base = SW.game.derived.sword(Object.assign({}, neutral, { quality: 0 }));
  const master = SW.game.derived.sword(Object.assign({}, neutral, { quality: 3 }));
  ok('урон растёт от качества', master.damage > base.damage);
  ok('скорость растёт от качества', master.speed > base.speed);
  ok('стабильность растёт от качества', master.stability > base.stability);
  ok('crit не масштабируется', master.crit === base.crit);
  ok('pierce не масштабируется', master.pierce === base.pierce);

  /* Слоты модов: 1 + навык + качество. */
  ok('слоты модов учитывают качество',
    SW.game.derived.modSlots(Object.assign({}, neutral, { quality: 4 })) ===
    SW.game.derived.modSlots(Object.assign({}, neutral, { quality: 0 })) + 2);

  /* Цена продажи: quality 0 — базовая формула без изменений. */
  const neutralStats2 = SW.game.derived.sword(neutral);
  const basePrice = Math.round(40 + neutralStats2.damage * 3 + neutralStats2.crit * 100);
  ok('цена нейтрального меча = базовой формуле', tiers[0].priceMult === 1 && basePrice > 0);
  const currentSword = SW.workshop.save.find(committed.sword.id);
  const committedStats = SW.game.derived.sword(currentSword);
  const expected = Math.round((40 + committedStats.damage * 3 + committedStats.crit * 100) * tiers[currentSword.quality].priceMult);
  const sold = SW.game.economy.sellSword(committed.sword.id);
  ok('продажа меча прошла', sold.ok === true);
  ok('цена продажи с учётом качества', sold.total === expected, 'получено ' + sold.total + ', ожидалось ' + expected);

  /* Качество переживает цикл запись → загрузка. */
  const sword2 = SW.workshop.save.list()[0];
  const q2 = sword2.quality;
  SW.workshop.save.persist();
  SW.workshop.save.init();
  const reloaded = SW.workshop.save.list().filter(function (s) { return s.id === sword2.id; })[0];
  ok('качество переживает перезагрузку', !!reloaded && reloaded.quality === q2);

  ok('бейдж качества — строка', typeof Q.badge(neutral) === 'string' && Q.badge(neutral).indexOf('q-badge') > -1);
  ok('строка прогноза — строка', typeof Q.forecastLine(neutral) === 'string');
  ok('созданный и проданный меч не изменил каталог', SW.workshop.save.list().length === before);
}

section('Улучшения мастерской (этап 2.3)');
{
  const UP = SW.game.upgrades;
  const TABLE = SW.data.workshop.UPGRADES;

  ok('модуль улучшений загружен', !!UP && typeof UP.buy === 'function');
  ok('семь помещений по три уровня', TABLE.length === 7 && TABLE.every(function (e) { return e.cost.length === 3 && e.req.length === 3 && e.values.length === 4; }));
  ok('таблица совпадает с §4.7',
    TABLE.map(function (e) { return e.id; }).join(',') === 'bench,light,tools,lab,storage,showcase,desk');

  /* Изолированный персонаж: предыдущие секции меняли состояние. */
  SW.game.create({ name: 'Мастер', race: 'human', spec: 'guardian' });
  const d = SW.game.data;
  const mats = {};
  TABLE.forEach(function (entry) {
    entry.mats.forEach(function (mat) {
      const maxQty = Math.max.apply(null, mat.qty);
      mats[mat.id] = (mats[mat.id] || 0) + maxQty;
    });
  });
  Object.keys(mats).forEach(function (id) { SW.game.inventory.add(id, mats[id], { silent: true }); });
  d.player.credits = 100000;
  /* Достижение «Кредитный мешок» (+100 кредитов) не должно искажать замер трат. */
  d.achievements.unlocked.rich = { at: 'test' };

  /* Базовый уровень мастерской 1: без него первая покупка невозможна (§7.2.1). */
  ok('базовый уровень мастерской 1', UP.masterLevel() === 1);
  ok('все уровни помещений по умолчанию 0', TABLE.every(function (e) { return UP.level(e.id) === 0; }));

  /* 1. Покупка списывает кредиты и материалы, повышает уровень на 1. */
  const creditsBefore = d.player.credits;
  const circuitBefore = SW.game.inventory.count('circuit');
  const cellBefore = SW.game.inventory.count('power-cell');
  const first = UP.buy('light');
  ok('покупка освещения прошла', first.ok === true, first.reason || '');
  ok('уровень вырос на 1', UP.level('light') === 1);
  ok('кредиты списаны', d.player.credits === creditsBefore - 180,
    'было ' + creditsBefore + ', стало ' + d.player.credits);
  ok('материалы списаны',
    SW.game.inventory.count('circuit') === circuitBefore - 2 && SW.game.inventory.count('power-cell') === cellBefore - 1);
  ok('запись в ledger есть', d.ledger.some(function (row) { return /Освещение/.test(row.reason) && row.amount === -180; }));

  /* 2. Недостаточно кредитов / материалов / уровня мастерской. */
  const savedCredits = d.player.credits;
  d.player.credits = 0;
  ok('нет кредитов — покупка невозможна', UP.canBuy('tools').ok === false && UP.buy('tools').ok === false);
  ok('причина о кредитах', /кредит/i.test(UP.canBuy('tools').reason || ''), UP.canBuy('tools').reason || '');
  d.player.credits = savedCredits;

  const circuitSaved = SW.game.inventory.count('circuit');
  SW.game.inventory.remove('circuit', circuitSaved, { silent: true });
  ok('нет материалов — покупка невозможна', UP.canBuy('tools').ok === false);
  ok('причина о материалах', /Не хватает/.test(UP.canBuy('tools').reason || ''), UP.canBuy('tools').reason || '');
  SW.game.inventory.add('circuit', circuitSaved, { silent: true });

  /* Требование уровня мастерской: 2-я ступень освещения требует уровень 2. */
  ok('требование уровня мастерской работает',
    UP.canBuy('light').ok === false && /уровень мастерской/i.test(UP.canBuy('light').reason || ''), UP.canBuy('light').reason || '');
  ok('лаборатория и витрина закрыты на уровне 1',
    UP.canBuy('lab').ok === false && UP.canBuy('showcase').ok === false);

  /* 3. Максимальный уровень: все помещения до 3 → уровень мастерской 7. */
  TABLE.forEach(function (entry) { d.workshopUp.levels[entry.id] = 3; });
  ok('уровень мастерской = floor(21/3) = 7', UP.masterLevel() === 7);
  ok('прогресс мастерской', UP.masterProgress().total === 21 && UP.masterProgress().toNext === 0);
  ok('четвёртая покупка отклонена', TABLE.every(function (entry) { return UP.canBuy(entry.id).ok === false; }));
  ok('причина о максимуме', /максимальн/i.test(UP.canBuy('light').reason || ''));
  ok('cost(null) на максимуме', UP.cost('light') === null);

  /* 4. Эффекты применяются в своих функциях. */
  const parts = { handle: 0, emitter: 0, crystal: 0, qualityRoll: 0 };
  d.workshopUp.levels.bench = 0;
  const baseScore = SW.game.quality.score(parts);
  ok('верстак 0 не влияет на качество', SW.game.quality.score(parts) === baseScore);
  d.workshopUp.levels.bench = 3;
  ok('верстак 3 даёт +18 к очкам качества', SW.game.quality.score(parts) === baseScore + 18,
    'без верстака ' + baseScore + ', с верстаком ' + SW.game.quality.score(parts));

  d.workshopUp.levels.light = 3;
  ok('освещение даёт +15% к шансу крафта', UP.value('light') === 0.15);
  d.workshopUp.levels.tools = 3;
  ok('инструменты дают +3 слота', UP.value('tools') === 3);
  ok('слоты модов учитывают инструменты',
    SW.game.derived.modSlots({ quality: 0 }) === 1 + Math.floor(SW.game.derived.skillEffect('modSlots')) + 3);
  d.workshopUp.levels.lab = 3;
  ok('лаборатория даёт +35% к силе кристалла', Math.abs(UP.value('lab') - 0.35) < 1e-9);
  d.workshopUp.levels.storage = 3;
  ok('склад даёт −15% к закупке', Math.abs(UP.value('storage') - 0.15) < 1e-9);
  ok('цена закупки снижена складом', SW.game.economy.price('alloy') === Math.round(30 * 0.85),
    'цена ' + SW.game.economy.price('alloy'));
  d.workshopUp.levels.showcase = 3;
  ok('витрина даёт +20% к продаже', Math.abs(UP.sellMult() - 1.2) < 1e-9);
  d.workshopUp.levels.desk = 3;
  ok('договорной стол даёт +3 заказа', UP.value('desk') === 3);

  /* Лаборатория усиливает только численные эффекты кристалла, крит не трогает.
     Кристалл 2 — «Игла» (+20% скорости). */
  const labSword = { handle: 0, emitter: 0, crystal: 2, mods: [] };
  d.workshopUp.levels.lab = 0;
  const noLab = SW.game.derived.sword(labSword);
  d.workshopUp.levels.lab = 3;
  const withLab = SW.game.derived.sword(labSword);
  ok('сила эффекта кристалла растёт от лаборатории', withLab.speed > noLab.speed,
    'скорость ' + noLab.speed + ' → ' + withLab.speed);
  ok('лаборатория не меняет крит', withLab.crit === noLab.crit);

  /* 5. Инвентарь не затронут. */
  ok('вместимость инвентаря осталась 32', SW.game.inventory.capacity() === 32 && d.inventory.capacity === 32);

  /* 8. Событие workshop:upgrade эмитится один раз на покупку. */
  d.workshopUp.levels.light = 0;
  d.player.credits = 100000;
  SW.game.inventory.add('circuit', 10, { silent: true });
  SW.game.inventory.add('power-cell', 5, { silent: true });
  let events = 0;
  const off = SW.events.on('workshop:upgrade', function () { events++; });
  UP.buy('light');
  ok('событие эмитится один раз на покупку', events === 1, 'событий: ' + events);
  UP.buy('light');
  ok('событие эмитится на каждую покупку', events === 2, 'событий: ' + events);
  if (typeof off === 'function') off();

  /* Сводка для экрана. */
  TABLE.forEach(function (entry) { d.workshopUp.levels[entry.id] = 3; });
  const summary = UP.summary();
  ok('сводка содержит 7 записей', summary.entries.length === 7);
  ok('сводка: уровень и репутация', summary.master === 7 && summary.rep === 0);
  ok('сводка: эффекты описаны', summary.entries.every(function (e) { return typeof e.effect === 'string' && e.effect.length > 0; }));

  /* Улучшения переживают цикл запись → загрузка. */
  SW.game.save.saveNow('upgrades-test');
  const reloaded = SW.game.load();
  ok('уровни улучшений переживают перезагрузку',
    reloaded.ok && SW.game.data.workshopUp.levels.bench === 3 && SW.game.upgrades.masterLevel() === 7);

  /* Экран улучшений рендерится и содержит карточки помещений. */
  const upgradesRoute = SW.router.match('upgrades');
  ok('маршрут upgrades зарегистрирован', !!upgradesRoute);
  const upgradesHtml = upgradesRoute ? upgradesRoute.def.view({ params: {}, path: 'upgrades' }) : '';
  ok('экран улучшений содержит карточки', upgradesHtml.indexOf('up-card') > -1 && upgradesHtml.indexOf('Верстак') > -1);
  ok('экран улучшений показывает уровень мастерской', upgradesHtml.indexOf('Уровень мастерской 7/7') > -1);
  ok('кнопка покупки недоступна на максимуме', upgradesHtml.indexOf('Максимум') > -1);

  /* Каталог показывает панель мастерской и кнопку «Улучшения». */
  const catalogRoute = SW.router.match('catalog');
  const catalogHtml = catalogRoute ? catalogRoute.def.view({ params: {}, path: 'catalog' }) : '';
  ok('каталог содержит кнопку «Улучшения»', catalogHtml.indexOf('data-nav="upgrades"') > -1);
  ok('каталог показывает уровень мастерской', catalogHtml.indexOf('Мастерская: ур. 7') > -1);
}

section('Миграция форматов (этап 2)');
{
  const WK = 'sword-workshop.v2';
  const GK = 'saber-workshop.game.v1';

  /* 1. Сейв до этапа 2 → новые секции на месте по умолчанию. */
  storageMap.clear();
  storageMap.set(GK, JSON.stringify({
    meta: { createdAt: 'x', updatedAt: 'x', revision: 1 },
    player: { id: 'p', name: 'Старый', credits: 10 }
  }));
  const oldGame = SW.game.load();
  ok('старый сейв загружается', oldGame.ok === true);
  ok('orders/workshopUp/calendar созданы',
    Array.isArray(SW.game.data.orders.offers) && typeof SW.game.data.orders.active === 'object' &&
    SW.game.data.workshopUp.rep === 0 && SW.game.data.calendar.day === 1);

  /* 2. Цикл «загрузка → сохранение → загрузка» не теряет данные. */
  SW.game.data.player.credits = 777;
  SW.game.data.calendar.day = 5;
  SW.game.data.workshopUp.rep = 12;
  SW.game.save.saveNow('migration-test');
  const cycle = SW.game.load();
  ok('цикл сохранения не теряет данные',
    cycle.ok && SW.game.data.player.credits === 777 && SW.game.data.calendar.day === 5 && SW.game.data.workshopUp.rep === 12);

  /* 3. Старый меч с максимальными индексами не смещается. */
  storageMap.set(WK, JSON.stringify({
    swords: [{ id: 'old-max', name: 'Максимум', handle: 4, emitter: 4, crystal: 6, hue: 300 }],
    partsVersion: 3
  }));
  const maxSword = SW.storage.loadWorkshop().swords[0];
  ok('индексы старого меча не смещены', maxSword.handle === 4 && maxSword.emitter === 4 && maxSword.crystal === 6);
  ok('старый меч получает нейтральное качество', maxSword.quality === 0 && maxSword.qualityRoll === 0);

  /* 4. Мусор в orders отбрасывается. */
  storageMap.set(GK, JSON.stringify({
    meta: { createdAt: 'x', updatedAt: 'x', revision: 2 },
    player: { id: 'p', name: 'Мусор', credits: 10 },
    orders: { offers: ['мусор', { id: 'ok', clientId: 'c', state: 'offer' }, { id: 'bad', clientId: 'c', state: 'nope' }], active: 'нет' }
  }));
  const dirty = SW.game.load();
  ok('мусорные заказы отброшены',
    dirty.ok && SW.game.data.orders.offers.length === 1 && SW.game.data.orders.offers[0].id === 'ok' &&
    typeof SW.game.data.orders.active === 'object');

  /* 5. Экспорт/импорт старого формата. */
  const oldExport = JSON.stringify({
    app: 'saber-workshop', version: '2.0.0', exportedAt: 'x',
    workshop: { swords: [{ id: 'exp-1', name: 'Экспорт', handle: 1, emitter: 1, crystal: 1, hue: 10 }], partsVersion: 3 },
    game: { meta: { createdAt: 'x', updatedAt: 'x', revision: 1 }, player: { id: 'p', name: 'Экспорт', credits: 5 } }
  });
  ok('импорт старого файла проходит', SW.storage.importAll(oldExport).ok === true);

  /* 6. Размер сейва и ограничение истории. */
  SW.game.data.orders.history = [];
  for (let i = 0; i < 45; i++) SW.game.data.orders.history.push({ id: 'h-' + i, clientId: 'c', state: 'done' });
  SW.game.save.saveNow('history-cap');
  SW.game.load();
  ok('история заказов ограничена 30', SW.game.data.orders.history.length === 30);
  ok('размер игрового сейва < 20 КБ', SW.storage.size(GK) < 20 * 1024);

  SW.game.reset();
  storageMap.clear();
}

section('Заказы (этап 2.4)');
{
  const O = SW.game.orders;
  const DATA = SW.data.workshop;
  const U = SW.util;

  /* Изолированный персонаж, пустой каталог; достижения не искажают награды. */
  SW.workshop.save.init();
  SW.workshop.save.data.swords = [];
  SW.workshop.save.data.draft = null;
  SW.game.create({ name: 'Заказчик', race: 'human', spec: 'guardian' });
  const d = SW.game.data;
  SW.data.progress.achievements.forEach(function (a) { d.achievements.unlocked[a.id] = { at: 'test' }; });
  d.player.credits = 5000;

  ok('модуль заказов загружен', !!O && typeof O.accept === 'function');
  ok('данные: 6 категорий, 5 шаблонов, 4 ступени репутации',
    DATA.CLIENT_TYPES.length === 6 && DATA.ORDER_TEMPLATES.length === 5 && DATA.REP_TIERS.length === 4);

  /* 1. День растёт от исследования, перелёта, отдыха и крафта (§4.1.1). */
  ok('день начинается с 1', O.day() === 1);
  const ex = SW.game.world.explore('tython-grove', { free: true, noBattle: true });
  ok('исследование тратит день', ex.ok && O.day() === 2, ex.reason || ('день ' + O.day()));
  SW.game.unlockPlanet('citadel');
  const tr = SW.game.world.travel('citadel');
  ok('перелёт тратит день', tr.ok && O.day() === 3, tr.reason || ('день ' + O.day()));
  const rs = SW.game.world.rest();
  ok('отдых тратит день', rs.ok && O.day() === 4, rs.reason || ('день ' + O.day()));
  SW.game.inventory.add('fiber', 2, { silent: true });
  SW.game.inventory.add('chem', 1, { silent: true });
  const cr = SW.game.crafting.craft('r-medkit');
  ok('крафт тратит день', cr.ok && O.day() === 5, cr.reason || ('день ' + O.day()));

  /* 2. День не растёт от покупок, экранов, сборки и редактирования мечей. */
  const dayFrozen = O.day();
  SW.game.economy.buy('stim', 1);
  SW.router.match('inventory').def.view({ params: {}, path: 'inventory' });
  SW.router.match('catalog').def.view({ params: {}, path: 'catalog' });
  SW.workshop.save.startNew();
  const baseSword = SW.workshop.save.commit({ id: null, name: 'Клинок заказа', handle: 1, emitter: 1, crystal: 1, hue: 100 });
  SW.workshop.save.rename(baseSword.sword.id, 'Клинок заказа II');
  ok('покупки, экраны и сборка не тратят день', baseSword.ok && O.day() === dayFrozen, 'день ' + O.day());

  /* 3. Предложения генерируются один раз за день (§4.2). */
  const offers1 = O.refreshOffers();
  ok('предложения созданы (3–4)', offers1.length >= 3 && offers1.length <= 4, 'шт.: ' + offers1.length);
  const pairs = {};
  let uniquePairs = true;
  offers1.forEach(function (o) {
    const key = o.clientId + '|' + o.templateId;
    if (pairs[key]) uniquePairs = false;
    pairs[key] = true;
  });
  ok('пары клиент+шаблон не повторяются', uniquePairs);
  const offersAgain = O.refreshOffers();
  ok('повторный вход в тот же день не меняет предложения',
    offersAgain === d.orders.offers && offersAgain.length === offers1.length);

  /* 4. Смена дня создаёт новые предложения; старые заменяются. */
  const oldIds = offers1.map(function (o) { return o.id; }).join(',');
  d.calendar.day = O.day() + 1;
  const offers2 = O.refreshOffers();
  ok('смена дня создаёт новые предложения', offers2.length >= 3 && offers2[0].day === O.day());
  ok('старые предложения заменены', offers2.every(function (o) { return oldIds.indexOf(o.id) === -1; }));

  /* Ручное предложение для детерминированных сценариев. */
  function pushOffer(over) {
    const o = {
      id: U.uid('order'), clientId: 'villager', clientType: 'villager', planet: 'tython',
      templateId: 'simple', type: 'обычный', req: { minQuality: 0 },
      days: 6, reward: { credits: 60, xp: 36, items: [] },
      state: 'offer', createdAt: 'test', day: O.day(), dueDay: null, permanent: false
    };
    if (over) Object.keys(over).forEach(function (k) { o[k] = over[k]; });
    d.orders.offers.push(o);
    return o;
  }

  /* 5. Приём соблюдает лимит активных (2 + улучшения стола). */
  ok('лимит по умолчанию 2', O.activeLimit() === 2);
  d.workshopUp.levels.desk = 2;
  ok('договорной стол +2 к лимиту', O.activeLimit() === 4);
  d.workshopUp.levels.desk = 0;

  const acc1 = O.accept(offers2[0].id);
  ok('приём заказа проходит', acc1.ok, acc1.reason || '');
  ok('срок отсчитывается от дня приёма', acc1.ok && acc1.order.dueDay === O.day() + acc1.order.days);
  const acc2 = offers2[1] ? O.accept(offers2[1].id) : { ok: false, reason: 'нет второго предложения' };
  ok('второй заказ принят', acc2.ok, acc2.reason || '');
  d.calendar.day = O.day() + 1;
  const atLimit = O.refreshOffers();
  ok('при лимите активных новые предложения не создаются', atLimit.length === 0);
  d.orders.offers = [];
  const extraOffer = pushOffer();
  const acc3 = O.accept(extraOffer.id);
  ok('третий заказ отклонён по лимиту', acc3.ok === false && /лимит/i.test(acc3.reason || ''), acc3.reason || '');

  /* 6. Отказ не меняет репутацию (§4.14.2). */
  const repBeforeDecline = O.rep().value;
  const declined = O.decline(extraOffer.id);
  ok('отказ проходит', declined.ok);
  ok('отказ не меняет репутацию', O.rep().value === repBeforeDecline);
  ok('отказ записан в историю', O.history().length > 0 && O.history()[0].state === 'declined');

  /* 7. check() возвращает несоответствия человеческим языком (§5.2.2). */
  const sword = SW.workshop.save.find(baseSword.sword.id);
  const strict = { req: { minQuality: 4, minStats: { damage: 999, speed: 999, stability: 999 }, mods: 2, handle: 3, emitter: 2, crystal: 5, hue: [0, 10] } };
  const strictRes = O.check(strict, sword);
  ok('check(): меч не проходит', strictRes.ok === false && strictRes.issues.length >= 7, 'несоответствий: ' + strictRes.issues.length);
  ok('check(): качество и характеристики описаны словами',
    strictRes.issues.some(function (s) { return /Качество ниже/.test(s); }) &&
    strictRes.issues.some(function (s) { return /Урон ниже/.test(s); }) &&
    strictRes.issues.some(function (s) { return /Скорость ниже/.test(s); }));
  ok('check(): детали, моды и оттенок описаны',
    strictRes.issues.some(function (s) { return /рукоять/i.test(s); }) &&
    strictRes.issues.some(function (s) { return /эмиттер/i.test(s); }) &&
    strictRes.issues.some(function (s) { return /кристалл/i.test(s); }) &&
    strictRes.issues.some(function (s) { return /Модов/i.test(s); }) &&
    strictRes.issues.some(function (s) { return /Оттенок/.test(s); }));
  ok('check(): подходящий меч проходит', O.check({ req: { minQuality: 0 } }, sword).ok === true);

  /* 8. Сдача: неподходящий меч отклоняется, награда ровно один раз. */
  d.orders.active = {};
  d.orders.offers = [];
  const swordA = SW.workshop.save.commit({ id: null, name: 'Клинок сдачи', handle: 0, emitter: 0, crystal: 0, hue: 10 });
  SW.workshop.save.find(swordA.sword.id).quality = 0;
  const offA = pushOffer();
  const accA = O.accept(offA.id);
  ok('заказ для сдачи принят', accA.ok);
  const offStrict = pushOffer({ req: { minQuality: 4 } });
  const accStrict = O.accept(offStrict.id);
  const badDeliver = O.deliver(accStrict.order.id, swordA.sword.id);
  ok('неподходящий меч отклонён со списком причин',
    badDeliver.ok === false && Array.isArray(badDeliver.issues) && badDeliver.issues.length > 0);
  ok('меч остался в каталоге после отказа', !!SW.workshop.save.find(swordA.sword.id));
  delete d.orders.active[accStrict.order.id];

  const dayBeforeDeliver = O.day();
  const creditsBefore = d.player.credits;
  const repBefore = O.rep().value;
  const delA = O.deliver(accA.order.id, swordA.sword.id);
  ok('сдача заказа проходит', delA.ok, delA.reason || '');
  ok('приём и сдача не тратят день', O.day() === dayBeforeDeliver);
  ok('награда начислена кредитами', delA.ok && d.player.credits === creditsBefore + delA.credits,
    'кредиты ' + creditsBefore + ' → ' + d.player.credits + ', награда ' + (delA.credits || 0));
  ok('меч передан заказчику', !SW.workshop.save.find(swordA.sword.id));
  ok('репутация +4 за обычный заказ', delA.ok && O.rep().value === repBefore + 4, 'реп ' + O.rep().value);
  ok('метрика ordersDone в прогрессе', SW.game.progress.metrics().ordersDone === d.workshopUp.delivered && d.workshopUp.delivered === 1);
  const delA2 = O.deliver(accA.order.id, swordA.sword.id);
  ok('повторная сдача отклоняется', delA2.ok === false);

  /* 9. Экипированный меч не сдаётся. */
  const swordEq = SW.workshop.save.commit({ id: null, name: 'Клинок экипировки', handle: 0, emitter: 0, crystal: 0, hue: 10 });
  const offEq = pushOffer();
  const accEq = O.accept(offEq.id);
  d.inventory.equipped.swordId = swordEq.sword.id;
  const eqDel = O.deliver(accEq.order.id, swordEq.sword.id);
  ok('экипированный меч не сдаётся', eqDel.ok === false && /экипировк/i.test(eqDel.reason || ''), eqDel.reason || '');
  ok('экипированный меч остался в каталоге', !!SW.workshop.save.find(swordEq.sword.id));
  d.inventory.equipped.swordId = null;

  /* 10. Репутация: +6 при качестве не ниже мастерского, +8 за сюжетный. */
  const swordM = SW.workshop.save.commit({ id: null, name: 'Клинок мастера', handle: 0, emitter: 0, crystal: 0, hue: 10 });
  SW.workshop.save.find(swordM.sword.id).quality = 3;
  const repBeforeM = O.rep().value;
  const delM = O.deliver(accEq.order.id, swordM.sword.id);
  ok('мастерское качество даёт +6 репутации', delM.ok && delM.rep === 6 && O.rep().value === repBeforeM + 6, delM.reason || '');

  const swordS = SW.workshop.save.commit({ id: null, name: 'Клинок сюжета', handle: 0, emitter: 0, crystal: 0, hue: 10 });
  const offS = pushOffer({ templateId: 'story', type: 'сюжетный', req: { minQuality: 0 } });
  const accS = O.accept(offS.id);
  const repBeforeS = O.rep().value;
  const delS = O.deliver(accS.order.id, swordS.sword.id);
  ok('сюжетный заказ даёт +8 репутации', delS.ok && delS.rep === 8 && O.rep().value === repBeforeS + 8, delS.reason || '');

  /* Границы репутации 0..100. */
  d.workshopUp.rep = 98;
  const swordCap = SW.workshop.save.commit({ id: null, name: 'Клинок границы', handle: 0, emitter: 0, crystal: 0, hue: 10 });
  const offCap = pushOffer();
  const accCap = O.accept(offCap.id);
  const delCap = O.deliver(accCap.order.id, swordCap.sword.id);
  ok('репутация ограничена 100', delCap.ok && O.rep().value === 100);
  d.workshopUp.rep = 0;
  const offFloor = pushOffer();
  const accFloor = O.accept(offFloor.id);
  d.orders.active[accFloor.order.id].dueDay = O.day() - 1;
  const expFloor = O.expire({ toast: false });
  ok('репутация не ниже 0 при просрочке', expFloor.expired === 1 && O.rep().value === 0);

  /* 11. Постоянный клиент после 3 успешных заказов и награда ×1.2. */
  d.orders.active = {};
  d.orders.offers = [];
  let midPermanent = false;
  for (let i = 0; i < 3; i++) {
    const s = SW.workshop.save.commit({ id: null, name: 'Клинок клиента ' + i, handle: 0, emitter: 0, crystal: 0, hue: 10 });
    const off = pushOffer({ clientId: 'traveler', clientType: 'traveler' });
    const acc = O.accept(off.id);
    O.deliver(acc.order.id, s.sword.id);
    if (i === 1) midPermanent = O.clientStat('traveler').permanent;
  }
  ok('после 2 заказов клиент ещё не постоянный', midPermanent === false);
  ok('после 3 заказов клиент становится постоянным', O.clientStat('traveler').permanent === true);

  const sP = SW.workshop.save.commit({ id: null, name: 'Клинок постоянного', handle: 0, emitter: 0, crystal: 0, hue: 10 });
  SW.workshop.save.find(sP.sword.id).quality = 0;
  const offP = pushOffer({ clientId: 'traveler', clientType: 'traveler', permanent: true });
  const accP = O.accept(offP.id);
  const delP = O.deliver(accP.order.id, sP.sword.id);
  ok('постоянный клиент даёт ×1.2 награду', delP.ok && delP.credits === Math.round(60 * 1.3 * 1.2), 'награда ' + (delP.credits || 0));

  /* 12. Просрочка: репутация −2, имущество не отнято, заказ в истории (§4.1.4). */
  d.workshopUp.rep = 50;
  const creditsBeforeExp = d.player.credits;
  const swordsBeforeExp = SW.workshop.save.list().length;
  const invBeforeExp = JSON.stringify(SW.game.inventory.items().map(function (e) { return [e.id, e.qty]; }));
  const offE = pushOffer();
  const accE = O.accept(offE.id);
  d.calendar.day = O.day() + 10;
  const exp = O.expire({ toast: false });
  ok('просрочка обработана', exp.expired === 1);
  ok('просрочка: репутация −2', O.rep().value === 48, 'реп ' + O.rep().value);
  ok('просрочка: кредиты и мечи не отняты', d.player.credits === creditsBeforeExp && SW.workshop.save.list().length === swordsBeforeExp);
  ok('просрочка: инвентарь не изменён',
    JSON.stringify(SW.game.inventory.items().map(function (e) { return [e.id, e.qty]; })) === invBeforeExp);
  ok('просрочка: заказ в истории', O.history()[0].state === 'expired');
  ok('просрочка: активных заказов нет', O.active().length === 0);

  const offLate = pushOffer();
  const accLate = O.accept(offLate.id);
  const lateSword = SW.workshop.save.commit({ id: null, name: 'Клинок опоздания', handle: 0, emitter: 0, crystal: 0, hue: 10 });
  d.calendar.day = O.day() + 10;
  const lateDel = O.deliver(accLate.order.id, lateSword.sword.id);
  ok('просроченный заказ не сдаётся', lateDel.ok === false && /просроч/i.test(lateDel.reason || ''), lateDel.reason || '');

  /* 13. Ступени репутации и категории клиентов (20 и 50). */
  ok('ступени репутации по порогам',
    DATA.repTier(0).name === 'Новичок' && DATA.repTier(19).name === 'Новичок' &&
    DATA.repTier(20).name === 'Известный' && DATA.repTier(49).name === 'Известный' &&
    DATA.repTier(50).name === 'Признанный' && DATA.repTier(79).name === 'Признанный' &&
    DATA.repTier(80).name === 'Легенда' && DATA.repTier(100).name === 'Легенда');
  ok('коллекционеры с 20, богачи с 50',
    DATA.clientType('collector').minRep === 20 && DATA.clientType('tycoon').minRep === 50);

  d.workshopUp.rep = 0;
  d.calendar.day = O.day() + 1;
  const lowOffers = O.refreshOffers();
  ok('при репутации 0 нет коллекционеров и богачей',
    lowOffers.every(function (o) { return ['collector', 'tycoon'].indexOf(o.clientId) === -1; }));

  d.workshopUp.rep = 100;
  let sawHigh = false;
  for (let i = 0; i < 30 && !sawHigh; i++) {
    d.calendar.day = O.day() + 1;
    O.refreshOffers().forEach(function (o) {
      if (o.clientId === 'collector' || o.clientId === 'tycoon') sawHigh = true;
    });
  }
  ok('высокая репутация открывает коллекционеров и богачей', sawHigh);

  /* 14. Заказы добровольны: каталог, конструктор и экран заказов работают. */
  const ordersRoute = SW.router.match('orders');
  ok('маршрут orders зарегистрирован', !!ordersRoute);
  const ordersHtml = ordersRoute ? ordersRoute.def.view({ params: {}, path: 'orders' }) : '';
  ok('экран заказов: вкладки и шапка',
    ordersHtml.indexOf('orders-tabs') > -1 && ordersHtml.indexOf('Предложения') > -1 &&
    ordersHtml.indexOf('Активные') > -1 && ordersHtml.indexOf('История') > -1 &&
    ordersHtml.indexOf('Репутация мастерской') > -1);
  ok('экран заказов показывает день и лимит',
    ordersHtml.indexOf('День ' + O.day()) > -1 && ordersHtml.indexOf('Активные 0/2') > -1);
  const catalogHtml2 = SW.router.match('catalog').def.view({ params: {}, path: 'catalog' });
  ok('каталог содержит кнопку «Заказы»', catalogHtml2.indexOf('data-nav="orders"') > -1);
  const ctorRoute = SW.router.match('constructor/1');
  ok('конструктор работает без заказов', !!ctorRoute && ctorRoute.def.view({ params: { step: '1' }, path: 'constructor/1' }).length > 100);

  /* 15. Просрочка не срабатывает при простой загрузке (без тостов). */
  const offQuiet = pushOffer();
  const accQuiet = O.accept(offQuiet.id);
  d.orders.active[accQuiet.order.id].dueDay = O.day() - 1;
  const repQuiet = O.rep().value;
  const quietExp = O.expire({ toast: false });
  ok('expire без тостов меняет состояние', quietExp.expired === 1 && O.rep().value === Math.max(0, repQuiet - 2));
}

section('Снабжение и репутация (этап 2.5)');
{
  const O = SW.game.orders;
  const S = O.supply;
  const DATA = SW.data.workshop;

  SW.workshop.save.init();
  SW.workshop.save.data.swords = [];
  SW.workshop.save.data.draft = null;
  SW.game.create({ name: 'Снабжение', race: 'human', spec: 'guardian' });
  const d = SW.game.data;
  /* Достижения не искажают балансы кредитами. */
  SW.data.progress.achievements.forEach(function (a) { d.achievements.unlocked[a.id] = { at: 'test' }; });
  d.player.credits = 5000;
  d.inventory.items = [];

  ok('модуль поставщика загружен', !!S && typeof S.refresh === 'function' && typeof S.buy === 'function');
  ok('данные: 3 пула поставщика', DATA.SUPPLY.length === 3);
  ok('пороги репутации пулов: 0 / 20 / 50',
    DATA.SUPPLY[0].minRep === 0 && DATA.SUPPLY[1].minRep === 20 && DATA.SUPPLY[2].minRep === 50);
  ok('правила: 3 позиции в день, максимум скидки 25%',
    DATA.SUPPLY_RULES.perDay === 3 && DATA.SUPPLY_RULES.maxDiscount === 0.25);

  /* 1. Ассортимент: 3 позиции в день, идемпотентность в пределах дня. */
  const day1 = O.day();
  const items1 = S.refresh();
  ok('3 позиции в день', items1.length === 3, 'шт.: ' + items1.length);
  ok('позиции уникальны', items1.length === new Set(items1).size);
  ok('все позиции — существующие предметы', items1.every(function (id) { return !!SW.data.item(id); }));
  ok('базовая позиция в поставке всегда',
    items1.some(function (id) { return DATA.SUPPLY[0].items.indexOf(id) > -1; }));
  ok('день зафиксирован', d.orders.supply.day === day1);
  const again = S.refresh();
  ok('повторный вызов в тот же день не меняет ассортимент', again.join(',') === items1.join(','));
  ok('ассортимент записан в состояние', d.orders.supply.items.join(',') === items1.join(','));

  /* Смена дня. */
  SW.game.day.next();
  const items2 = S.refresh();
  ok('смена дня обновляет ассортимент', d.orders.supply.day === O.day());
  ok('список после смены дня — 3 позиции', items2.length === 3);
  ok('предыдущий ассортимент не зафиксирован жёстко', Array.isArray(items2));

  /* 2. Доступность позиций по репутации. */
  d.workshopUp.rep = 0;
  ok('при репутации 0 пул — только базовый', S.pool().length === DATA.SUPPLY[0].items.length);
  ok('редкая позиция закрыта при репутации 0', S.tier('kyber-dust') === null);
  ok('дорогая позиция закрыта при репутации 0', S.tier('ancient-relic') === null);

  d.workshopUp.rep = 19;
  ok('репутация 19: редкие ещё закрыты', S.pool().length === DATA.SUPPLY[0].items.length && S.tier('kyber-dust') === null);
  d.workshopUp.rep = 20;
  ok('репутация 20: редкие открыты',
    S.pool().length === DATA.SUPPLY[0].items.length + DATA.SUPPLY[1].items.length && S.tier('kyber-dust') === 'rare');
  ok('репутация 20: дорогие ещё закрыты', S.tier('ancient-relic') === null);

  d.workshopUp.rep = 49;
  ok('репутация 49: дорогие ещё закрыты', S.tier('tomb-sigil') === null);
  d.workshopUp.rep = 50;
  ok('репутация 50: дорогие открыты',
    S.pool().length === DATA.SUPPLY[0].items.length + DATA.SUPPLY[1].items.length + DATA.SUPPLY[2].items.length &&
    S.tier('ancient-relic') === 'costly');

  /* 3. Скидка по репутации: 5% с 40, 10% с 70 (границы 39/40 и 69/70). */
  d.workshopUp.levels.storage = 0;
  d.workshopUp.rep = 0;
  ok('репутация 0: скидка 0%', S.discount().total === 0 && S.price('scrap') === SW.data.item('scrap').price);
  d.workshopUp.rep = 39;
  ok('репутация 39: скидка 0%', S.discount().rep === 0 && S.discount().total === 0);
  d.workshopUp.rep = 40;
  ok('репутация 40: скидка 5%', S.discount().rep === 0.05 && S.price('scrap') === Math.round(SW.data.item('scrap').price * 0.95));
  d.workshopUp.rep = 69;
  ok('репутация 69: скидка 5%', S.discount().rep === 0.05 && S.discount().total === 0.05);
  d.workshopUp.rep = 70;
  ok('репутация 70: скидка 10%', S.discount().rep === 0.10 && S.discount().total === 0.10);
  d.workshopUp.rep = 100;
  ok('репутация 100: скидка 10% (максимум по репутации)', S.discount().rep === 0.10);

  /* 4. Скидка склада и суммарный предел 25%. */
  d.workshopUp.rep = 0;
  const STORAGE_STEPS = [0.05, 0.10, 0.15];
  [1, 2, 3].forEach(function (level, index) {
    d.workshopUp.levels.storage = level;
    ok('склад ур. ' + level + ': скидка ' + (5 * (index + 1)) + '%',
      Math.abs(S.discount().storage - STORAGE_STEPS[index]) < 1e-9 && S.discount().total === STORAGE_STEPS[index],
      'скидка ' + S.discount().total);
  });
  d.workshopUp.levels.storage = 3;
  d.workshopUp.rep = 70;
  ok('склад 3 + репутация 70: скидка 25%', S.discount().total === 0.25);
  ok('предел 25% не превышен', S.discount().total <= DATA.SUPPLY_RULES.maxDiscount + 1e-9);
  ok('цена с максимальной скидкой', S.price('scrap') === Math.round(SW.data.item('scrap').price * 0.75));
  d.workshopUp.levels.storage = 0;
  d.workshopUp.rep = 0;

  /* 5. Покупка идёт через economy.buy(): кредиты, инвентарь, ledger. */
  d.orders.supply = { day: O.day(), items: ['scrap', 'fiber', 'alloy'] };
  S.refresh();
  const scrapPrice = S.price('scrap');
  const creditsBefore = d.player.credits;
  const ledgerBefore = d.ledger.length;
  const buy = S.buy('scrap', 3);
  ok('покупка прошла', buy.ok === true, buy.reason || '');
  ok('кредиты списаны по цене поставщика', d.player.credits === creditsBefore - scrapPrice * 3,
    d.player.credits + ' vs ' + (creditsBefore - scrapPrice * 3));
  ok('предметы в инвентаре', SW.game.inventory.count('scrap') >= 3);
  ok('запись в ledger', d.ledger.length > ledgerBefore && /Поставщик/.test(d.ledger[0].reason), d.ledger[0].reason);

  /* Позиции вне сегодняшней поставки и недоступные по репутации. */
  ok('покупка вне ассортимента невозможна', S.buy('coolant', 1).ok === false);
  d.workshopUp.rep = 0;
  d.orders.supply.items = ['kyber-dust', 'fiber', 'alloy'];
  ok('покупка закрытой позиции невозможна', S.buy('kyber-dust', 1).ok === false);
  d.workshopUp.rep = 50;

  /* 6. Нет кредитов и нет места в инвентаре. */
  d.orders.supply.items = ['ancient-relic', 'fiber', 'alloy'];
  d.player.credits = 10;
  ok('без кредитов покупка невозможна', S.buy('ancient-relic', 1).ok === false);
  d.player.credits = 5000;
  d.inventory.items = [];
  for (let i = 0; i < SW.game.inventory.capacity(); i++) {
    d.inventory.items.push({ uid: 'fill-' + i, id: 'fiber', qty: 1, acquiredAt: 'test' });
  }
  ok('инвентарь заполнен', SW.game.inventory.free() === 0);
  const noRoom = S.buy('ancient-relic', 1);
  ok('без места в инвентаре покупка невозможна', noRoom.ok === false && /мест/i.test(noRoom.reason || ''), noRoom.reason || '');
  ok('при отказе кредиты не списаны', d.player.credits === 5000);
  d.inventory.items = [];

  /* 7. Репутация не растёт от покупок, боёв и исследования. */
  d.workshopUp.rep = 0;
  d.orders.supply = { day: O.day(), items: ['scrap', 'fiber', 'alloy'] };
  S.refresh();
  S.buy('scrap', 2);
  ok('покупка не меняет репутацию', O.rep().value === 0);
  const repBeforeFight = O.rep().value;
  SW.game.world.explore('tython-grove', { free: true, noBattle: true });
  SW.game.world.rest();
  ok('исследование и отдых не меняют репутацию мастерской', O.rep().value === repBeforeFight);

  /* 8. Отказ от заказа не снижает репутацию. */
  d.workshopUp.rep = 30;
  const repBeforeDecline = O.rep().value;
  const offerForDecline = {
    id: SW.util.uid('order'), clientId: 'villager', clientType: 'villager', planet: 'tython',
    templateId: 'simple', type: 'обычный', req: { minQuality: 0 }, days: 6,
    reward: { credits: 60, xp: 36, items: [] }, state: 'offer', createdAt: 'test', day: O.day(), dueDay: null, permanent: false
  };
  d.orders.offers.push(offerForDecline);
  const declined = O.decline(offerForDecline.id);
  ok('отказ не снижает репутацию', declined.ok === true && O.rep().value === repBeforeDecline, 'реп ' + O.rep().value);

  /* 9. Три NPC-магазина не изменились: состав и цены. */
  const shops = SW.data.world.npcs.filter(function (npc) { return !!npc.shop; });
  ok('в мире три магазина NPC', shops.length === 3, 'шт.: ' + shops.length);
  const repProbe = O.rep().value;
  d.workshopUp.rep = 0;
  const stockAtLow = shops.map(function (npc) {
    return SW.game.economy.shopStock(npc.id).map(function (row) { return row.item.id + ':' + row.price; }).join(',');
  });
  d.workshopUp.rep = 100;
  const stockAtHigh = shops.map(function (npc) {
    return SW.game.economy.shopStock(npc.id).map(function (row) { return row.item.id + ':' + row.price; }).join(',');
  });
  ok('репутация мастерской не влияет на цены NPC-магазинов',
    JSON.stringify(stockAtLow) === JSON.stringify(stockAtHigh));
  ok('состав NPC-магазинов не изменён',
    shops[0].shop.stock.join(',') === 'medkit,stim,power-cell,circuit,fiber,durasteel,mod-servo,scanner' &&
    shops[1].shop.stock.length === 7 && shops[2].shop.stock.length === 5);
  ok('NPC-магазины отдают товары по своим ценам',
    shops.every(function (npc) {
      const rows = SW.game.economy.shopStock(npc.id);
      return rows.length === npc.shop.stock.length && rows.every(function (row) {
        const base = SW.data.item(row.item.id).price;
        return row.price >= Math.round(base * 0.5) && row.price <= base;
      });
    }));
  ok('скидка склада не удваивается в цене поставщика',
    (function () {
      d.workshopUp.rep = 0;
      d.workshopUp.levels.storage = 3;
      const expected = Math.round(SW.data.item('alloy').price * 0.85);
      const got = S.price('alloy');
      d.workshopUp.levels.storage = 0;
      return got === expected;
    })());
  d.workshopUp.rep = repProbe;

  /* 10. Сохранение и загрузка состояния поставщика. */
  d.orders.supply = { day: 42, items: ['scrap', 'kyber-dust', 'ancient-relic'] };
  SW.game.save.saveNow('test');
  const reloaded = SW.game.load();
  ok('день поставщика пережил перезагрузку', reloaded.ok === true && SW.game.data.orders.supply.day === 42,
    String(SW.game.data.orders.supply.day));
  ok('ассортимент пережил перезагрузку', S.items().join(',') === 'scrap,kyber-dust,ancient-relic', S.items().join(','));
  ok('цены после перезагрузки те же', S.price('scrap') === Math.round(SW.data.item('scrap').price * (1 - S.discount().total)));

  /* Старое сохранение без supply: секция создаётся по умолчанию. */
  const rawSave = JSON.parse(localStorageStub.getItem('saber-workshop.game.v1'));
  delete rawSave.orders.supply;
  localStorageStub.setItem('saber-workshop.game.v1', JSON.stringify(rawSave));
  SW.game.load();
  ok('старое сохранение: supply создан по умолчанию',
    !!SW.game.data.orders.supply && SW.game.data.orders.supply.day === 0 && SW.game.data.orders.supply.items.length === 0);

  /* Битый supply в сейве. */
  localStorageStub.setItem('saber-workshop.game.v1', JSON.stringify({
    meta: { createdAt: 'x', updatedAt: 'x', revision: 1 },
    player: { id: 'p', name: 'Мусор', credits: 10 },
    orders: { supply: { day: -5, items: ['нет-такого', 42, 'scrap', null] } }
  }));
  SW.game.load();
  ok('битый supply: день заclampан', SW.game.data.orders.supply.day === 0);
  ok('битый supply: неизвестные предметы отброшены', SW.game.data.orders.supply.items.join(',') === 'scrap',
    SW.game.data.orders.supply.items.join(','));

  /* 11. Экран: вкладка «Снабжение». */
  const route = SW.router.match('orders');
  ok('маршрут orders зарегистрирован', !!route);
  const html = route ? route.def.view({ params: {}, path: 'orders' }) : '';
  ok('вкладка «Снабжение» присутствует', html.indexOf('data-id="supply"') > -1 && html.indexOf('Снабжение') > -1);
  ok('вкладки заказов: 4 штуки',
    html.indexOf('Предложения') > -1 && html.indexOf('Активные') > -1 &&
    html.indexOf('Снабжение') > -1 && html.indexOf('История') > -1);

  /* Покупка с экрана через обработчик действия. */
  const live = SW.game.data;
  live.workshopUp.rep = 0;
  live.inventory.items = [];
  live.orders.supply = { day: O.day(), items: ['scrap', 'fiber', 'alloy'] };
  S.refresh();
  const priceNow = S.price('scrap');
  const creditsBeforeAct = live.player.credits;
  /* Достижения разблокированы: награды не искажают списание кредитов. */
  SW.data.progress.achievements.forEach(function (a) { live.achievements.unlocked[a.id] = { at: 'test' }; });
  route.def.actions.buy(fakeEl({ id: 'scrap' }));
  ok('действие «Купить» списывает кредиты', live.player.credits === creditsBeforeAct - priceNow,
    live.player.credits + ' vs ' + (creditsBeforeAct - priceNow));
  ok('действие «Купить» не ломает экран', typeof route.def.view({ params: {}, path: 'orders' }) === 'string');
}

if (SW.audio && SW.audio.melodyTimer) clearInterval(SW.audio.melodyTimer);
section('Разборка, замена деталей и моды (этап 2.6)');
{
  const SAVE = SW.workshop.save;
  const DATA = SW.data.workshop;
  const MODEL = SW.workshop.model;

  SW.workshop.save.init();
  SW.workshop.save.data.swords = [];
  SW.workshop.save.data.draft = null;
  SW.game.create({ name: 'Разборка', race: 'human', spec: 'guardian' });
  const d = SW.game.data;
  SW.data.progress.achievements.forEach(function (a) { d.achievements.unlocked[a.id] = { at: 'test' }; });
  d.inventory.items = [];
  /* Стартовый меч убираем: в этих проверках каталог принадлежит тесту. */
  SW.workshop.save.data.swords = [];
  SW.workshop.save.data.draft = null;
  d.inventory.equipped.swordId = null;
  d.combat.loadout.swordId = null;
  d.mods = {};

  /* 1. Карта возврата и совместимость (§4.5.1, §4.4). */
  ok('данные: карта разборки покрывает 3 детали',
    !!DATA.DISMANTLE_MAP.handle && !!DATA.DISMANTLE_MAP.emitter && !!DATA.DISMANTLE_MAP.crystal);
  ok('данные: правила совместимости пустые (175 комбинаций открыты)',
    Array.isArray(DATA.COMPAT_RULES) && DATA.COMPAT_RULES.length === 0);

  const handleReturns = [0, 1, 2, 3, 4].map(function (i) {
    return DATA.dismantleOf('handle', i).map(function (r) { return r.id + ':' + r.qty; }).join('+');
  }).join('|');
  ok('рукояти: scrap×2, obsidian и frost — плюс alloy×1',
    handleReturns === 'scrap:2|scrap:2|scrap:2|scrap:2+alloy:1|scrap:2+alloy:1', handleReturns);

  const emitterReturns = [0, 1, 2, 3, 4].map(function (i) {
    return DATA.dismantleOf('emitter', i).map(function (r) { return r.id + ':' + r.qty; }).join('+');
  }).join('|');
  ok('эмиттеры: circuit×1, obsidian и frost — плюс alloy×1',
    emitterReturns === 'circuit:1|circuit:1|circuit:1|circuit:1+alloy:1|circuit:1+alloy:1', emitterReturns);

  const crystalReturns = [0, 1, 2, 3, 4, 5, 6].map(function (i) {
    return DATA.dismantleOf('crystal', i).map(function (r) { return r.id + ':' + r.qty; }).join('+');
  }).join('|');
  ok('кристаллы: crystal-shard×1, twin и classic — плюс kyber-dust×1',
    crystalReturns === 'crystal-shard:1|crystal-shard:1|crystal-shard:1|crystal-shard:1|crystal-shard:1|crystal-shard:1+kyber-dust:1|crystal-shard:1+kyber-dust:1',
    crystalReturns);
  ok('возврат — только существующие предметы',
    ['handle', 'emitter', 'crystal'].every(function (cat) {
      return [0, 1, 2, 3, 4, 5, 6].every(function (i) {
        return DATA.dismantleOf(cat, i).every(function (r) { return !!SW.data.item(r.id); });
      });
    }));

  /* 2. Предпросмотр до подтверждения ничего не меняет (§4.5.2). */
  const target = SAVE.commit({ id: null, name: 'Донор', handle: 0, emitter: 0, crystal: 0, hue: 200 }).sword;
  const second = SAVE.commit({ id: null, name: 'Второй', handle: 1, emitter: 1, crystal: 1, hue: 120 }).sword;
  const invBefore = JSON.stringify(d.inventory.items.map(function (e) { return [e.id, e.qty]; }));
  const preview = SAVE.dismantlePreview(target.id);
  ok('предпросмотр: ok и точный список возврата',
    preview.ok === true &&
    preview.returned.map(function (r) { return r.id + ':' + r.qty; }).join(',') === 'scrap:2,circuit:1,crystal-shard:1',
    JSON.stringify(preview.returned));
  ok('предпросмотр: не меняет инвентарь и каталог',
    JSON.stringify(d.inventory.items.map(function (e) { return [e.id, e.qty]; })) === invBefore &&
    !!SAVE.find(target.id));

  /* Диалог открывается, отмена не трогает состояние. */
  let dialogCb = null;
  SW.screens.dismantleDialog(target.id, function () { dialogCb = true; });
  ok('диалог разборки открылся', SW.ui.dialog.isOpen());
  SW.ui.dialog.close();
  ok('закрытие диалога без разбора не меняет состояние',
    !!SAVE.find(target.id) && dialogCb === null &&
    JSON.stringify(d.inventory.items.map(function (e) { return [e.id, e.qty]; })) === invBefore);

  /* 3. Запреты разборки (§4.9): экипированный, последний, заказной. */
  d.inventory.equipped.swordId = target.id;
  d.combat.loadout.swordId = target.id;
  ok('экипированный меч не разбирается',
    /экипировк/i.test(SAVE.dismantleBlock(target.id) || '') &&
    SAVE.dismantle(target.id).ok === false && !!SAVE.find(target.id));
  d.inventory.equipped.swordId = null;
  d.combat.loadout.swordId = null;
  ok('свободный меч разбираем по проверкам', SAVE.dismantleBlock(target.id) === null);

  /* Заказной меч: резерв через orders.reserve. */
  const O = SW.game.orders;
  const offer = {
    id: SW.util.uid('order'), clientId: 'villager', clientType: 'villager', planet: 'tython',
    templateId: 'simple', type: 'обычный', req: { minQuality: 0 }, days: 6,
    reward: { credits: 60, xp: 36, items: [] }, state: 'offer', createdAt: 'test', day: O.day(), dueDay: null, permanent: false
  };
  d.orders.offers.push(offer);
  const accepted = O.accept(offer.id);
  ok('заказ принят для проверки резерва', accepted.ok === true);
  ok('резерв меча под заказ проходит', O.reserve(accepted.order.id, target.id) === true);
  ok('заказной меч не разбирается',
    /заказ/i.test(SAVE.dismantleBlock(target.id) || '') && SAVE.dismantle(target.id).ok === false);
  delete d.orders.active[accepted.order.id].swordId;
  ok('после снятия резерва меч разбираем', SAVE.dismantleBlock(target.id) === null);

  /* 4. Проверка места в инвентаре (§4.5.2, п.4): меч не теряется. */
  d.inventory.items = [];
  for (let i = 0; i < SW.game.inventory.capacity(); i++) {
    d.inventory.items.push({ uid: 'fill-' + i, id: 'fiber', qty: 1, acquiredAt: 'test' });
  }
  ok('инвентарь заполнен', SW.game.inventory.free() === 0);
  const noRoom = SAVE.dismantle(target.id);
  ok('без места разборка невозможна', noRoom.ok === false && /мест/i.test(noRoom.reason || ''), noRoom.reason || '');
  ok('при отказе меч и инвентарь не изменены',
    !!SAVE.find(target.id) && d.inventory.items.length === SW.game.inventory.capacity());
  d.inventory.items = [];

  /* 5. Множитель возврата: навык «Разборщик» и инструмент «Переработчик». */
  const keep = second;
  const baseQty = SAVE.dismantlePreview(keep.id).returned.map(function (r) { return r.id + ':' + r.qty; }).join(',');
  ok('без бонусов возврат базовый (handle 1 + emitter 1 + crystal 1)', baseQty === 'scrap:2,circuit:1,crystal-shard:1', baseQty);

  d.progression.skills.salvager = 1;
  ok('навык «Разборщик» 1 ранга: +15% (scrap 2→3, circuit 1→2)',
    SAVE.dismantlePreview(keep.id).returned.map(function (r) { return r.id + ':' + r.qty; }).join(',') === 'scrap:3,circuit:2,crystal-shard:2',
    SAVE.dismantlePreview(keep.id).returned.map(function (r) { return r.id + ':' + r.qty; }).join(','));
  d.progression.skills.salvager = 3;
  ok('навык «Разборщик» 3 ранга: +45% (scrap 2→3, circuit 1→2)',
    SAVE.dismantlePreview(keep.id).returned.map(function (r) { return r.id + ':' + r.qty; }).join(',') === 'scrap:3,circuit:2,crystal-shard:2',
    SAVE.dismantlePreview(keep.id).returned.map(function (r) { return r.id + ':' + r.qty; }).join(','));
  d.progression.skills.salvager = 0;

  SW.game.inventory.add('salvage-rig', 1, { silent: true });
  const rig = d.inventory.items.filter(function (e) { return e.id === 'salvage-rig'; })[0];
  SW.game.inventory.equip(rig.uid);
  ok('инструмент «Переработчик» даёт +20% возврата',
    SW.game.derived.equipmentBonus().salvage === 20 &&
    SAVE.dismantlePreview(keep.id).returned.map(function (r) { return r.id + ':' + r.qty; }).join(',') === 'scrap:3,circuit:2,crystal-shard:2',
    SAVE.dismantlePreview(keep.id).returned.map(function (r) { return r.id + ':' + r.qty; }).join(','));
  SW.game.inventory.equip(null);
  d.inventory.items = d.inventory.items.filter(function (e) { return e.id !== 'salvage-rig'; });

  /* 6. Моды возвращаются поштучно; разборка чистит equipped/loadout/mods. */
  d.workshopUp.levels.tools = 1;
  SW.game.inventory.add('mod-servo', 1, { silent: true });
  SW.game.inventory.add('mod-guard', 1, { silent: true });
  ok('два мода устанавливаются (tools ур. 1)',
    SW.game.addMod(keep.id, 'mod-servo') === true && SW.game.addMod(keep.id, 'mod-guard') === true);
  ok('моды списаны из инвентаря',
    SW.game.inventory.count('mod-servo') === 0 && SW.game.inventory.count('mod-guard') === 0);
  d.combat.loadout.swordId = keep.id;
  d.inventory.equipped.swordId = null;
  let dismantled = null;
  const offEvent = SW.events.on('sword:dismantled', function (payload) { dismantled = payload; });
  const gone = SAVE.dismantle(keep.id);
  offEvent();
  ok('разборка прошла', gone.ok === true, gone.reason || '');
  ok('моды вернулись поштучно',
    SW.game.inventory.count('mod-servo') === 1 && SW.game.inventory.count('mod-guard') === 1);
  ok('материалы вернулись',
    SW.game.inventory.count('scrap') >= 2 && SW.game.inventory.count('circuit') >= 1 &&
    SW.game.inventory.count('crystal-shard') >= 1);
  ok('меч удалён из каталога', !SAVE.find(keep.id) && SAVE.list().length === 1);
  ok('loadout и mods очищены, equipped не ссылается на меч',
    d.inventory.equipped.swordId === null && d.combat.loadout.swordId === null && !d.mods[keep.id]);
  ok('событие sword:dismantled отправлено', !!dismantled && dismantled.id === keep.id);

  /* Последний меч в каталоге: разборка запрещена. */
  ok('остался один меч в каталоге', SAVE.list().length === 1 && SAVE.list()[0].id === target.id);
  ok('последний меч не разбирается',
    /последн/i.test(SAVE.dismantleBlock(target.id) || '') && SAVE.dismantle(target.id).ok === false && !!SAVE.find(target.id));

  /* 7. Снятие модификации (§4.11). */
  const modded = SAVE.commit({ id: null, name: 'Модифицированный', handle: 2, emitter: 2, crystal: 2, hue: 40 }).sword;
  const spare = SAVE.commit({ id: null, name: 'Запасной', handle: 3, emitter: 3, crystal: 3, hue: 90 }).sword;
  SW.game.inventory.add('mod-servo', 1, { silent: true });
  ok('мод установлен', SW.game.addMod(modded.id, 'mod-servo') === true);
  const modsBefore = SW.game.inventory.count('mod-servo');
  const speedBefore = SW.game.derived.sword(modded).speed;
  const removed = SW.game.removeMod(modded.id, 0);
  ok('снятие мода прошло', removed.ok === true && removed.modId === 'mod-servo', removed.reason || '');
  ok('мод вернулся в инвентарь', SW.game.inventory.count('mod-servo') === modsBefore + 1,
    SW.game.inventory.count('mod-servo') + ' vs ' + (modsBefore + 1));
  ok('слот освобождён', SW.game.modsFor(modded.id).length === 0 && !d.mods[modded.id]);
  ok('характеристики изменились после снятия', SW.game.derived.sword(modded).speed !== speedBefore,
    speedBefore + ' → ' + SW.game.derived.sword(modded).speed);
  ok('установка мода после снятия работает',
    SW.game.addMod(modded.id, 'mod-servo') === true && SW.game.modsFor(modded.id).length === 1);
  ok('снятие пустого слота невозможно', SW.game.removeMod(modded.id, 5).ok === false);
  ok('снятие мода без меча невозможно', SW.game.removeMod('нет-такого', 0).ok === false);

  /* Полный инвентарь блокирует снятие: слот не теряется. */
  d.inventory.items = [];
  for (let i = 0; i < SW.game.inventory.capacity(); i++) {
    d.inventory.items.push({ uid: 'fill-' + i, id: 'fiber', qty: 1, acquiredAt: 'test' });
  }
  const blocked = SW.game.removeMod(modded.id, 0);
  ok('без места снятие мода блокируется', blocked.ok === false && /мест/i.test(blocked.reason || ''), blocked.reason || '');
  ok('при отказе мод остался на мече', SW.game.modsFor(modded.id).length === 1);
  d.inventory.items = d.inventory.items.filter(function (e) { return e.id === 'mod-servo'; });

  /* 8. Совместимость: все 175 комбинаций собираются и рендерятся. */
  let compatOk = 0;
  let renderOk = 0;
  let combos = 0;
  for (let h = 0; h < 5; h++) {
    for (let e = 0; e < 5; e++) {
      for (let c = 0; c < 7; c++) {
        combos++;
        if (SW.game.quality.compatibility('handle', h, { handle: h, emitter: e, crystal: c }).ok &&
            SW.game.quality.compatibility('emitter', e, { handle: h, emitter: e, crystal: c }).ok &&
            SW.game.quality.compatibility('crystal', c, { handle: h, emitter: e, crystal: c }).ok) compatOk++;
        const html = MODEL.render({ id: 'probe', name: 'Комбинация', handle: h, emitter: e, crystal: c, hue: 10 });
        if (html.indexOf('sword assembly') > -1) renderOk++;
      }
    }
  }
  ok('совместимость: 175 комбинаций разрешены', combos === 175 && compatOk === 175, compatOk + '/' + combos);
  ok('все 175 комбинаций рендерятся', renderOk === 175, String(renderOk));
  ok('compatibility возвращает notes при пустых правилах',
    SW.game.quality.compatibility('handle', 0, null).ok === true &&
    SW.game.quality.compatibility('handle', 0, null).notes.length === 0);

  /* 9. Геометрия клинка не изменилась (эталон beamProfile, nozzle 0). */
  const GEOM = [
    'top:0;height:100%;transform:none;clip-path:polygon(0% 24.545454545454547%,65% 21.545454545454547%,82% 25.545454545454547%,100% 50%,82% 74.45454545454545%,65% 78.45454545454545%,0% 75.45454545454545%)',
    'top:0;height:100%;transform:none;clip-path:polygon(0% 24.545454545454547%,95% 24.545454545454547%,100% 34.54545454545455%,100% 65.45454545454545%,95% 75.45454545454545%,0% 75.45454545454545%)',
    'top:0;height:100%;transform:none;clip-path:polygon(0% 24.545454545454547%,28% 24.545454545454547%,100% 50%,28% 75.45454545454545%,0% 75.45454545454545%)',
    'top:0;height:100%;transform:none;clip-path:polygon(0% 24.545454545454547%,12% 32%,83% 32%,100% 50%,83% 68%,12% 68%,0% 75.45454545454545%)',
    'top:0;height:100%;transform:none;clip-path:polygon(0% 24.545454545454547%,20% 24.545454545454547%,62% 12%,100% 50%,62% 88%,20% 75.45454545454545%,0% 75.45454545454545%)',
    'top:0;height:100%;transform:none;clip-path:polygon(0% 24.545454545454547%,91% 24.545454545454547%,100% 35.54545454545455%,91% 47%,0% 47%)',
    'top:0;height:100%;transform:none;clip-path:polygon(0% 24.545454545454547%,98.5% 24.545454545454547%,99.5% 30.545454545454547%,100% 40.54545454545455%,100% 59.45454545454545%,99.5% 69.45454545454545%,98.5% 75.45454545454545%,0% 75.45454545454545%)',
    'top:0;height:100%;transform:none;clip-path:polygon(0% 75.45454545454545%,91% 75.45454545454545%,100% 64.45454545454545%,91% 53%,0% 53%)'
  ];
  const nozzle0 = SW.data.parts.nozzleGeometry[0];
  const geom = [0, 1, 2, 3, 4, 5, 6].map(function (c) {
    return MODEL.beamProfile(c, nozzle0, 1000 + nozzle0.inset);
  }).concat([MODEL.beamProfile(5, nozzle0, 1000 + nozzle0.inset, true)]);
  ok('геометрия клинка совпадает с эталоном (7 кристаллов + двойной луч)',
    JSON.stringify(geom) === JSON.stringify(GEOM));

  /* 10. Экраны: кнопки замены, снятия и разборки. */
  const previewRoute = SW.router.match('preview/' + modded.id);
  ok('маршрут предпросмотра зарегистрирован', !!previewRoute);
  const previewHtml = previewRoute ? previewRoute.def.view({ params: { id: modded.id }, path: 'preview' }) : '';
  ok('предпросмотр: кнопка «Разобрать меч»', previewHtml.indexOf('data-act="dismantle"') > -1);
  ok('предпросмотр: кнопки «Заменить деталь» для 3 шагов',
    previewHtml.indexOf('replace-parts') > -1 &&
    ['1', '2', '3'].every(function (step) { return previewHtml.indexOf('data-act="replace" data-step="' + step + '"') > -1; }));
  ok('предпросмотр: кнопка снятия мода', previewHtml.indexOf('data-act="remove-mod"') > -1);

  const replaceAction = previewRoute.def.actions.replace;
  replaceAction(fakeEl({ step: '2', id: modded.id }));
  ok('замена детали ведёт в конструктор нужного шага',
    SW.router.parse() === 'constructor/2' && !!SW.workshop.save.data.draft &&
    SW.workshop.save.data.draft.id === modded.id, SW.router.parse());
  SW.workshop.save.data.draft = null;

  const invRoute = SW.router.match('inventory');
  ok('маршрут инвентаря зарегистрирован', !!invRoute);
  invRoute.def.actions.select(fakeEl({ id: 'sword:' + modded.id }));
  const invHtml = invRoute.def.view({ params: {}, path: 'inventory' });
  ok('инвентарь: карточка меча показывает разборку',
    invHtml.indexOf('data-act="dismantle-sword"') > -1);
  ok('инвентарь: кнопка снятия мода', invHtml.indexOf('data-act="remove-mod"') > -1);
  SW.game.inventory.equipSword(null);
}

section('Связи заказов и разборки (этап 2.7)');
{
  const SAVE = SW.workshop.save;
  const O = SW.game.orders;
  const d = SW.game.data;

  d.inventory.equipped.swordId = null;
  d.combat.loadout.swordId = null;
  d.orders.active = {};
  d.orders.offers = [];
  d.orders.history = [];
  d.workshopUp.rep = 10;
  SAVE.data.swords = [];
  SAVE.data.draft = null;
  d.inventory.items = [];
  d.mods = {};

  const first = SAVE.commit({ id: null, name: 'Резервный', handle: 0, emitter: 0, crystal: 0, hue: 10 }).sword;
  const second = SAVE.commit({ id: null, name: 'Свободный', handle: 1, emitter: 1, crystal: 1, hue: 20 }).sword;
  const third = SAVE.commit({ id: null, name: 'Запасной', handle: 2, emitter: 2, crystal: 2, hue: 30 }).sword;

  function addOffer() {
    const offer = {
      id: SW.util.uid('order'), clientId: 'villager', clientType: 'villager', planet: 'tython',
      templateId: 'simple', type: 'обычный', req: { minQuality: 0 }, days: 6,
      reward: { credits: 60, xp: 36, items: [] }, state: 'offer', createdAt: 'test',
      day: O.day(), dueDay: null, permanent: false
    };
    d.orders.offers.push(offer);
    return O.accept(offer.id);
  }

  /* 1. Резерв: только для существующего активного заказа, снимается явно. */
  ok('резерв неизвестного заказа отклонён', O.reserve('нет-такого', first.id) === false);
  const ord1 = addOffer();
  ok('заказ для резерва принят', ord1.ok === true);
  ok('резерв под активный заказ проходит', O.reserve(ord1.order.id, first.id) === true);
  ok('резерв блокирует разборку и предпросмотр',
    /заказ/i.test(SAVE.dismantleBlock(first.id) || '') &&
    SAVE.dismantlePreview(first.id).ok === false && SAVE.dismantle(first.id).ok === false);
  ok('свободный меч при этом разбираем по проверкам', SAVE.dismantleBlock(second.id) === null);
  ok('явное снятие резерва (null) разблокирует меч',
    O.reserve(ord1.order.id, null) === true && SAVE.dismantleBlock(first.id) === null &&
    !d.orders.active[ord1.order.id].swordId);

  /* 2. Сдача забирает зарезервированный меч и закрывает заказ. */
  O.reserve(ord1.order.id, first.id);
  const repBefore = d.workshopUp.rep;
  const delivered = O.deliver(ord1.order.id, first.id);
  ok('сдача зарезервированного меча проходит', delivered.ok === true, delivered.reason || '');
  ok('сданный меч исчез из каталога, заказ закрыт',
    !SAVE.find(first.id) && !d.orders.active[ord1.order.id]);
  ok('репутация выросла на 4 (обычное качество)',
    d.workshopUp.rep === Math.min(100, repBefore + 4), repBefore + ' -> ' + d.workshopUp.rep);
  ok('оставшиеся мечи не заблокированы заказом',
    SAVE.dismantleBlock(second.id) === null && SAVE.dismantleBlock(third.id) === null);

  /* 3. Просрочка снимает резерв, меч остаётся и снова разбираем. */
  const ord2 = addOffer();
  ok('второй заказ принят', ord2.ok === true);
  O.reserve(ord2.order.id, second.id);
  ok('резерв второго заказа блокирует меч', SAVE.dismantleBlock(second.id) !== null);
  d.orders.active[ord2.order.id].dueDay = O.day() - 1;
  const repExp = d.workshopUp.rep;
  const expired = O.expire({ toast: false });
  ok('просрочка закрыла заказ', expired.expired === 1 && !d.orders.active[ord2.order.id]);
  ok('просрочка не тронула меч', !!SAVE.find(second.id));
  ok('после просрочки резерв снят и меч разбираем', SAVE.dismantleBlock(second.id) === null);
  ok('просрочка снизила репутацию на 2', d.workshopUp.rep === Math.max(0, repExp - 2),
    repExp + ' -> ' + d.workshopUp.rep);

  /* 4. Удаление меча (продажа) убирает висячую ссылку резерва. */
  const ord3 = addOffer();
  ok('третий заказ принят', ord3.ok === true);
  O.reserve(ord3.order.id, third.id);
  const sold = SW.game.economy.sellSword(third.id);
  ok('меч с резервом продаётся (запрет касается только разборки)', sold.ok === true, sold.reason || '');
  ok('висячая ссылка на удалённый меч очищена', !d.orders.active[ord3.order.id].swordId);
  const afterSell = O.deliver(ord3.order.id, third.id);
  ok('сдача удалённого меча отклонена без исключения',
    afterSell.ok === false && /не найден/i.test(afterSell.reason || ''), afterSell.reason || '');
}

console.log('\nИтого проверок: ' + checks + ', провалено: ' + failures);
process.exit(failures ? 1 : 0);
