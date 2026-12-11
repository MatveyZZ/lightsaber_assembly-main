'use strict';
/* Workshop CRUD on top of sword-workshop.v2. Keeps the legacy data shape intact. */
(function () {
  const SW = window.SW;
  const U = SW.util;

  const save = SW.workshop.save = {
    data: null,
    offsets: { 1: 0, 2: 0, 3: 0 }
  };

  save.init = function () {
    save.data = SW.storage.loadWorkshop();
    if (SW.audio) SW.audio.load(save.data.audio);
    return save.data;
  };

  save.persist = function () {
    if (!save.data) return false;
    const result = SW.storage.saveWorkshop(save.data);
    if (!result.ok) {
      SW.ui.toast('Не удалось сохранить мастерскую. Проверьте хранилище браузера.', 'danger', 4000);
      return false;
    }
    SW.events.emit('workshop:persist', { swords: save.data.swords.length });
    return true;
  };

  save.list = function () {
    return save.data ? save.data.swords : [];
  };

  save.find = function (id) {
    if (!save.data || !id) return null;
    return save.data.swords.filter(function (s) { return s.id === id; })[0] || null;
  };

  save.fresh = function () {
    let i = 1;
    const used = save.list().map(function (s) { return s.name; });
    while (used.indexOf('Без имени ' + i) > -1) i++;
    return { id: null, name: 'Без имени ' + i, handle: 0, emitter: 0, crystal: 0, hue: 190, dirty: false };
  };

  save.startNew = function () {
    if (!save.data) save.init();
    if (save.data.swords.length >= SW.config.maxSwords) {
      return { ok: false, reason: 'limit' };
    }
    save.data.draft = save.fresh();
    save.persist();
    return { ok: true, draft: save.data.draft };
  };

  save.setDraft = function (draft) {
    save.data.draft = draft;
    save.persist();
  };

  save.edit = function (id) {
    const sword = save.find(id);
    if (!sword) return null;
    save.data.draft = Object.assign({}, sword, { dirty: false });
    save.persist();
    return save.data.draft;
  };

  save.updateDraft = function (patch) {
    if (!save.data || !save.data.draft) return null;
    Object.assign(save.data.draft, patch, { dirty: true });
    save.persist();
    return save.data.draft;
  };

  save.validateName = function (name, exceptId) {
    const clean = String(name || '').trim();
    if (clean.length < 3 || clean.length > 20) return { ok: false, reason: 'Имя меча должно содержать от 3 до 20 символов.' };
    const lower = clean.toLocaleLowerCase();
    const clash = save.list().some(function (s) {
      return s.id !== exceptId && s.name.toLocaleLowerCase() === lower;
    });
    if (clash) return { ok: false, reason: 'Это имя уже занято. Выберите другое.' };
    return { ok: true, name: clean };
  };

  save.commit = function (draft) {
    if (!save.data || !draft) return { ok: false, reason: 'Черновик не найден.' };
    const validation = save.validateName(draft.name, draft.id);
    if (!validation.ok) return validation;

    const isNew = !save.data.swords.some(function (s) { return s.id === draft.id; });
    if (isNew && save.data.swords.length >= SW.config.maxSwords) {
      return { ok: false, reason: 'Свободных слотов нет.' };
    }

    const payload = {
      id: draft.id || U.uid('sword'),
      name: validation.name,
      handle: U.int(draft.handle, 0, 4),
      emitter: U.int(draft.emitter, 0, 4),
      crystal: U.int(draft.crystal, 0, 6),
      hue: U.int(draft.hue, 0, 360)
    };

    const index = save.data.swords.findIndex(function (s) { return s.id === payload.id; });
    if (index < 0) save.data.swords.push(payload);
    else save.data.swords[index] = payload;

    save.data.draft = Object.assign({}, payload, { dirty: false });
    if (!save.persist()) return { ok: false, reason: 'Не удалось записать сохранение.' };

    SW.events.emit('sword:created', payload);
    SW.game.collections.syncWorkshop();
    SW.game.quests.progress('build', null, 1);
    SW.game.progress.checkAchievements();
    return { ok: true, sword: payload };
  };

  save.rename = function (id, name) {
    const sword = save.find(id);
    if (!sword) return { ok: false, reason: 'Меч не найден.' };
    const validation = save.validateName(name, id);
    if (!validation.ok) return validation;
    sword.name = validation.name;
    if (save.data.draft && save.data.draft.id === id) save.data.draft.name = validation.name;
    if (!save.persist()) return { ok: false, reason: 'Не удалось сохранить имя.' };
    SW.events.emit('sword:renamed', sword);
    return { ok: true, sword: sword };
  };

  save.remove = function (id) {
    if (!save.data) return false;
    const before = save.data.swords.length;
    save.data.swords = save.data.swords.filter(function (s) { return s.id !== id; });
    if (save.data.draft && save.data.draft.id === id) save.data.draft = null;
    if (save.data.swords.length === before) return false;
    save.persist();
    if (SW.game.data) {
      const eq = SW.game.data.inventory.equipped;
      if (eq.swordId === id) eq.swordId = null;
      if (SW.game.data.combat.loadout.swordId === id) SW.game.data.combat.loadout.swordId = null;
      if (SW.game.data.mods) delete SW.game.data.mods[id];
      SW.game.save.schedule();
    }
    SW.events.emit('sword:deleted', { id: id });
    return true;
  };

  save.duplicate = function (id) {
    const sword = save.find(id);
    if (!sword) return { ok: false, reason: 'Меч не найден.' };
    if (save.list().length >= SW.config.maxSwords) return { ok: false, reason: 'Свободных слотов нет.' };
    let n = 2;
    let name = sword.name + ' II';
    while (save.list().some(function (s) { return s.name === name; })) {
      n++;
      name = sword.name + ' ' + n;
    }
    const copy = Object.assign({}, sword, { id: U.uid('sword'), name: name.slice(0, 20) });
    save.data.swords.push(copy);
    save.persist();
    SW.events.emit('sword:created', copy);
    return { ok: true, sword: copy };
  };

  save.createStarter = function () {
    if (!save.data) save.init();
    if (save.data.swords.length) return save.data.swords[0];
    const starter = {
      id: U.uid('sword'),
      name: 'Ученический клинок',
      handle: 0,
      emitter: 0,
      crystal: 0,
      hue: 195
    };
    save.data.swords.push(starter);
    save.persist();
    return starter;
  };

  save.stats = function (sword) {
    return SW.game.derived.sword(sword);
  };
})();
