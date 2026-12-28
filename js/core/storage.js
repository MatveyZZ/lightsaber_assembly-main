'use strict';
/* Storage adapter: versioned keys, backups, corruption reports and export/import. */
(function () {
  const SW = window.SW;
  const C = SW.config;
  const U = SW.util;

  /* Максимум качества изготовления: дублируется здесь, чтобы адаптер хранилища
     не зависел от порядка загрузки игровых модулей (STAGE-2-PLAN §6.2.2). */
  const QUALITY_MAX_TIER = 4;
  const QUALITY_MAX_ROLL = 9;

  function ls() {
    try { return window.localStorage; } catch (e) { return null; }
  }

  function readRaw(key) {
    const store = ls();
    if (!store) return null;
    try { return store.getItem(key); } catch (e) { return null; }
  }

  function writeRaw(key, value) {
    const store = ls();
    if (!store) return { ok: false, reason: 'unavailable' };
    try {
      store.setItem(key, value);
      return { ok: true };
    } catch (e) {
      return { ok: false, reason: e && e.name === 'QuotaExceededError' ? 'quota' : 'error', error: String(e) };
    }
  }

  function byteSize(text) {
    try { return new Blob([text]).size; } catch (e) { return (text || '').length * 2; }
  }

  const storage = SW.storage = {
    readRaw: readRaw,

    writeRaw: writeRaw,

    available: function () { return U.storageAvailable(); },

    read: function (key) {
      const raw = readRaw(key);
      if (raw == null) return { ok: false, missing: true, key: key };
      const value = U.parse(raw, undefined);
      if (value === undefined) return { ok: false, corrupt: true, key: key, raw: raw };
      return { ok: true, value: value, raw: raw, key: key };
    },

    write: function (key, value) {
      let text;
      try { text = JSON.stringify(value); } catch (e) { return { ok: false, reason: 'serialize', error: String(e) }; }
      return writeRaw(key, text);
    },

    remove: function (key) {
      const store = ls();
      if (!store) return false;
      try { store.removeItem(key); return true; } catch (e) { return false; }
    },

    keys: function () {
      const store = ls();
      if (!store) return [];
      const out = [];
      try {
        for (let i = 0; i < store.length; i++) out.push(store.key(i));
      } catch (e) { /* ignore */ }
      return out;
    },

    backup: function (key, tag) {
      const raw = readRaw(key);
      if (raw == null) return null;
      const target = key + (tag ? '.' + tag : C.backupSuffix);
      return writeRaw(target, raw);
    },

    preserveCorrupt: function (key, raw) {
      const target = key + C.corruptSuffix + Date.now();
      const result = writeRaw(target, raw || '');
      return result.ok ? target : null;
    },

    size: function (key) {
      const raw = readRaw(key);
      return raw == null ? 0 : byteSize(raw);
    },

    diagnostics: function () {
      return storage.keys().filter(function (key) {
        return key.indexOf('sword-workshop') === 0 || key.indexOf('saber-workshop') === 0 || key.indexOf('sword-settings') === 0;
      }).map(function (key) {
        const raw = readRaw(key);
        let kind = 'other';
        if (key.indexOf('.corrupt.') > -1) kind = 'corrupt';
        else if (key.indexOf('.backup') > -1 || key.indexOf('.before-') > -1) kind = 'backup';
        else if (key === C.workshopKey) kind = 'workshop';
        else if (key === C.gameKey) kind = 'game';
        return { key: key, kind: kind, bytes: raw == null ? 0 : byteSize(raw), exists: raw != null };
      });
    },

    /* ---------- Workshop save (sword-workshop.v2) ---------- */

    /* Поля качества меча (STAGE-2-PLAN §6.4). Аддитивны: у старых мечей
       quality = 0 («Обычное», множитель ×1.00) и qualityRoll = 0. */
    qualityFields: function (source) {
      const src = source && typeof source === 'object' ? source : {};
      return {
        quality: U.int(src.quality, 0, QUALITY_MAX_TIER),
        qualityRoll: U.int(src.qualityRoll, 0, QUALITY_MAX_ROLL),
        origin: typeof src.origin === 'string' && src.origin ? src.origin.slice(0, 16) : 'built'
      };
    },

    normalizeSword: function (sword) {
      if (!sword || typeof sword !== 'object') return null;
      return Object.assign({
        id: typeof sword.id === 'string' && sword.id ? sword.id : U.uid('sword'),
        name: typeof sword.name === 'string' ? sword.name.slice(0, 40) : 'Без имени',
        handle: U.int(sword.handle, 0, 4),
        emitter: U.int(sword.emitter, 0, 4),
        crystal: U.int(sword.crystal, 0, 6),
        hue: U.int(sword.hue, 0, 360)
      }, storage.qualityFields(sword));
    },

    normalizeDraft: function (draft) {
      if (!draft || typeof draft !== 'object') return null;
      const base = storage.normalizeSword(draft);
      if (!base) return null;
      base.id = typeof draft.id === 'string' && draft.id ? draft.id : null;
      base.dirty = !!draft.dirty;
      return base;
    },

    /* Приведение данных мастерской к актуальному формату. Чистая функция:
       используется и при загрузке ключа, и при импорте файла. */
    normalizeWorkshop: function (parsed) {
      const defaults = {
        swords: [],
        draft: null,
        audio: { music: 70, sound: 70, lastMusic: 70, lastSound: 70 },
        partsVersion: 3
      };
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || !Array.isArray(parsed.swords)) {
        return { ok: false, reason: 'В файле повреждены данные мастерской.' };
      }

      const data = Object.assign({}, defaults, parsed);
      data.audio = Object.assign({}, defaults.audio, parsed.audio || {});

      /* Сохранения до расширения каталога: индексы деталей мапятся на новые. */
      const wasLegacy = parsed.partsVersion !== 3;
      const remap = [0, 1, 0, 2, 4, 3, 0];
      const migrate = function (sword) {
        if (!sword || typeof sword !== 'object') return sword;
        const copy = Object.assign({}, sword);
        if (typeof copy.handle === 'number') copy.handle = remap[copy.handle] != null ? remap[copy.handle] : 0;
        if (typeof copy.emitter === 'number') copy.emitter = remap[copy.emitter] != null ? remap[copy.emitter] : 0;
        return copy;
      };

      const source = wasLegacy
        ? Object.assign({}, parsed, {
          swords: parsed.swords.map(migrate),
          draft: migrate(parsed.draft)
        })
        : parsed;

      data.swords = source.swords.map(storage.normalizeSword).filter(Boolean);
      data.draft = storage.normalizeDraft(source.draft);
      data.partsVersion = 3;
      return { ok: true, data: data, wasLegacy: wasLegacy };
    },

    loadWorkshop: function () {
      const defaults = {
        swords: [],
        draft: null,
        audio: { music: 70, sound: 70, lastMusic: 70, lastSound: 70 },
        partsVersion: 3
      };
      const result = storage.read(C.workshopKey);
      if (!result.ok) {
        if (result.corrupt) {
          const backupKey = storage.preserveCorrupt(C.workshopKey, result.raw);
          if (backupKey) console.warn('[SW] Повреждённое сохранение мастерской скопировано в', backupKey);
        }
        return defaults;
      }
      const normalized = storage.normalizeWorkshop(result.value);
      if (!normalized.ok) return defaults;

      if (normalized.wasLegacy) {
        const oldRaw = storage.readRaw(C.workshopKey);
        if (oldRaw != null && storage.readRaw(C.legacyBackupKey) == null) {
          storage.writeRaw(C.legacyBackupKey, oldRaw);
        }
        storage.saveWorkshop(normalized.data);
      }
      return normalized.data;
    },

    saveWorkshop: function (data) {
      const payload = {
        swords: (data.swords || []).map(storage.normalizeSword).filter(Boolean),
        draft: data.draft ? storage.normalizeDraft(data.draft) : null,
        audio: Object.assign({ music: 70, sound: 70, lastMusic: 70, lastSound: 70 }, data.audio || {}),
        partsVersion: 3
      };
      return storage.write(C.workshopKey, payload);
    },

    /* ---------- Game save (saber-workshop.game.v1) ---------- */

    readGame: function () {
      const result = storage.read(C.gameKey);
      if (!result.ok) {
        if (result.corrupt) {
          const backupKey = storage.preserveCorrupt(C.gameKey, result.raw);
          return { ok: false, corrupt: true, backupKey: backupKey };
        }
        return result;
      }
      return result;
    },

    /* Revision живёт в самом состоянии: копия «на стороне» приводила к тому,
       что последовательные сохранения писали один и тот же номер, и вторая
       вкладка не могла отличить своё состояние от чужого. */
    revisionOf: function (state) {
      return state && state.meta ? Math.max(0, Number(state.meta.revision) || 0) : 0;
    },

    diskRevision: function () {
      const result = storage.read(C.gameKey);
      return result.ok && result.value ? storage.revisionOf(result.value) : 0;
    },

    writeGame: function (state, opts) {
      if (!state || typeof state !== 'object' || !state.meta || typeof state.meta !== 'object') {
        return { ok: false, reason: 'invalid' };
      }
      const options = opts || {};
      const current = storage.revisionOf(state);
      const onDisk = storage.diskRevision();

      /* Защита от тихой перезаписи: если другая вкладка уже записала более
         новый прогресс, не затираем его без явного разрешения. */
      if (onDisk > current && !options.force) {
        return { ok: false, reason: 'conflict', revision: current, diskRevision: onDisk };
      }

      state.meta.revision = Math.max(current, onDisk) + 1;
      state.meta.updatedAt = U.now();
      const result = storage.write(C.gameKey, state);
      if (!result.ok) {
        /* Откат: иначе в памяти осталась ревизия, которой нет на диске. */
        state.meta.revision = current;
      }
      return result;
    },

    /* ---------- Export / import ---------- */

    exportAll: function () {
      const workshop = storage.read(C.workshopKey);
      const game = storage.read(C.gameKey);
      return {
        app: 'saber-workshop',
        version: SW.version,
        exportedAt: U.now(),
        workshop: workshop.ok ? workshop.value : null,
        game: game.ok ? game.value : null
      };
    },

    /* Проверка совместимости версии экспорта. Старые файлы читаются,
       файлы более новой мажорной версии — нет. */
    compatibleVersion: function (payload) {
      if (payload.version == null) return { ok: true };
      const mine = String(SW.version || '0').split('.');
      const theirs = String(payload.version).split('.');
      if (Number(theirs[0]) > Number(mine[0])) {
        return { ok: false, reason: 'Файл создан более новой версией игры. Обновите SABER WORKSHOP.' };
      }
      return { ok: true };
    },

    /* Полная проверка игровой части импорта. Возвращает нормализованное
       состояние либо причину отклонения. */
    validateGame: function (raw) {
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
        return { ok: false, reason: 'В файле повреждены игровые данные.' };
      }
      if (!raw.player || typeof raw.player !== 'object' || Array.isArray(raw.player)) {
        return { ok: false, reason: 'В файле повреждены игровые данные.' };
      }
      if (!raw.meta || typeof raw.meta !== 'object' || Array.isArray(raw.meta)) {
        return { ok: false, reason: 'В файле повреждены игровые данные.' };
      }
      if (typeof raw.player.name !== 'string' || !raw.player.name.trim()) {
        return { ok: false, reason: 'В файле отсутствует имя персонажа.' };
      }
      const progress = raw.progression;
      if (progress && typeof progress === 'object' && progress.level != null) {
        const level = Number(progress.level);
        if (!isFinite(level) || level < 1 || level > 999) {
          return { ok: false, reason: 'В файле некорректный уровень персонажа.' };
        }
      }
      /* Нормализация тем же кодом, что и при загрузке: на диск попадает
         чистое состояние, а не исходный мусор из файла. */
      if (SW.game && typeof SW.game.normalizeState === 'function') {
        try {
          return { ok: true, data: SW.game.normalizeState(raw) };
        } catch (e) {
          console.warn('[SW] Не удалось нормализовать импортируемое состояние', e);
        }
      }
      return { ok: true, data: raw };
    },

    /* Импорт атомарен с точки зрения пользователя: либо заменяются обе
       части, либо возвращается прежнее состояние целиком. */
    importAll: function (text) {
      const payload = U.parse(text, null);
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        return { ok: false, reason: 'Файл не является корректным JSON-сохранением.' };
      }
      if (payload.app !== 'saber-workshop') {
        return { ok: false, reason: 'Это не файл сохранения SABER WORKSHOP.' };
      }
      const version = storage.compatibleVersion(payload);
      if (!version.ok) return version;
      if (!payload.workshop && !payload.game) {
        return { ok: false, reason: 'В файле нет данных мастерской или игрового прогресса.' };
      }

      /* 1. Полная валидация обеих частей до любой записи. */
      let workshop = null;
      if (payload.workshop != null) {
        const w = storage.normalizeWorkshop(payload.workshop);
        if (!w.ok) return { ok: false, reason: w.reason };
        workshop = w.data;
      }
      let game = null;
      if (payload.game != null) {
        const g = storage.validateGame(payload.game);
        if (!g.ok) return { ok: false, reason: g.reason };
        game = g.data;
      }

      /* 2. Резервные копии текущего состояния. */
      const prevWorkshop = readRaw(C.workshopKey);
      const prevGame = readRaw(C.gameKey);
      storage.backup(C.workshopKey, 'before-import');
      storage.backup(C.gameKey, 'before-import');

      const restore = function () {
        if (prevWorkshop == null) storage.remove(C.workshopKey);
        else writeRaw(C.workshopKey, prevWorkshop);
        if (prevGame == null) storage.remove(C.gameKey);
        else writeRaw(C.gameKey, prevGame);
      };

      /* 3. Запись обеих частей; при сбое — откат. */
      try {
        if (workshop) {
          const w = storage.saveWorkshop(workshop);
          if (!w.ok) {
            restore();
            return { ok: false, reason: w.reason === 'quota' ? 'Хранилище переполнено.' : 'Не удалось записать мастерскую.' };
          }
        }
        if (game) {
          /* Ревизия импорта выше дисковой, чтобы другие вкладки увидели
             изменение и не перезаписали импортированное состояние. */
          game.meta.revision = Math.max(storage.revisionOf(game), storage.diskRevision()) + 1;
          const g = storage.write(C.gameKey, game);
          if (!g.ok) {
            restore();
            return { ok: false, reason: g.reason === 'quota' ? 'Хранилище переполнено.' : 'Не удалось записать игровое состояние.' };
          }
        }
      } catch (e) {
        restore();
        return { ok: false, reason: 'Импорт прерван, предыдущее сохранение восстановлено.' };
      }

      /* 4. Держим состояние в памяти синхронным с диском: иначе первое же
         автосохранение перезаписало бы только что импортированный прогресс. */
      if (workshop && SW.workshop && SW.workshop.save && typeof SW.workshop.save.init === 'function') {
        SW.workshop.save.init();
      }
      if (game && SW.game && typeof SW.game.set === 'function' && SW.game.data) {
        SW.game.set(game);
        if (SW.game.save) SW.game.save.dirty = false;
      }
      return { ok: true };
    }
  };
})();
