'use strict';
/* Application bootstrap: wiring, settings and startup sequence. */
(function () {
  const SW = window.SW;

  /* ---------- Interface preferences ---------- */

  const PREF_KEY = 'saber-workshop.prefs';

  SW.settings = {
    data: { reducedMotion: false, bigUi: false },

    load: function () {
      const result = SW.storage.read(PREF_KEY);
      if (result.ok && result.value) this.data = Object.assign(this.data, result.value);
      this.apply();
    },

    persist: function () {
      SW.storage.writeRaw(PREF_KEY, JSON.stringify(this.data));
    },

    apply: function () {
      document.body.classList.toggle('reduce-motion', !!this.data.reducedMotion);
      document.body.classList.toggle('big-ui', !!this.data.bigUi);
    }
  };

  /* ---------- Startup ---------- */

  function boot() {
    SW.ui.init();

    /* Workshop data (v2) is loaded first so legacy swords are available immediately. */
    SW.workshop.save.init();

    /* Restore audio volumes stored by the legacy version. */
    const audio = SW.workshop.save.data && SW.workshop.save.data.audio;
    if (audio) SW.audio.load(audio);

    SW.settings.load();
    const gameResult = SW.game.load();
    if (gameResult && gameResult.corrupt) {
      SW.ui.toast('Игровое сохранение было повреждено. Создана резервная копия, прогресс сброшен.', 'danger', 5200);
    }
    SW.game.save.init();

    /* Leaving an unsaved draft asks before navigation. */
    SW.router.guard = SW.workshop.guard;

    /* Keep the audio engine in sync with tab visibility. */
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) SW.audio.suspend();
      else SW.audio.resume();
    });

    /* Этап 9: музыкальная тема по экрану (меню/мастерская/планета/бой).
       Переиспользует существующий аудиодвижок: тема меняется на следующей доле. */
    function applyAudioTheme() {
      const route = (location.hash.slice(1) || 'home').split('/')[0];
      let theme = 'menu';
      if (route === 'battle') theme = 'battle';
      else if (route === 'workshop' || route === 'craft' || route === 'catalog' || route === 'upgrades' || route === 'orders') theme = 'workshop';
      else if (route === 'planet' || route === 'galaxy' || route === 'ship' || route === 'dungeon' || route === 'crew') theme = 'planet';
      SW.audio.theme(theme);
    }
    window.addEventListener('hashchange', applyAudioTheme);
    applyAudioTheme();

    /* Global error guard so a broken screen does not freeze the shell. */
    window.addEventListener('error', function (event) {
      console.error('[SW] runtime error', event.error || event.message);
    });

    SW.router.start();
    initSceneMotion();

    /* First-run hint. */
    if (!SW.game.data && !SW.workshop.save.list().length) {
      SW.ui.toast('Добро пожаловать в мастерскую. Создайте персонажа или соберите первый клинок.', 'reward', 4200);
    } else if (!SW.game.data) {
      SW.ui.toast('Каталог мечей загружен. Создайте персонажа, чтобы продолжить.', 'success', 3600);
    }
  }

  /* ---------- Сцена: параллакс и появление ----------
     Только оформление: CSS-переменные и класс на #app. Игровая логика,
     маршруты и сохранения не затрагиваются. Отключается настройкой
     «Уменьшить анимации» и системной предпочтительностью. */
  function initSceneMotion() {
    const app = document.getElementById('app');
    if (!app) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    let enterTimer = 0;
    let raf = 0;
    let px = 0;
    let py = 0;

    function allowed() {
      const prefs = (SW.settings && SW.settings.data) || {};
      return !prefs.reducedMotion && !reduced.matches;
    }

    function flush() {
      raf = 0;
      app.style.setProperty('--sw2-px', px.toFixed(2));
      app.style.setProperty('--sw2-py', py.toFixed(2));
    }

    if (finePointer.matches) {
      window.addEventListener('pointermove', function (event) {
        if (!allowed()) return;
        px = (event.clientX / window.innerWidth - 0.5) * 12;
        py = (event.clientY / window.innerHeight - 0.5) * 8;
        if (!raf) raf = window.requestAnimationFrame(flush);
      }, { passive: true });
    }

    /* Класс снимаем сразу после анимации: иначе он повторялся бы при каждом
       rerender() внутри экрана (переключение вкладок, выбор предмета). */
    function markEnter() {
      if (!allowed()) return;
      app.classList.remove('sw2-enter');
      void app.offsetWidth;
      app.classList.add('sw2-enter');
      window.clearTimeout(enterTimer);
      enterTimer = window.setTimeout(function () { app.classList.remove('sw2-enter'); }, 320);
    }

    window.addEventListener('hashchange', markEnter);
    markEnter();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
