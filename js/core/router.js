'use strict';
/* Hash router with named routes, guards and per-route actions. */
(function () {
  const SW = window.SW;

  function compile(pattern) {
    const keys = [];
    const parts = pattern.split('/').filter(Boolean).map(function (part) {
      if (part.charAt(0) === ':') {
        keys.push(part.slice(1));
        return '([^/]+)';
      }
      return part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    });
    return { regex: new RegExp('^' + parts.join('/') + '$'), keys: keys, pattern: pattern };
  }

  const router = SW.router = {
    routes: [],
    current: null,
    currentDef: null,
    params: {},
    guard: null,
    started: false,

    add: function (pattern, def) {
      const compiled = compile(pattern);
      def.name = def.name || pattern;
      def.pattern = pattern;
      this.routes.push({ compiled: compiled, def: def });
      return this;
    },

    match: function (path) {
      for (let i = 0; i < this.routes.length; i++) {
        const route = this.routes[i];
        const m = route.compiled.regex.exec(path);
        if (!m) continue;
        const params = {};
        route.compiled.keys.forEach(function (key, index) { params[key] = decodeURIComponent(m[index + 1]); });
        return { def: route.def, params: params, path: path };
      }
      return null;
    },

    navigate: function (path, options) {
      options = options || {};
      if (!options.force && typeof this.guard === 'function') {
        const allowed = this.guard(path);
        if (allowed === false) return false;
      }
      if (location.hash.slice(1) === path) {
        this.render();
        return true;
      }
      location.hash = path;
      return true;
    },

    parse: function () {
      return location.hash.slice(1) || 'home';
    },

    start: function () {
      if (this.started) return;
      this.started = true;
      window.addEventListener('hashchange', this.render.bind(this));
      this.render();
    },

    refresh: function () {
      this.render();
    },

    /* Re-render the active view body without running leave/enter hooks. */
    rerender: function () {
      const def = this.currentDef;
      const app = document.getElementById('app');
      if (!def || !app) return;
      app.innerHTML = typeof def.view === 'function' ? def.view(this.current) : '';
      if (SW.ui && SW.ui.shell) SW.ui.shell.render();
      if (typeof def.afterRender === 'function') def.afterRender(this.current);
    },

    render: function () {
      const path = this.parse();
      const matched = this.match(path) || this.match('home');
      if (!matched) return;
      const def = matched.def;

      if (this.currentDef && typeof this.currentDef.leave === 'function') {
        try { this.currentDef.leave(this.current || {}); } catch (e) { console.error('[SW router leave]', e); }
      }

      const ctx = { path: matched.path, params: matched.params, def: def };
      this.current = ctx;
      this.currentDef = def;
      this.params = matched.params;

      const app = document.getElementById('app');
      if (!app) return;
      app.className = def.className || 'app game-app';
      app.dataset.route = matched.path;
      app.innerHTML = typeof def.view === 'function' ? def.view(ctx) : '';
      document.title = (def.title || 'SABER WORKSHOP') + ' — SABER WORKSHOP';

      if (SW.ui && SW.ui.shell) SW.ui.shell.render();
      if (typeof def.enter === 'function') {
        try { def.enter(ctx); } catch (e) { console.error('[SW router enter]', e); }
      }
      app.scrollTop = 0;
    }
  };
})();
