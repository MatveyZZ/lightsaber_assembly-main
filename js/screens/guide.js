'use strict';
/* Этап 9: журнал советов — открытые подсказки по механикам и управлению.
   Совет считается прочитанным после просмотра; непрочитанные видны на хаб-бейдже. */
(function () {
  const SW = window.SW;
  const U = SW.util;
  const UI = SW.ui;
  const S = SW.screens;

  function guideView() {
    const d = SW.game.data;
    if (!d) return S.frame('guide-screen', S.lockedPanel('Нет персонажа', 'Создайте персонажа.', 'create'));

    const tips = SW.game.guide.list();
    const unread = SW.game.guide.unseenCount();

    return '<div class="screen guide-screen"><div class="screen-body">' +
      '<header class="screen-head"><span class="eyebrow">Журнал советов</span>' +
      '<h1>' + UI.icon('scroll') + ' Подсказки исследователя</h1>' +
      '<p>Механики, управление и тонкости мира. Открываются по мере игры.</p>' +
      '<div class="tag-row"><span class="tag big">' + (tips.length - unread) + '/' + tips.length + ' прочитано' +
      (unread ? ' · новых: ' + unread : '') + '</span></div></header>' +
      '<div class="tips-list">' + tips.map(function (row) {
        const tip = row.def;
        return '<article class="tip-card ' + (row.seen ? 'seen' : 'new') + '">' +
          '<div class="tip-head">' + UI.icon('star') + '<b>' + U.esc(tip.title) + '</b>' +
          (row.seen ? '' : '<span class="tag new">Новое</span>') + '</div>' +
          '<p>' + U.esc(tip.text) + '</p>' +
          (row.seen ? '' : '<button class="mini-btn" data-act="seen" data-id="' + tip.id + '">Прочитано</button>') +
          '</article>';
      }).join('') + '</div>' +
      '<div class="result-actions"><button class="metal" data-nav="home">' + UI.icon('home') + 'На хаб</button></div>' +
      '</div></div>';
  }

  const def = {
    name: 'guide', title: 'Советы', className: 'app game-app fixed-scene', shell: true,
    view: function () { return guideView(); },
    enter: function () { S.watchGame(); },
    leave: function () { S.unwatchGame(); },
    actions: {
      seen: function (el) {
        SW.game.guide.markSeen(el.dataset.id);
        SW.router.rerender();
      }
    }
  };

  SW.router.add('guide', def);
})();