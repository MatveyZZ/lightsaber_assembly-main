'use strict';
/* Settings: audio, preferences, save management, export/import and diagnostics. */
(function () {
  const SW = window.SW;
  const U = SW.util;
  const UI = SW.ui;
  const S = SW.screens;

  /* Keeps one sound row in sync without re-rendering the screen (a rerender would
     replace the slider being dragged and cut the gesture short). */
  function syncSoundRow(key, value) {
    const row = document.querySelector('.sound-row[data-key="' + key + '"]');
    if (!row) return;
    const frame = row.querySelector('.range-frame');
    if (frame) frame.style.setProperty('--level', value + '%');
    const range = row.querySelector('input[type="range"]');
    if (range && String(range.value) !== String(value)) range.value = value;
    const number = row.querySelector('input[type="number"]');
    if (number && String(number.value) !== String(value)) number.value = value;
    const mute = row.querySelector('[data-act="mute"]');
    if (mute) {
      mute.setAttribute('aria-pressed', String(value === 0));
      mute.innerHTML = UI.icon(value ? 'energy' : 'close');
    }
  }

  function persistAudio() {
    if (!SW.workshop.save.data) return;
    SW.workshop.save.data.audio = Object.assign(SW.workshop.save.data.audio || {}, SW.audio.settings);
    SW.workshop.save.persist();
  }

  function soundRow(key, label) {
    const value = SW.audio.settings[key];
    return '<div class="sound-row" data-key="' + key + '"><label for="' + key + '-range">' + label + '</label>' +
      '<div class="sound-controls">' +
      '<button class="icon" type="button" data-act="mute" data-key="' + key + '" aria-pressed="' + (value === 0) + '" aria-label="Выключить/включить звук">' + UI.icon(value ? 'energy' : 'close') + '</button>' +
      '<div class="range-frame sound-range" style="--level:' + value + '%"><input id="' + key + '-range" type="range" min="0" max="100" value="' + value + '" data-act="volume" data-key="' + key + '" aria-label="' + label + '"></div>' +
      '<div class="percent"><input type="number" min="0" max="100" value="' + value + '" data-act="volume" data-key="' + key + '" aria-label="' + label + ' в процентах"><span>%</span></div>' +
      '</div></div>';
  }

  SW.router.add('settings', {
    name: 'settings', title: 'Настройки', className: 'app game-app fixed-scene', shell: true,
    view: function () {
      const d = SW.game.data;
      const prefs = (SW.settings && SW.settings.data) || {};
      const diagnostics = SW.storage.diagnostics();
      const conflict = SW.game.save.conflict;
      return '<div class="screen settings-screen"><div class="screen-body">' +
        '<header class="screen-head"><span class="eyebrow">Система</span><h1>Настройки</h1></header>' +
        '<div class="settings-layout">' +
        '<section class="gpanel"><h2 class="gpanel-title">Звук</h2>' + soundRow('music', 'Громкость музыки') + soundRow('sound', 'Громкость звуков') +
        soundRow('ambient', 'Громкость атмосферы') +
        '<p class="muted">Настройки сохраняются в ключе мастерской и совместимы со старой версией. Музыка меняется по экранам: меню, мастерская, планета, бой.</p></section>' +

        '<section class="gpanel"><h2 class="gpanel-title">Интерфейс</h2>' +
        '<label class="switch-row"><span>Уменьшить анимации</span><input type="checkbox" ' + (prefs.reducedMotion ? 'checked' : '') + ' data-act="reduced"></label>' +
        '<label class="switch-row"><span>Крупный интерфейс</span><input type="checkbox" ' + (prefs.bigUi ? 'checked' : '') + ' data-act="bigui"></label>' +
        '<p class="muted">Режим анимаций учитывает системную настройку prefers-reduced-motion.</p>' +
        '<div class="save-actions">' +
        '<button class="metal" data-act="tutorial-reset" ' + (d ? '' : 'disabled') + '>Пройти обучение бою заново</button>' +
        '</div>' +
        '<p class="muted">Обучение запускается при первом бою с не-боссом противником.</p></section>' +

        '<section class="gpanel"><h2 class="gpanel-title">Сохранения</h2>' +
        '<div class="save-info"><span>Игра: <b>' + (d ? 'есть' : 'нет') + '</b></span><span>Мечей: <b>' + SW.workshop.save.list().length + '</b></span>' +
        '<span>Ревизия: <b>' + (d ? d.meta.revision : 0) + '</b></span>' +
        (conflict ? '<span class="save-conflict">Конфликт: на диске ревизия ' + conflict.diskRevision + '</span>' : '') + '</div>' +
        '<div class="save-actions">' +
        '<button class="metal" data-act="save-now">Сохранить сейчас</button>' +
        '<button class="metal" data-act="export">Экспорт</button>' +
        '<button class="metal" data-act="import">Импорт</button>' +
        '<input type="file" id="import-file" accept="application/json" hidden>' +
        '</div>' +
        '<h3>Диагностика хранилища</h3>' +
        '<ul class="diag-list">' + diagnostics.map(function (row) {
          return '<li><span class="diag-kind ' + row.kind + '">' + row.kind + '</span><b>' + U.esc(row.key) + '</b><small>' + U.fmt(row.bytes) + ' Б</small></li>';
        }).join('') + '</ul>' +
        '<div class="danger-zone"><b>Опасная зона</b>' +
        '<button class="metal danger" data-act="reset-game">Сбросить прогресс персонажа</button>' +
        '<p class="muted">Мастерская (sword-workshop.v2) остаётся нетронутой. Резервные копии создаются автоматически.</p></div>' +
        '</section>' +

        /* Система: статистика, справка и выход в главное меню (§2.1). */
        '<section class="gpanel"><h2 class="gpanel-title">Система</h2>' +
        (d ? (function () {
          const m = SW.game.progress.metrics();
          const rows = [
            ['Уровень', m.level],
            ['Игровой день', d.calendar.day],
            ['Победы / поражения', m.wins + ' / ' + (d.combat.record.losses || 0)],
            ['Боссов побеждено', m.bosses],
            ['Мечей собрано', m.swords],
            ['Заказов сдано', m.ordersDone],
            ['Заданий выполнено', m.quests],
            ['Планет посещено', m.planets],
            ['Локаций открыто', m.locations],
            ['Предметов найдено', m.items],
            ['Кредитов', U.fmt(m.credits)]
          ];
          return '<div class="sys-stats">' + rows.map(function (r) {
            return '<div class="sys-stat"><span>' + r[0] + '</span><b>' + r[1] + '</b></div>';
          }).join('') + '</div>';
        })() : '<p class="muted">Статистика появится после создания персонажа.</p>') +
        '<div class="save-actions">' +
        '<button class="metal" data-nav="guide">Справка и советы</button>' +
        '<button class="metal" data-nav="profile">Статистика персонажа</button>' +
        '<button class="metal" data-act="main-menu">В главное меню</button>' +
        '</div>' +
        '<p class="muted">Главное меню — хаб с продолжением игры. Прогресс сохраняется автоматически.</p>' +
        '</section>' +
        '</div></div></div>';
    },
    onChange: function (event) {
      const el = event.target.closest('[data-act]');
      if (!el) return;
      const act = el.dataset.act;
      if (act === 'reduced') {
        SW.settings.data.reducedMotion = el.checked;
        SW.settings.apply();
        SW.settings.persist();
        SW.ui.toast(el.checked ? 'Анимации уменьшены.' : 'Анимации включены.', 'success');
      }
      if (act === 'bigui') {
        SW.settings.data.bigUi = el.checked;
        SW.settings.apply();
        SW.settings.persist();
      }
    },
    onInput: function (event) {
      const el = event.target.closest('[data-act="volume"]');
      if (!el) return;
      const key = el.dataset.key;
      const value = SW.audio.setVolume(key, el.value);
      persistAudio();
      syncSoundRow(key, value);
    },
    actions: {
      mute: function (el) {
        const key = el.dataset.key;
        const value = SW.audio.toggleMute(key);
        persistAudio();
        syncSoundRow(key, value);
      },
      'save-now': function () {
        const flushed = SW.game.save.flush();
        SW.workshop.save.persist();
        if (!flushed) {
          const error = SW.game.save.lastError || {};
          SW.ui.toast(error.reason === 'conflict'
            ? 'Другая вкладка записала более новый прогресс. Сохранение не перезаписано.'
            : 'Не удалось записать сохранение.', 'danger', 4200);
          SW.router.rerender();
          return;
        }
        SW.ui.toast('Сохранение записано.', 'success');
        SW.router.rerender();
      },
      'tutorial-reset': function () {
        if (!SW.combatTutorial) { SW.ui.toast('Обучение недоступно.', 'danger'); return; }
        SW.combatTutorial.reset();
        SW.ui.toast('Обучение будет показано в следующем бою.', 'success');
        SW.router.rerender();
      },
      export: function () {
        const payload = SW.storage.exportAll();
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'saber-workshop-save-' + new Date().toISOString().slice(0, 10) + '.json';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
        SW.ui.toast('Файл сохранения готов.', 'success');
      },
      import: function () {
        const input = document.getElementById('import-file');
        if (input) input.click();
      },
      'reset-game': function () {
        SW.ui.confirm('Сбросить прогресс?', 'Игровое состояние будет удалено. Мастерская мечей останется прежней. Перед сбросом рекомендуется экспорт.', function () {
          SW.game.reset();
          SW.ui.toast('Прогресс сброшен.', 'success');
          SW.router.navigate('home', { force: true });
        }, 'Сбросить', true);
      },
      'main-menu': function () {
        SW.router.navigate('home');
      }
    }
  });

  /* Import file handling is global because the file input lives in the settings view. */
  document.addEventListener('change', function (event) {
    const el = event.target;
    if (el.id !== 'import-file') return;
    const file = el.files && el.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function () {
      const result = SW.storage.importAll(String(reader.result || ''));
      if (!result.ok) { SW.ui.toast(result.reason, 'danger', 4000); return; }
      SW.ui.toast('Сохранение импортировано.', 'success');
      SW.workshop.save.init();
      SW.game.load();
      SW.router.navigate('home', { force: true });
    };
    reader.readAsText(file);
    el.value = '';
  });
})();
