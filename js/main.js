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

    /* Global error guard so a broken screen does not freeze the shell. */
    window.addEventListener('error', function (event) {
      console.error('[SW] runtime error', event.error || event.message);
    });

    SW.router.start();

    /* First-run hint. */
    if (!SW.game.data && !SW.workshop.save.list().length) {
      SW.ui.toast('Добро пожаловать в мастерскую. Создайте персонажа или соберите первый клинок.', 'reward', 4200);
    } else if (!SW.game.data) {
      SW.ui.toast('Каталог мечей загружен. Создайте персонажа, чтобы продолжить.', 'success', 3600);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
