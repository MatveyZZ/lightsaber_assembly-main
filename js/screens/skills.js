'use strict';
/* Skill trees with real mechanical effects. */
(function () {
  const SW = window.SW;
  const U = SW.util;
  const UI = SW.ui;
  const S = SW.screens;

  SW.router.add('skills', {
    name: 'skills', title: 'Навыки', className: 'app game-app fixed-scene', shell: true,
    view: function () {
      const d = SW.game.data;
      if (!d) return S.frame('skills-screen', S.lockedPanel('Нет персонажа', 'Создайте персонажа, чтобы развивать навыки.', 'create'));
      const points = d.progression.skillPoints;
      const trees = SW.data.progress.skillTrees;

      return '<div class="screen skills-screen"><div class="screen-body">' +
        '<header class="screen-head"><span class="eyebrow">Развитие</span><h1>Дерево навыков</h1>' +
        '<p>Каждый ранг даёт реальный эффект в бою, крафте или исследовании.</p>' +
        '<div class="tag-row"><span class="tag big">' + UI.icon('star') + points + ' очков навыков</span>' +
        '<span class="tag">Уровень ' + d.progression.level + '</span></div></header>' +
        '<div class="skill-trees">' + trees.map(function (tree) {
          const list = SW.data.progress.skills.filter(function (s) { return s.tree === tree.id; });
          return '<section class="skill-tree" style="--tree:' + tree.color + '">' +
            '<h3>' + UI.icon(tree.icon) + U.esc(tree.name) + '</h3>' +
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
            }).join('') + '</div></section>';
        }).join('') + '</div></div></div>';
    },
    enter: function () { S.watchGame(); },
    leave: function () { S.unwatchGame(); },
    actions: {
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
