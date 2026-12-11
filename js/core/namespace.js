'use strict';
/* SABER WORKSHOP — shared namespace, configuration and small utilities. */
(function () {
  const SW = window.SW = window.SW || {};
  SW.version = '2.0.0';

  SW.config = Object.freeze({
    workshopKey: 'sword-workshop.v2',
    gameKey: 'saber-workshop.game.v1',
    legacyBackupKey: 'sword-workshop.v2.before-five-parts',
    backupSuffix: '.backup',
    corruptSuffix: '.corrupt.',
    maxSwords: 20,
    slotsPerPage: 4,
    saveDelay: 350,
    schemaVersion: 1,
    version: '2.0.0'
  });

  const U = SW.util = {};

  U.esc = function (value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };

  U.clamp = function (value, min, max) {
    const n = Number(value);
    if (!isFinite(n)) return min;
    return Math.max(min, Math.min(max, n));
  };

  U.int = function (value, min, max) {
    return Math.round(U.clamp(value, min, max));
  };

  U.rand = function (min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  };

  U.chance = function (probability) {
    return Math.random() < probability;
  };

  U.pick = function (list) {
    if (!list || !list.length) return null;
    return list[Math.floor(Math.random() * list.length)];
  };

  U.weighted = function (entries) {
    let total = 0;
    entries.forEach(function (entry) { total += entry[1]; });
    let roll = Math.random() * total;
    for (let i = 0; i < entries.length; i++) {
      roll -= entries[i][1];
      if (roll <= 0) return entries[i][0];
    }
    return entries.length ? entries[entries.length - 1][0] : null;
  };

  U.uid = function (prefix) {
    const tag = prefix ? prefix + '-' : '';
    try {
      if (window.crypto && typeof window.crypto.randomUUID === 'function') {
        return tag + window.crypto.randomUUID();
      }
    } catch (e) { /* ignore */ }
    return tag + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  };

  U.fmt = function (value) {
    return String(Math.round(Number(value) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  };

  U.clone = function (value) {
    try { return JSON.parse(JSON.stringify(value)); } catch (e) { return value; }
  };

  U.parse = function (text, fallback) {
    try { return JSON.parse(text); } catch (e) { return fallback; }
  };

  U.debounce = function (fn, delay) {
    let timer = null;
    return function () {
      const args = arguments;
      const self = this;
      clearTimeout(timer);
      timer = setTimeout(function () { fn.apply(self, args); }, delay);
    };
  };

  U.now = function () { return new Date().toISOString(); };

  U.pct = function (current, max) {
    if (!max || max <= 0) return 0;
    return Math.max(0, Math.min(100, Math.round(current / max * 100)));
  };

  U.title = function (value) {
    const s = String(value || '');
    return s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
  };

  /* Абсолютный адрес ассета: относительные url() внутри CSS-переменных
     браузер разрешает от таблицы стилей, а не от документа. */
  U.url = function (assetPath) {
    try { return new URL(String(assetPath), document.baseURI).href; } catch (e) { return String(assetPath); }
  };

  U.sum = function (list, key) {
    return (list || []).reduce(function (total, item) {
      return total + (key ? Number(item[key]) || 0 : Number(item) || 0);
    }, 0);
  };

  U.sortBy = function (list, key, dir) {
    const sign = dir === 'desc' ? -1 : 1;
    return list.slice().sort(function (a, b) {
      const av = typeof key === 'function' ? key(a) : a[key];
      const bv = typeof key === 'function' ? key(b) : b[key];
      if (av === bv) return 0;
      return av > bv ? sign : -sign;
    });
  };

  U.storageAvailable = function () {
    try {
      const probe = '__sw_probe__';
      window.localStorage.setItem(probe, '1');
      window.localStorage.removeItem(probe);
      return true;
    } catch (e) {
      return false;
    }
  };

  /* Tiny event bus used by all game systems. */
  const listeners = {};
  SW.events = {
    on: function (name, handler) {
      (listeners[name] = listeners[name] || []).push(handler);
      return function () { SW.events.off(name, handler); };
    },
    off: function (name, handler) {
      if (!listeners[name]) return;
      listeners[name] = listeners[name].filter(function (h) { return h !== handler; });
    },
    once: function (name, handler) {
      const off = SW.events.on(name, function (payload) {
        off();
        handler(payload);
      });
      return off;
    },
    emit: function (name, payload) {
      const list = (listeners[name] || []).slice();
      list.forEach(function (handler) {
        try { handler(payload); } catch (e) { console.error('[SW events]', name, e); }
      });
    }
  };
})();
