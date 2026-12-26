'use strict';
/* Этап 9: журнал советов и контекстные подсказки.
   state.guide.seen[id] — просмотренные советы. */
(function () {
  const SW = window.SW;

  const guide = SW.game.guide = {};

  function data() { return SW.game.data; }

  guide.def = function (id) { return SW.data.activities.tip(id); };

  guide.isSeen = function (id) {
    const d = data();
    return !!(d && d.guide.seen[id]);
  };

  guide.markSeen = function (id) {
    const d = data();
    if (!d || !id || d.guide.seen[id]) return false;
    d.guide.seen[id] = true;
    SW.game.save.schedule();
    return true;
  };

  guide.tipsFor = function (screen) {
    return SW.data.activities.tips.filter(function (t) {
      return t.screen === screen;
    });
  };

  /* Первый непросмотренный совет экрана; помечается показом в журнале. */
  guide.firstUnseenFor = function (screen) {
    const list = guide.tipsFor(screen);
    for (let i = 0; i < list.length; i++) {
      if (!guide.isSeen(list[i].id)) return list[i];
    }
    return null;
  };

  /* Контекстная подсказка: возвращает совет и помечает его показанным. */
  guide.maybeTip = function (screen) {
    const tip = guide.firstUnseenFor(screen);
    if (!tip) return null;
    guide.markSeen(tip.id);
    return tip;
  };

  guide.list = function () {
    return SW.data.activities.tips.map(function (t) {
      return { def: t, seen: guide.isSeen(t.id) };
    });
  };

  guide.unseenCount = function () {
    return guide.list().filter(function (row) { return !row.seen; }).length;
  };
})();