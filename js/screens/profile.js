'use strict';
/* Character profile: stats, equipment, reputation and statistics. */
(function () {
  const SW = window.SW;
  const U = SW.util;
  const UI = SW.ui;
  const S = SW.screens;

  SW.router.add('profile', {
    name: 'profile', title: 'Персонаж', className: 'app game-app fixed-scene', shell: true,
    view: function () {
      const d = SW.game.data;
      if (!d) return S.frame('profile-screen', S.lockedPanel('Нет персонажа', 'Создайте персонажа, чтобы открыть профиль.', 'create'));
      const p = SW.game.derived.player();
      const race = SW.data.world.races.filter(function (r) { return r.id === d.player.race; })[0];
      const spec = SW.data.world.specs.filter(function (s) { return s.id === d.player.spec; })[0];
      const sword = SW.workshop.save.find(d.inventory.equipped.swordId);
      const swordStats = SW.game.derived.sword(sword);
      const armor = SW.game.derived.armor();
      const tool = SW.game.derived.tool();

      const statRows = Object.keys(p.stats).map(function (key) {
        return '<div class="stat-row"><span>' + S.statLabel(key) + '</span><b>' + p.stats[key] + '</b>' +
          (p.statPoints > 0 ? '<button class="mini-btn" data-act="stat" data-stat="' + key + '" aria-label="Добавить очко">+</button>' : '') + '</div>';
      }).join('');

      const repRows = SW.data.world.factions.map(function (f) {
        const value = d.reputation[f.id] || 0;
        return '<div class="rep-row"><span class="rep-dot" style="--c:' + f.color + '"></span><span>' + U.esc(f.name) + '</span>' +
          UI.bar(value + 100, 200, 'rep', SW.game.repLevel(value)) + '<b>' + value + '</b></div>';
      }).join('');

      return '<div class="screen profile-screen"><div class="screen-body">' +
        '<section class="profile-hero">' +
        '<div class="profile-portrait"><img src="' + UI.portrait(d.player) + '" alt=""><span class="lvl">' + p.level + '</span></div>' +
        '<div class="profile-main"><span class="eyebrow">' + U.esc(race ? race.name : '') + ' · ' + U.esc(spec ? spec.name : '') + '</span>' +
        '<h1>' + U.esc(d.player.name) + '</h1>' +
        '<div class="xp-line">' + UI.bar(p.xp, p.xpNext, 'xp', 'Опыт ' + p.xp + ' / ' + p.xpNext) + '</div>' +
        '<div class="vital-row"><div>' + UI.icon('heart') + UI.bar(p.hp, p.hpMax, 'hp') + '</div><div>' + UI.icon('energy') + UI.bar(p.energy, p.energyMax, 'en') + '</div></div>' +
        '<div class="tag-row"><span class="tag">' + UI.icon('coin') + U.fmt(p.credits) + ' кредитов</span><span class="tag">' + UI.icon('star') + p.statPoints + ' очков характеристик</span><span class="tag">' + UI.icon('trophy') + p.skillPoints + ' очков навыков</span></div>' +
        '</div></section>' +

        '<div class="profile-grid">' +
        '<section class="gpanel"><h2 class="gpanel-title">Характеристики</h2><div class="stat-list">' + statRows + '</div>' +
        '<div class="derived-grid"><span>Атака <b>' + p.attack + '</b></span><span>Защита <b>' + p.defense + '</b></span><span>Крит <b>' + Math.round(p.crit * 100) + '%</b></span><span>Уклонение <b>' + Math.round(p.dodge * 100) + '%</b></span></div></section>' +

        '<section class="gpanel"><h2 class="gpanel-title">Экипировка</h2>' +
        '<div class="equip-list">' +
        '<div class="equip-row"><span class="eq-label">' + UI.icon('sword') + 'Меч</span>' +
        (sword ? '<b>' + U.esc(sword.name) + '</b><small>' + (swordStats ? 'Урон ' + swordStats.damage + ' · Крит ' + Math.round(swordStats.crit * 100) + '% · Энергия ' + swordStats.energy : '') + '</small>' +
          '<button class="mini-btn" data-nav="preview/' + sword.id + '">Открыть</button>' : '<span class="muted">Не экипирован</span><button class="mini-btn" data-nav="catalog">Выбрать</button>') + '</div>' +
        '<div class="equip-row"><span class="eq-label">' + UI.icon('shield') + 'Броня</span>' +
        (armor ? '<b>' + U.esc(armor.name) + '</b><small>Защита +' + ((armor.stats || {}).def || 0) + '</small>' : '<span class="muted">Нет брони</span><button class="mini-btn" data-nav="inventory">Инвентарь</button>') + '</div>' +
        '<div class="equip-row"><span class="eq-label">' + UI.icon('hammer') + 'Инструмент</span>' +
        (tool ? '<b>' + U.esc(tool.name) + '</b><small>' + U.esc(tool.desc) + '</small>' : '<span class="muted">Нет инструмента</span><button class="mini-btn" data-nav="inventory">Инвентарь</button>') + '</div>' +
        '</div></section>' +

        '<section class="gpanel"><h2 class="gpanel-title">Репутация</h2><div class="rep-list">' + repRows + '</div></section>' +

        '<section class="gpanel"><h2 class="gpanel-title">Статистика</h2><div class="stats-grid">' +
        '<span>Побед <b>' + d.combat.record.wins + '</b></span><span>Поражений <b>' + d.combat.record.losses + '</b></span>' +
        '<span>Боссов <b>' + d.combat.record.bossesDefeated.length + '</b></span><span>Заданий <b>' + Object.keys(d.quests.completed).length + '</b></span>' +
        '<span>Мечей <b>' + SW.workshop.save.list().length + '</b></span><span>Планет <b>' + d.galaxy.visited.length + '</b></span>' +
        '<span>Крафтов <b>' + d.crafting.crafted + '</b></span><span>Локаций <b>' + Object.keys(d.exploration.locations).length + '</b></span>' +
        '</div></section>' +
        '</div></div></div>';
    },
    enter: function () { S.watchGame(); },
    leave: function () { S.unwatchGame(); },
    actions: {
      stat: function (el) {
        const stat = el.dataset.stat;
        if (!SW.game.addStat(stat, 1)) {
          SW.ui.toast('Нет свободных очков характеристик.', 'danger');
          return;
        }
        SW.ui.toast(S.statLabel(stat) + ' повышена.', 'success');
      }
    }
  });
})();
