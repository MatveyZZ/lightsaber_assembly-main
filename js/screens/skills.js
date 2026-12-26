'use strict';
/* Skill trees with real mechanical effects. */
(function () {
  const SW = window.SW;
  const U = SW.util;
  const UI = SW.ui;
  const S = SW.screens;

  /* Выбранное дерево навыков: все шесть деревьев сразу не помещаются на экран,
     поэтому показывается одно дерево, выбор сохраняется между переходами. */
  let tree = 'saber';

  function treeStats(list) {
    let rank = 0;
    let max = 0;
    list.forEach(function (skill) {
      rank += SW.game.derived.skillRank(skill.id);
      max += skill.max;
    });
    return { rank: rank, max: max };
  }

  SW.router.add('skills', {
    name: 'skills', title: 'Навыки', className: 'app game-app fixed-scene', shell: true,
    view: function () {
      const d = SW.game.data;
      if (!d) return S.frame('skills-screen', S.lockedPanel('Нет персонажа', 'Создайте персонажа, чтобы развивать навыки.', 'create'));
      const points = d.progression.skillPoints;
      const trees = SW.data.progress.skillTrees;
      if (!trees.some(function (t) { return t.id === tree; })) tree = trees[0].id;
      const active = trees.filter(function (t) { return t.id === tree; })[0];
      const list = SW.data.progress.skills.filter(function (s) { return s.tree === tree; });
      const stats = treeStats(list);

      return '<div class="screen skills-screen"><div class="screen-body">' +
        '<header class="screen-head"><span class="eyebrow">Развитие</span><h1>Дерево навыков</h1>' +
        '<p>Каждый ранг даёт реальный эффект в бою, крафте или исследовании.</p>' +
        '<div class="tag-row"><span class="tag big">' + UI.icon('star') + points + ' очков навыков</span>' +
        '<span class="tag">Уровень ' + d.progression.level + '</span>' +
        '<span class="tag">' + UI.icon('check') + 'Изучено ' + stats.rank + '/' + stats.max + '</span></div></header>' +
        '<div class="inv-tabs skill-tabs" role="tablist" aria-label="Деревья навыков">' +
        trees.map(function (t) {
          const s = treeStats(SW.data.progress.skills.filter(function (sk) { return sk.tree === t.id; }));
          return '<button class="inv-tab skill-tab ' + (t.id === tree ? 'active' : '') + '" role="tab" ' +
            'aria-selected="' + (t.id === tree) + '" data-act="tree" data-id="' + t.id + '" style="--tree:' + t.color + '">' +
            UI.icon(t.icon) + U.esc(t.name) + '<span class="skill-tab-count">' + s.rank + '/' + s.max + '</span></button>';
        }).join('') + '</div>' +
        '<div class="skill-trees"><section class="skill-tree" style="--tree:' + active.color + '">' +
        '<h3>' + UI.icon(active.icon) + U.esc(active.name) + '</h3>' +
        '<div class="skill-list">' + list.map(function (skill) {
          const rank = SW.game.derived.skillRank(skill.id);
          const available = SW.game.derived.skillAvailable(skill);
          const canBuy = SW.game.derived.canBuySkill(skill);
          const reqSkill = skill.req ? SW.data.progress.skill(skill.req.id) : null;
          return '<article class="skill-card ' + (rank >= skill.max ? 'maxed' : '') + ' ' + (!available ? 'locked' : '') + '">' +
            '<div class="skill-head"><b>' + U.esc(skill.name) + '</b><span class="rank-pips">' +
            Array.from({ length: skill.max }).map(function (x, i) { return '<i class="' + (i < rank ? 'on' : '') + '"></i>'; }).join('') +
            '</span></div>' +
            '<p>' + U.esc(skill.desc) + '</p>' +
            (!available ? '<small class="req">Нужно: ' + U.esc(reqSkill ? reqSkill.name : '') + ' ' + (skill.req ? skill.req.rank : '') + '</small>' : '') +
            '<div class="skill-foot"><span>Ранг ' + rank + '/' + skill.max + '</span>' +
            '<button class="mini-btn" data-act="buy" data-id="' + skill.id + '" ' + (canBuy ? '' : 'disabled') + '>' + (rank >= skill.max ? 'Максимум' : 'Изучить (1)') + '</button></div>' +
            '</article>';
        }).join('') + '</div></section></div></div></div>';
    },
    enter: function () { S.watchGame(); },
    leave: function () { S.unwatchGame(); },
    actions: {
      tree: function (el) {
        tree = el.dataset.id;
        SW.router.rerender();
      },
      buy: function (el) {
        const d = SW.game.data;
        const skill = SW.data.progress.skill(el.dataset.id);
        if (!d || !skill) return;
        if (!SW.game.derived.canBuySkill(skill)) { SW.ui.toast('Навык недоступен или нет очков.', 'danger'); return; }
        d.progression.skillPoints--;
        d.progression.skills[skill.id] = (d.progression.skills[skill.id] || 0) + 1;
        if (skill.effects.ability && d.progression.abilities.indexOf(skill.effects.ability) < 0) {
          d.progression.abilities.push(skill.effects.ability);
          SW.ui.toast('Открыта способность: ' + skill.name, 'reward', 3000);
        }
        SW.game.changed('skill');
        SW.ui.toast('Навык изучен: ' + skill.name, 'success');
        SW.router.rerender();
      }
    }
  });
})();
