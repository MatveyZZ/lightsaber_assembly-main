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
      const parsed = result.value;
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.swords)) return defaults;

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

      if (wasLegacy) {
        const oldRaw = storage.readRaw(C.workshopKey);
        if (oldRaw != null && storage.readRaw(C.legacyBackupKey) == null) {
          storage.writeRaw(C.legacyBackupKey, oldRaw);
        }
      }

      const source = wasLegacy
        ? Object.assign({}, parsed, {
          swords: parsed.swords.map(migrate),
          draft: migrate(parsed.draft)
        })
        : parsed;

      data.swords = source.swords.map(storage.normalizeSword).filter(Boolean);
      data.draft = storage.normalizeDraft(source.draft);
      data.partsVersion = 3;

      if (wasLegacy) storage.saveWorkshop(data);
      return data;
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

    writeGame: function (state) {
      const copy = U.clone(state);
      if (copy && copy.meta) {
        copy.meta.updatedAt = U.now();
        copy.meta.revision = (Number(copy.meta.revision) || 0) + 1;
      }
      return storage.write(C.gameKey, copy);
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

    importAll: function (text) {
      const payload = U.parse(text, null);
      if (!payload || payload.app !== 'saber-workshop') {
        return { ok: false, reason: 'Это не файл сохранения SABER WORKSHOP.' };
      }
      if (payload.workshop && (!Array.isArray(payload.workshop.swords))) {
        return { ok: false, reason: 'В файле повреждены данные мастерской.' };
      }
      if (payload.game && (!payload.game.player || !payload.game.meta)) {
        return { ok: false, reason: 'В файле повреждены игровые данные.' };
      }
      storage.backup(C.workshopKey, 'before-import');
      storage.backup(C.gameKey, 'before-import');
      if (payload.workshop) {
        const w = storage.saveWorkshop(payload.workshop);
        if (!w.ok) return { ok: false, reason: 'Не удалось записать мастерскую.' };
      }
      if (payload.game) {
        const g = storage.writeGame(payload.game);
        if (!g.ok) return { ok: false, reason: 'Не удалось записать игровое состояние.' };
      }
      return { ok: true };
    }
  };
})();
