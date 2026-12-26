'use strict';
/* Этап 4: экипаж — спутники, шкала стороны Силы, концовка кампании.
   Один активный спутник; найм и отправка на задания отсутствуют. */
(function () {
  const SW = window.SW;
  const U = SW.util;
  const UI = SW.ui;
  const S = SW.screens;

  function crewView() {
    const d = SW.game.data;
    if (!d) return S.frame('crew-screen', S.lockedPanel('Нет персонажа', 'Создайте персонажа.', 'create'));

    const story = d.story;
    const side = SW.game.story.side();
    const sideLabel = SW.game.story.sideLabel();
    const active = SW.game.story.activeCompanion();
    const ending = SW.game.story.ending();
    const act = SW.game.story.act();

    return '<div class="screen crew-screen"><div class="screen-body">' +
      '<header class="screen-head"><span class="eyebrow">Кампания · акт ' + act + ' из 5</span>' +
      '<h1>' + UI.icon('user') + ' Спутники и сторона Силы</h1>' +
      '<p>Один активный спутник помогает в бою и исследовании. Выборы в сюжете меняют сторону Силы и концовку.</p></header>' +

      /* Шкала стороны Силы. */
      '<section class="gpanel side-panel">' +
      '<h2 class="gpanel-title">Сторона Силы: ' + U.esc(sideLabel) + '</h2>' +
      '<div class="side-bar" role="progressbar" aria-valuemin="-100" aria-valuemax="100" aria-valuenow="' + side + '">' +
      '<span class="side-fill" style="width:' + ((side + 100) / 2) + '%"></span>' +
      '<span class="side-mark" style="left:50%"></span></div>' +
      '<div class="side-scale"><span>Тьма</span><span>Нейтралитет</span><span>Свет</span></div>' +
      (ending ? '<p class="ending-line">' + UI.icon('star') + ' Концовка: <b>' + U.esc(ending.name) + '</b> — ' + U.esc(ending.desc) + '</p>' : '') +
      '</section>' +

      /* Спутники. */
      '<section class="crew-grid">' + SW.data.story.companions.map(function (comp) {
        const unlocked = SW.game.story.companionUnlocked(comp.id);
        const isActive = active && active.id === comp.id;
        return '<article class="crew-card ' + (isActive ? 'active' : '') + (unlocked ? '' : ' locked') + '">' +
          '<div class="crew-portrait"><img src="' + U.esc(comp.portrait) + '" alt="" loading="lazy">' +
          (unlocked ? '' : '<span class="crew-lock">' + UI.icon('lock') + '</span>') + '</div>' +
          '<div class="crew-info"><b>' + U.esc(comp.name) + '</b><small>' + U.esc(comp.role) + '</small>' +
          '<p>' + U.esc(comp.desc) + '</p>' +
          '<div class="tag-row">' +
          (unlocked ? comp.skills.map(function (s) { return '<span class="tag">' + U.esc(s) + '</span>'; }).join('') : '<span class="tag">' + UI.icon('lock') + 'Откроется в сюжете</span>') +
          (comp.combat ? '<span class="tag combat">' + U.esc(comp.combat.desc) + '</span>' : '') +
          '</div>' +
          (unlocked ? '<div class="result-actions">' +
            (isActive
              ? '<button class="metal" data-act="dismiss">Оставить на станции</button>'
              : '<button class="metal primary" data-act="take" data-id="' + comp.id + '">Взять спутником</button>') +
            '</div>' : '') +
          '</div></article>';
      }).join('') + '</section>' +

      '<div class="result-actions"><button class="metal" data-nav="quests">' + UI.icon('scroll') + 'К заданиям</button>' +
      '<button class="metal" data-nav="home">' + UI.icon('home') + 'На хаб</button></div>' +
      '</div></div>';
  }

  const def = {
    name: 'crew', title: 'Экипаж', className: 'app game-app fixed-scene', shell: true,
    view: function () { return crewView(); },
    enter: function () { S.watchGame(); },
    leave: function () { S.unwatchGame(); },
    actions: {
      take: function (el) {
        const result = SW.game.story.setCompanion(el.dataset.id);
        if (!result.ok) { SW.ui.toast(result.reason, 'danger', 3000); return; }
        SW.router.rerender();
      },
      dismiss: function () {
        SW.game.story.setCompanion(null);
        SW.router.rerender();
      }
    }
  };

  SW.router.add('crew', def);
})();