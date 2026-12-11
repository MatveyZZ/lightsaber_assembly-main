'use strict';
/* Debounced game persistence with flush on page hide and manual save. */
(function () {
  const SW = window.SW;
  const U = SW.util;

  const save = SW.game.save = {
    timer: null,
    dirty: false,
    lastError: null
  };

  save.schedule = function () {
    if (!SW.game.data) return;
    save.dirty = true;
    clearTimeout(save.timer);
    save.timer = setTimeout(function () { save.flush(); }, SW.config.saveDelay);
  };

  save.flush = function () {
    if (!save.dirty || !SW.game.data) return true;
    clearTimeout(save.timer);
    const result = SW.storage.writeGame(SW.game.data);
    if (!result.ok) {
      save.lastError = result;
      console.warn('[SW] Не удалось сохранить игру', result);
      if (result.reason === 'quota') SW.ui.toast('Хранилище переполнено. Экспортируйте сохранение.', 'danger', 4000);
      return false;
    }
    save.dirty = false;
    save.lastError = null;
    return true;
  };

  save.saveNow = function (reason) {
    if (!SW.game.data) return false;
    save.dirty = true;
    const ok = save.flush();
    if (ok) SW.events.emit('game:saved', { reason: reason || 'manual' });
    return ok;
  };

  save.init = function () {
    window.addEventListener('pagehide', function () { save.flush(); });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) save.flush();
    });
    window.addEventListener('storage', function (event) {
      if (event.key !== SW.config.gameKey) return;
      if (!event.newValue) return;
      const parsed = U.parse(event.newValue, null);
      if (!parsed || !parsed.meta) return;
      const currentRevision = SW.game.data ? Number(SW.game.data.meta.revision) || 0 : 0;
      const nextRevision = Number(parsed.meta.revision) || 0;
      if (nextRevision > currentRevision) {
        SW.game.set(parsed);
        SW.ui.toast('Состояние обновлено из другой вкладки.', 'success', 3000);
        if (SW.router) SW.router.refresh();
      }
    });
  };
})();
