'use strict';
/* Этап 3: экран подземелья — продвижение по комнатам, события, бои,
   секреты и финальная награда. Прогресс комнат сохраняется в state.dungeons. */
(function () {
  const SW = window.SW;
  const U = SW.util;
  const UI = SW.ui;
  const S = SW.screens;

  const KIND_ICONS = {
    combat: 'skull', loot: 'bag', trap: 'flame', event: 'eye',
    terminal: 'gear', rest: 'heart', exit: 'right'
  };

  function roomMap(dungeon, state) {
    const rooms = SW.game.explore.generateRooms(dungeon);
    return '<div class="dungeon-map" aria-label="Карта подземелья">' + rooms.map(function (room) {
      const cleared = state && state.cleared.indexOf(String(room.index)) > -1;
      const current = state && state.room === room.index && !state.completed;
      const cls = 'dungeon-room ' + (cleared ? 'cleared' : '') + (current ? ' current' : '') + (room.index > (state ? state.room : 0) ? ' locked' : '');
      return '<span class="' + cls + '" title="' + U.esc(SW.data.explore.roomKinds[room.kind].label) + '">' +
        UI.icon(KIND_ICONS[room.kind] || 'dot') + '</span>';
    }).join('') + '</div>';
  }

  function dungeonView(dungeonId) {
    const d = SW.game.data;
    if (!d) return S.frame('dungeon-screen', S.lockedPanel('Нет персонажа', 'Создайте персонажа.', 'create'));
    const dungeon = SW.data.explore.dungeon(dungeonId);
    if (!dungeon) return S.frame('dungeon-screen', S.lockedPanel('Подземелье не найдено', 'Такого подземелья нет.', 'galaxy'));

    const type = SW.data.explore.dungeonTypes[dungeon.type] || { name: dungeon.type, desc: '' };
    const state = SW.game.explore.dungeonState(dungeonId);
    const rooms = SW.game.explore.generateRooms(dungeon);
    const room = state ? rooms[Math.min(state.room, rooms.length - 1)] : null;

    let body;
    if (state && state.completed) {
      body = '<div class="dungeon-done">' +
        '<h2>' + UI.icon('trophy') + ' Подземелье пройдено</h2>' +
        '<p>Все комнаты зачищены, финальная награда получена. Можно вернуться ещё раз — но награда выдаётся один раз.</p>' +
        '<div class="result-actions"><button class="metal primary" data-nav="planet/' + dungeon.planet + '">На планету</button></div>' +
        '</div>';
    } else if (!state) {
      const check = SW.game.explore.dungeonAvailable(dungeonId);
      body = '<div class="dungeon-intro">' +
        '<p class="dungeon-desc">' + U.esc(type.desc) + '</p>' +
        '<div class="tag-row"><span class="tag danger">Опасность ' + dungeon.danger + '</span>' +
        '<span class="tag">Уровень ' + dungeon.level + '</span>' +
        '<span class="tag">Комнат: ' + dungeon.rooms + '</span>' +
        '<span class="tag">' + U.esc(type.name) + '</span></div>' +
        '<p class="muted">Вход стоит 10 энергии. Комнаты зачищаются по мере продвижения; бой в комнате — обязательный шаг.</p>' +
        '<div class="result-actions">' +
        '<button class="metal primary" data-act="enter" data-id="' + dungeon.id + '" ' + (check.ok ? '' : 'disabled title="' + U.esc(check.reason || '') + '"') + '>Войти (10 эн.)</button>' +
        '<button class="metal" data-nav="planet/' + dungeon.planet + '">Назад</button></div>' +
        (check.ok ? '' : '<p class="warning-line">' + U.esc(check.reason || '') + '</p>') +
        '</div>';
    } else if (room) {
      const kind = SW.data.explore.roomKinds[room.kind] || { label: 'Комната', desc: '' };
      const isExit = room.index >= rooms.length - 1;
      let actionHtml;
      if (room.kind === 'combat') {
        const enemy = SW.data.world.enemy(room.enemy);
        actionHtml = '<button class="metal danger" data-act="fight" data-id="' + dungeon.id + '" data-enemy="' + room.enemy + '">' +
          UI.icon('skull') + 'В бой: ' + U.esc(enemy ? enemy.name : room.enemy) + '</button>';
      } else if (isExit) {
        actionHtml = '<button class="metal primary" data-act="advance" data-id="' + dungeon.id + '">' + UI.icon('right') + 'Выйти из подземелья</button>';
      } else {
        actionHtml = '<button class="metal primary" data-act="advance" data-id="' + dungeon.id + '">' + UI.icon(KIND_ICONS[room.kind] || 'dot') + U.esc(kind.label) + '</button>';
      }
      body = '<div class="dungeon-room-view">' +
        '<div class="room-head"><span class="eyebrow">Комната ' + (room.index + 1) + ' из ' + rooms.length + '</span>' +
        '<h2>' + UI.icon(KIND_ICONS[room.kind] || 'dot') + ' ' + U.esc(kind.label) + '</h2>' +
        '<p>' + U.esc(kind.desc) + '</p></div>' +
        roomMap(dungeon, state) +
        '<div class="result-actions">' + actionHtml +
        '<button class="metal" data-nav="planet/' + dungeon.planet + '">Отступить</button></div>' +
        '</div>';
    } else {
      body = S.empty('Комната не найдена', 'Попробуйте войти заново.');
    }

    return '<div class="screen dungeon-screen"><div class="screen-body">' +
      '<header class="screen-head"><span class="eyebrow">' + U.esc(type.name) + ' · опасность ' + dungeon.danger + '</span>' +
      '<h1>' + UI.icon('skull') + ' ' + U.esc(dungeon.name) + '</h1>' +
      (state ? '<div class="tag-row"><span class="tag">Зачищено: ' + state.cleared.length + '/' + rooms.length + '</span><span class="tag">Входов: ' + state.entered + '</span></div>' : '') +
      '</header>' + body + '</div></div>';
  }

  const def = {
    name: 'dungeon', title: 'Подземелье', className: 'app game-app fixed-scene', shell: true,
    view: function (ctx) { return dungeonView(ctx.params.dungeonId); },
    enter: function () { S.watchGame(); },
    leave: function () { S.unwatchGame(); },
    actions: {
      enter: function (el) {
        const result = SW.game.explore.enterDungeon(el.dataset.id);
        if (!result.ok) { SW.ui.toast(result.reason, 'danger', 3200); return; }
        SW.router.rerender();
      },
      fight: function (el) {
        SW.game.explore.setPendingDungeon(el.dataset.id, el.dataset.enemy);
        SW.router.navigate('battle/' + el.dataset.enemy);
      },
      advance: function (el) {
        const result = SW.game.explore.resolveRoom(el.dataset.id);
        if (!result.ok) { SW.ui.toast(result.reason, 'danger', 3200); return; }
        if (result.combat) {
          /* Комната боя: экран ведёт в бой. */
          SW.game.explore.setPendingDungeon(el.dataset.id, result.enemy);
          SW.router.navigate('battle/' + result.enemy);
          return;
        }
        const lines = (result.outcomes || []).map(function (o) {
          return '<li class="outcome ' + o.type + '">' + U.esc(o.text) + '</li>';
        }).join('');
        if (lines) {
          SW.ui.dialog({
            title: result.room ? (SW.data.explore.roomKinds[result.room.kind] || {}).label || 'Комната' : 'Комната',
            body: '<ul class="outcome-list">' + lines + '</ul>' +
              (result.finished ? '<p class="warning-line">' + UI.icon('trophy') + 'Финальная награда получена!</p>' : ''),
            actions: [{ label: 'Дальше', cls: 'primary' }]
          });
        }
        SW.router.rerender();
      }
    }
  };

  SW.router.add('dungeon/:dungeonId', def);
})();