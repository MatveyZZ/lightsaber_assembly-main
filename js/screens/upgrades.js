'use strict';
/* Экран улучшения мастерской (STAGE-2-PLAN §7.2.4): 7 помещений × 3 уровня.
   Только чтение данных мастерской и покупка через SW.game.upgrades. */
(function () {
  const SW = window.SW;
  const U = SW.util;
  const UI = SW.ui;
  const S = SW.screens;

  function pips(level, max) {
    let out = '<span class="rank-pips up-pips">';
    for (let i = 0; i < max; i++) out += '<i class="' + (i < level ? 'on' : '') + '"></i>';
    return out + '</span>';
  }

  function costLine(price) {
    if (!price) return '<span class="up-cost max">Максимальный уровень</span>';
    const mats = price.mats.map(function (mat) {
      const have = SW.game.inventory.count(mat.id);
      const ok = have >= mat.qty;
      return '<li class="' + (ok ? 'ok' : 'missing') + '">' + UI.icon(ok ? 'check' : 'close') +
        U.esc(mat.name) + ' <b>' + have + '/' + mat.qty + '</b></li>';
    }).join('');
    return '<div class="up-price"><span class="up-credits">' + UI.icon('coin') + U.fmt(price.credits) + '</span>' +
      '<ul class="up-mats">' + mats + '</ul></div>';
  }

  SW.router.add('upgrades', {
    name: 'upgrades', title: 'Улучшения мастерской', className: 'app game-app fixed-scene', shell: true,
    view: function () {
      const d = SW.game.data;
      if (!d) return S.frame('upgrades-screen', S.lockedPanel('Нет персонажа', 'Создайте персонажа, чтобы развивать мастерскую.', 'create'));

      const up = SW.game.upgrades;
      const summary = up.summary();
      const progress = summary.progress;
      const percent = progress.total ? Math.round(100 * (progress.total - progress.toNext) / (progress.total + progress.toNext)) : 0;

      return '<div class="screen upgrades-screen"><div class="screen-body">' +
        '<header class="screen-head"><span class="eyebrow">Мастерская</span><h1>Улучшения мастерской</h1>' +
        '<p>Помещения дают постоянные численные эффекты: качество, крафт, слоты модов, цены и заказы.</p>' +
        '<div class="tag-row">' +
        '<span class="tag big">' + UI.icon('hammer') + 'Уровень мастерской ' + summary.master + '/7</span>' +
        '<span class="tag">' + UI.icon('coin') + U.fmt(d.player.credits) + ' кредитов</span>' +
        '<span class="tag">' + UI.icon('star') + 'Репутация ' + summary.rep + '</span>' +
        '</div>' +
        '<div class="up-master"><div class="up-master-bar"><i style="width:' + U.clamp(percent, 0, 100) + '%"></i></div>' +
        '<small>Улучшений куплено: ' + progress.total + '/' + progress.max +
        (progress.toNext ? ' · до уровня ' + (summary.master + 1) + ': ' + progress.toNext + ' очк.' : ' · максимум') + '</small></div>' +
        '</header>' +
        '<div class="up-grid">' + summary.entries.map(function (entry) {
          const check = entry.canBuy;
          return '<article class="up-card ' + (entry.level >= entry.max ? 'maxed' : '') + '">' +
            '<div class="up-main">' +
            '<div class="up-head">' + UI.icon(entry.icon) + '<b>' + U.esc(entry.name) + '</b>' + pips(entry.level, entry.max) + '</div>' +
            '<p class="up-desc">' + U.esc(SW.data.workshop.upgrade(entry.id).desc) + '</p>' +
            '<div class="up-effects">' +
            '<div class="up-effect"><small>Сейчас</small><b>' + U.esc(entry.effect) + '</b></div>' +
            (entry.next ? '<div class="up-effect up-next"><small>Следующий уровень</small><b>' + U.esc(entry.next) + '</b></div>' : '') +
            '</div></div>' +
            '<div class="up-side">' + costLine(entry.cost) +
            '<div class="up-foot"><span class="up-level">Уровень ' + entry.level + '/' + entry.max + '</span>' +
            '<button class="metal primary" data-act="buy" data-id="' + entry.id + '" ' +
            (check.ok ? '' : 'disabled title="' + U.esc(check.reason || '') + '"') + '>' +
            (entry.level >= entry.max ? 'Максимум' : 'Улучшить') + '</button></div></div>' +
            '</article>';
        }).join('') + '</div>' +
        '<div class="up-foot-bar">' +
        '<p class="muted">Уровень мастерской растёт от суммы уровней помещений. Репутация мастерской влияет на клиентов и ассортимент поставщика.</p>' +
        '<button class="metal" data-nav="catalog">' + UI.icon('sword') + 'Каталог</button></div>' +
        '</div></div>';
    },
    enter: function () { S.watchGame(); },
    leave: function () { S.unwatchGame(); },
    actions: {
      buy: function (el) {
        const result = SW.game.upgrades.buy(el.dataset.id);
        if (!result.ok) { SW.ui.toast(result.reason, 'danger', 3200); return; }
        SW.router.rerender();
      }
    }
  });
})();
