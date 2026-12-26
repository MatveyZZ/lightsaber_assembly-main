'use strict';
/* Этап 3: экран планеты — сцена локации с интерактивными точками интереса,
   погода и время суток, подземелья, исследование, NPC и боссы.
   Планета — не набор карточек: выбранная локация показывается сценой
   с горячими точками (POI), координаты — в js/data/explore.js. */
(function () {
  const SW = window.SW;
  const U = SW.util;
  const UI = SW.ui;
  const S = SW.screens;

  /* Выбранная локация сцены (сбрасывается при входе на планету). */
  let sceneLoc = null;

  const POI_ICONS = {
    loot: 'bag', terminal: 'gear', salvage: 'hammer',
    signal: 'wave', cache: 'bag', relic: 'star'
  };

  function poiAvailableCount(locId, pois) {
    return pois.filter(function (p) {
      const st = SW.game.explore.poiState(locId, p.id);
      const max = p.max == null ? 1 : p.max;
      return !(st && st.count >= max);
    }).length;
  }

  function scenePanel(planet, loc, here) {
    const pois = SW.game.explore.poiList(loc.id);
    const dungeon = SW.data.explore.dungeonForLocation(loc.id);
    const record = SW.game.world.explored(loc.id);
    const npcs = SW.data.world.npcs.filter(function (n) { return n.location === loc.id; });

    const hotspots = pois.map(function (poi) {
      const state = SW.game.explore.poiState(loc.id, poi.id);
      const max = poi.max == null ? 1 : poi.max;
      const exhausted = !!(state && state.count >= max);
      const cls = exhausted ? 'poi-spot used' : 'poi-spot';
      return '<button class="' + cls + '" style="left:' + poi.x + '%;top:' + poi.y + '%" ' +
        'data-act="poi" data-loc="' + loc.id + '" data-id="' + poi.id + '" ' +
        'title="' + U.esc(poi.name + ' — ' + poi.desc) + '" aria-label="' + U.esc(poi.name) + '">' +
        UI.icon(exhausted ? 'check' : (POI_ICONS[poi.kind] || 'dot')) +
        '<span class="poi-spot-label">' + U.esc(poi.name) + '</span></button>';
    }).join('');

    return '<section class="scene-panel" data-loc="' + loc.id + '">' +
      '<div class="scene-art">' +
      '<img class="scene-bg" src="' + U.esc(S.locationBg(loc)) + '" alt="Сцена: ' + U.esc(loc.name) + '">' +
      '<div class="scene-layer scene-layer-far" aria-hidden="true"></div>' +
      '<div class="scene-layer scene-layer-near" aria-hidden="true"></div>' +
      '<div class="scene-hotspots">' + hotspots + '</div>' +
      '<div class="scene-vignette" aria-hidden="true"></div>' +
      '</div>' +
      '<div class="scene-bar">' +
      '<div class="scene-info"><span class="eyebrow">' + U.esc(loc.type) + '</span><h3>' + U.esc(loc.name) + '</h3>' +
      '<p>' + U.esc(loc.desc) + '</p>' +
      '<div class="tag-row">' +
      '<span class="tag danger">☠ ' + loc.danger + '</span>' +
      (record ? '<span class="tag">Посещений: ' + record.visits + '</span>' + (record.secretFound ? '<span class="tag">Тайник найден</span>' : '') : '<span class="tag">Не исследовано</span>') +
      (pois.length ? '<span class="tag">POI: ' + poiAvailableCount(loc.id, pois) + '/' + pois.length + '</span>' : '') +
      '</div></div>' +
      '<div class="scene-actions">' +
      '<button class="metal primary" data-act="explore" data-id="' + loc.id + '" ' + (here ? '' : 'disabled') + '>' + UI.icon('eye') + 'Исследовать (10 эн.)</button>' +
      (dungeon && here ? '<button class="metal" data-nav="dungeon/' + dungeon.id + '">' + UI.icon('skull') + U.esc(dungeon.name) + '</button>' : '') +
      npcs.map(function (npc) {
        return '<button class="metal" data-nav="dialogue/' + npc.id + '" ' + (here ? '' : 'disabled') + '>' + UI.icon('talk') + U.esc(npc.name) + '</button>';
      }).join('') +
      '</div></div></section>';
  }

  function planetView(planetId) {
    const d = SW.game.data;
    if (!d) return S.frame('planet-screen', S.lockedPanel('Нет персонажа', 'Создайте персонажа, чтобы исследовать планеты.', 'create'));
    const planet = SW.data.world.planet(planetId || d.galaxy.current);
    if (!planet) return S.frame('planet-screen', S.lockedPanel('Маршрут неизвестен', 'Такой планеты нет на карте.', 'galaxy'));

    const state = SW.game.derived.planetAvailable(planet);
    if (!state.ok) {
      return S.frame('planet-screen', S.lockedPanel('Маршрут закрыт', state.reason + '. Выполняйте задания и повышайте уровень.', 'galaxy'));
    }

    const here = d.galaxy.current === planet.id;
    const locations = SW.data.world.planetLocations(planet.id);
    const boss = SW.game.world.bossFor(planet.id);
    const p = SW.game.derived.player();
    const env = SW.game.explore.envMods();
    const travelCost = Math.max(1, Math.round((10 + planet.danger * 5) * (1 - SW.game.ship.travelDiscount())));

    if (!sceneLoc || !locations.some(function (l) { return l.id === sceneLoc; })) sceneLoc = locations[0] ? locations[0].id : null;
    const loc = locations.filter(function (l) { return l.id === sceneLoc; })[0] || locations[0];

    const planetNpcs = SW.data.world.npcs.filter(function (n) { return n.planet === planet.id; });
    const activeQuests = SW.game.quests.activeList().filter(function (row) {
      return row.quest.giver && SW.data.world.npc(row.quest.giver) && SW.data.world.npc(row.quest.giver).planet === planet.id;
    });

    return '<div class="screen planet-screen"><div class="screen-body">' +
      S.planetHeader(planet) +
      '<div class="planet-toolbar">' +
      (here ? '' : '<button class="metal primary" data-act="travel" data-id="' + planet.id + '">Перелететь (' + travelCost + ' кр.)</button>') +
      (here ? '<button class="metal" data-act="rest">' + UI.icon('heart') + 'Отдохнуть (15 кр.)</button>' : '') +
      '<button class="metal" data-nav="galaxy">' + UI.icon('galaxy') + 'Карта</button>' +
      '<button class="metal" data-nav="ship">' + UI.icon('compass') + 'Корабль</button>' +
      (boss && here ? '<button class="metal danger" data-act="boss" data-id="' + boss.id + '">' + UI.icon('skull') + 'Босс: ' + U.esc(boss.name) + '</button>' : '') +
      '<span class="toolbar-note">' + UI.icon('energy') + 'Энергия: ' + p.energy + ' / ' + p.energyMax + '</span>' +
      '</div>' +

      /* Погода и время суток (этап 3.7). */
      '<div class="env-row">' +
      '<span class="env-chip weather" title="' + U.esc(env.weather.desc) + '">' + UI.icon('wave') + U.esc(env.weather.name) + '</span>' +
      '<span class="env-chip time" title="' + U.esc(env.phase.desc) + '">' + UI.icon('eye') + U.esc(env.phase.name) + '</span>' +
      (env.loot > 0 ? '<span class="env-chip buff">Находки +' + Math.round(env.loot * 100) + '%</span>' : '') +
      (env.encounter > 0 ? '<span class="env-chip warn">Встречи +' + Math.round(env.encounter * 100) + '%</span>' : '') +
      '<span class="env-chip">День ' + d.calendar.day + '</span>' +
      '</div>' +

      /* Лента локаций: переключение сцены. */
      '<div class="loc-strip">' + locations.map(function (l) {
        return '<button class="loc-chip ' + (l.id === sceneLoc ? 'active' : '') + '" data-act="scene" data-id="' + l.id + '">' +
          '<img src="' + U.esc(l.art) + '" alt="" loading="lazy"><span>' + U.esc(l.name) + '</span></button>';
      }).join('') + '</div>' +

      (loc ? scenePanel(planet, loc, here) : '') +

      '<div class="planet-columns">' +
      '<section class="gpanel"><h2 class="gpanel-title">Персонажи планет</h2>' +
      (planetNpcs.length ? '<div class="npc-list">' + planetNpcs.map(function (npc) {
        return '<button class="npc-card" data-nav="dialogue/' + npc.id + '" ' + (here ? '' : 'disabled') + '>' +
          '<img src="' + U.esc(npc.portrait) + '" alt=""><span><b>' + U.esc(npc.name) + '</b><small>' + U.esc(npc.role) + '</small></span>' + UI.icon('talk') + '</button>';
      }).join('') + '</div>' : '<p class="muted">Здесь пока никого нет.</p>') + '</section>' +

      '<section class="gpanel"><h2 class="gpanel-title">Задания в регионе</h2>' +
      (activeQuests.length ? '<div class="quest-mini-list">' + activeQuests.map(function (row) {
        return '<button class="quest-mini" data-nav="quests"><b>' + U.esc(row.quest.name) + '</b><small>' + U.esc(row.quest.stages[row.active.stage].text) + '</small></button>';
      }).join('') + '</div>' : '<p class="muted">Нет активных заданий на этой планете. Поговорите с NPC.</p>') +
      '</section>' +
      '</div></div></div>';
  }

  const def = {
    name: 'planet', title: 'Планета', className: 'app game-app fixed-scene', shell: true,
    view: function (ctx) { return planetView(ctx.params.planetId); },
    enter: function () { sceneLoc = null; S.watchGame(); },
    leave: function () { S.unwatchGame(); },
    actions: {
      scene: function (el) { sceneLoc = el.dataset.id; SW.router.rerender(); },
      travel: function (el) {
        const result = SW.game.world.travel(el.dataset.id);
        if (!result.ok) { SW.ui.toast(result.reason, 'danger', 3200); return; }
        /* Событие в пути (этап 3.7). */
        if (result.journey && result.journey.event) {
          const ev = result.journey.event;
          const lines = (result.journey.outcomes || []).map(function (t) { return '<li>' + U.esc(t) + '</li>'; }).join('');
          SW.ui.dialog({
            title: 'В пути: событие',
            body: '<p>' + U.esc(ev.text) + '</p>' + (lines ? '<ul class="outcome-list">' + lines + '</ul>' : '') +
              (result.encounter ? '<p class="warning-line">' + UI.icon('skull') + 'Противник выходит на связь!</p>' : ''),
            actions: result.encounter
              ? [{ label: 'В бой', cls: 'primary', onClick: function () { SW.router.navigate('battle/' + result.encounter); } }, { label: 'Отступить' }]
              : [{ label: 'Продолжить' }]
          });
        }
        SW.router.navigate('planet/' + el.dataset.id);
      },
      rest: function () {
        const result = SW.game.world.rest();
        if (!result.ok) { SW.ui.toast(result.reason, 'danger', 3200); return; }
        SW.ui.toast('Вы отдохнули. Здоровье и энергия восстановлены.', 'success', 3000);
        SW.router.rerender();
      },
      explore: function (el) {
        const result = SW.game.world.explore(el.dataset.id);
        if (!result.ok) { SW.ui.toast(result.reason, 'danger', 3600); return; }
        const loc = result.location;
        const outcomes = result.outcomes.map(function (o) {
          return '<li class="outcome ' + o.type + '">' + U.esc(o.text) + '</li>';
        }).join('');
        SW.ui.dialog({
          title: 'Исследование: ' + U.esc(loc.name),
          art: S.locationBg(loc),
          body: '<ul class="outcome-list">' + outcomes + '</ul>' +
            (result.encounter ? '<p class="warning-line">' + UI.icon('skull') + 'Из тени выходит противник!</p>' : '<p class="muted">Пока тихо. Можно продолжить путь.</p>'),
          actions: result.encounter
            ? [{ label: 'В бой', cls: 'primary', onClick: function () { SW.router.navigate('battle/' + result.encounter); } }, { label: 'Отступить' }]
            : [{ label: 'Продолжить' }]
        });
      },
      poi: function (el) {
        const result = SW.game.explore.interactPoi(el.dataset.loc, el.dataset.id);
        if (!result.ok) { SW.ui.toast(result.reason, 'danger', 3000); return; }
        const lines = result.outcomes.map(function (o) {
          return '<li class="outcome ' + o.type + '">' + U.esc(o.text) + '</li>';
        }).join('');
        SW.ui.dialog({
          title: U.esc(result.def.name),
          body: '<p>' + U.esc(result.def.desc) + '</p><ul class="outcome-list">' + lines + '</ul>',
          actions: [{ label: 'Забрать', cls: 'primary' }]
        });
        SW.router.rerender();
      },
      boss: function (el) {
        const enemy = SW.data.world.enemy(el.dataset.id);
        if (!enemy) return;
        SW.ui.confirm('Бой с боссом', 'Начать бой с «' + U.esc(enemy.name) + '»? Поражение стоит 10% кредитов.', function () {
          SW.router.navigate('battle/' + enemy.id);
        }, 'В бой', true);
      }
    }
  };

  SW.router.add('planet', def);
  SW.router.add('planet/:planetId', Object.assign({}, def, { name: 'planet-id' }));
})();