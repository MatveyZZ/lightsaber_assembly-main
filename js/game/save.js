'use strict';
/* Debounced game persistence with flush on page hide and manual save.
   Контроль ревизий защищает от тихой перезаписи прогресса второй вкладкой. */
(function () {
  const SW = window.SW;
  const U = SW.util;

  const save = SW.game.save = {
    timer: null,
    dirty: false,
    lastError: null,
    /* { revision, diskRevision } — когда на диске новее, чем в памяти. */
    conflict: null
  };

  save.schedule = function () {
    if (!SW.game.data) return;
    save.dirty = true;
    clearTimeout(save.timer);
    save.timer = setTimeout(function () { save.flush(); }, SW.config.saveDelay);
  };

  /* Диалог разрешения конфликта: что делать с более новым сохранением
     из другой вкладки. Единственный способ его закрыть — выбор игрока. */
  function askConflict(info) {
    if (!SW.ui || typeof SW.ui.dialog !== 'function') return;
    if (SW.ui.dialog.isOpen && SW.ui.dialog.isOpen()) return;
    SW.ui.dialog({
      title: 'Конфликт сохранений',
      body: '<p>В другой вкладке записан более новый прогресс (ревизия ' + info.diskRevision +
        '). Текущее состояние отстало (ревизия ' + info.revision + ').</p>' +
        '<p>Автоматически перезаписывать более новое сохранение нельзя. Выберите действие.</p>',
      actions: [
        {
          label: 'Загрузить новое',
          onClick: function () {
            const result = SW.storage.readGame();
            if (result.ok && result.value) {
              SW.game.set(SW.game.normalizeState(result.value));
              save.dirty = false;
              save.conflict = null;
              SW.ui.toast('Загружено более новое сохранение.', 'success', 3200);
              if (SW.router) SW.router.refresh();
            } else {
              SW.ui.toast('Не удалось прочитать сохранение из другой вкладки.', 'danger', 4000);
            }
          }
        },
        {
          label: 'Перезаписать своим',
          cls: 'danger',
          onClick: function () {
            const ok = SW.storage.writeGame(SW.game.data, { force: true });
            if (ok.ok) {
              save.conflict = null;
              save.dirty = false;
              SW.ui.toast('Сохранение перезаписано текущим состоянием.', 'success', 3200);
            } else {
              SW.ui.toast('Не удалось перезаписать сохранение.', 'danger', 4000);
            }
          }
        },
        { label: 'Отмена' }
      ]
    });
  }

  save.flush = function () {
    if (!save.dirty || !SW.game.data) return true;
    clearTimeout(save.timer);
    const result = SW.storage.writeGame(SW.game.data);
    if (!result.ok) {
      save.lastError = result;
      if (result.reason === 'conflict') {
        save.conflict = { revision: result.revision, diskRevision: result.diskRevision };
        SW.ui.toast('Другая вкладка записала более новый прогресс. Сохранение остановлено.', 'danger', 5200);
        askConflict(save.conflict);
        return false;
      }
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
      const currentRevision = SW.game.data ? SW.storage.revisionOf(SW.game.data) : 0;
      const nextRevision = SW.storage.revisionOf(parsed);
      if (nextRevision <= currentRevision) return;
      if (save.dirty) {
        /* Есть несохранённые изменения: молча подменять состояние нельзя. */
        SW.ui.toast('Другая вкладка сохранила более новый прогресс. У вас есть несохранённые изменения.', 'danger', 5200);
        askConflict({ revision: currentRevision, diskRevision: nextRevision });
        return;
      }
      SW.game.set(SW.game.normalizeState(parsed));
      SW.ui.toast('Состояние обновлено из другой вкладки.', 'success', 3000);
      if (SW.router) SW.router.refresh();
    });
  };
})();
