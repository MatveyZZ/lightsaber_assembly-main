'use strict';
/* Screen helpers shared by all game views. */
(function () {
  const SW = window.SW;
  const U = SW.util;
  const UI = SW.ui;

  const screens = SW.screens = SW.screens || {};

  screens.statLabel = function (key) {
    return ({
      strength: 'Сила', agility: 'Ловкость', endurance: 'Выносливость',
      intellect: 'Интеллект', focus: 'Концентрация', saber: 'Мастерство'
    })[key] || key;
  };

  screens.rarity = function (rarity) {
    return 'r-' + String(rarity || 'common');
  };

  screens.planetHeader = function (planet) {
    return '<header class="screen-head planet-head" style="--planet-art:url(' + U.esc(U.url(planet.art)) + ')">' +
      '<div class="planet-head-art"><img src="' + U.esc(planet.art) + '" alt=""></div>' +
      '<div class="planet-head-info"><span class="eyebrow">' + U.esc(planet.system) + '</span><h1>' + U.esc(planet.name) + '</h1>' +
      '<p>' + U.esc(planet.desc) + '</p>' +
      '<div class="tag-row"><span class="tag danger">Опасность ' + planet.danger + '</span><span class="tag">Ур. ' + U.esc(planet.level) + '</span>' +
      planet.resources.map(function (id) { const item = SW.data.item(id); return '<span class="tag">' + U.esc(item ? item.name : id) + '</span>'; }).join('') +
      '</div></div></header>';
  };

  screens.itemMedia = function (item) {
    return '<img class="pixel" src="' + UI.itemIcon(item) + '" alt="">';
  };

  /* Крупный пиксельный фон местности для модальных окон исследования. */
  screens.locationBg = function (location) {
    const art = (location && location.art) || '';
    const bg = art.replace('/locations/loc-', '/bg/loc-');
    return bg.indexOf('/bg/') > -1 ? bg : 'assets/game/bg/loc-forest.png';
  };

  /* Обёртка фиксированной сцены: прокручивается только .screen-body. */
  screens.frame = function (cls, body) {
    return '<div class="screen ' + (cls || '') + '"><div class="screen-body">' + body + '</div></div>';
  };

  screens.lockedPanel = function (title, text, action) {
    return '<div class="locked-panel">' + UI.icon('lock') + '<h2>' + U.esc(title) + '</h2><p>' + U.esc(text) + '</p>' +
      (action ? '<button class="metal" data-nav="' + U.esc(action) + '">Перейти</button>' : '') + '</div>';
  };

  screens.empty = function (title, text) {
    return '<div class="empty-panel"><b>' + U.esc(title) + '</b><p>' + U.esc(text) + '</p></div>';
  };

  /* Re-render only the active screen body (no lifecycle churn). */
  screens.refresh = U.debounce(function () {
    if (SW.router && SW.router.rerender) SW.router.rerender();
  }, 40);

  screens.watchGame = function () {
    screens.unwatchGame();
    const off = SW.game.subscribe(function () { screens.refresh(); });
    SW.router.watchOff = off;
  };

  screens.unwatchGame = function () {
    if (SW.router.watchOff) {
      SW.router.watchOff();
      SW.router.watchOff = null;
    }
  };

  screens.nav = function (path) {
    SW.router.navigate(path);
  };
})();
