'use strict';
/* Character profile: stats, equipment, reputation and statistics. */
(function () {
  const SW = window.SW;
  const U = SW.util;
  const UI = SW.ui;
  const S = SW.screens;

  let activeTab = 'overview';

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

      /* Вкладки профиля */
      const tabs = [
        { id: 'overview', label: 'Обзор', icon: 'user' },
        { id: 'stats', label: 'Характеристики', icon: 'star' },
        { id: 'equipment', label: 'Экипировка', icon: 'shield' },
        { id: 'reputation', label: 'Репутация', icon: 'trophy' }
      ];

      /* Вкладка: Обзор */
      function renderOverview() {
        return '<div class="profile-tab-content">' +
          '<section class="profile-hero">' +
          '<div class="profile-portrait"><img src="' + UI.portrait(d.player) + '" alt=""><span class="profile-level">Ур. ' + p.level + '</span></div>' +
          '<div class="profile-info">' +
          '<span class="eyebrow">' + U.esc(race ? race.name : '') + ' · ' + U.esc(spec ? spec.name : '') + '</span>' +
          '<h1 class="profile-name">' + U.esc(d.player.name) + '</h1>' +
          '<div class="profile-xp">' + UI.bar(p.xp, p.xpNext, 'xp', 'Опыт ' + p.xp + ' / ' + p.xpNext) + '</div>' +
          '<div class="profile-vitals">' +
          '<div class="profile-vital">' + UI.icon('heart') + UI.bar(p.hp, p.hpMax, 'hp') + '</div>' +
          '<div class="profile-vital">' + UI.icon('energy') + UI.bar(p.energy, p.energyMax, 'en') + '</div>' +
          '</div>' +
          '<div class="profile-tags">' +
          '<span class="profile-tag">' + UI.icon('coin') + U.fmt(p.credits) + ' кредитов</span>' +
          (p.statPoints > 0 ? '<span class="profile-tag accent">' + UI.icon('star') + p.statPoints + ' очков характеристик</span>' : '') +
          (p.skillPoints > 0 ? '<span class="profile-tag accent">' + UI.icon('trophy') + p.skillPoints + ' очков навыков</span>' : '') +
          '</div>' +
          '</div>' +
          '</section>' +

          '<div class="profile-cards">' +
          '<section class="profile-card">' +
          '<h3 class="profile-card-title">' + UI.icon('sword') + 'Основное оружие</h3>' +
          (sword ? 
            '<div class="profile-weapon">' +
            '<b class="profile-weapon-name">' + U.esc(sword.name) + '</b>' +
            '<div class="profile-weapon-stats">' +
            '<span>Урон <b>' + swordStats.damage + '</b></span>' +
            '<span>Крит <b>' + Math.round(swordStats.crit * 100) + '%</b></span>' +
            '<span>Энергия <b>' + swordStats.energy + '</b></span>' +
            '</div>' +
            '<button class="metal" data-nav="preview/' + sword.id + '">Открыть меч</button>' +
            '</div>' :
            '<p class="muted">Меч не экипирован</p>' +
            '<button class="metal" data-nav="catalog">Выбрать в мастерской</button>') +
          '</section>' +

          '<section class="profile-card">' +
          '<h3 class="profile-card-title">' + UI.icon('scroll') + 'Активные задания</h3>' +
          (function () {
            const active = SW.game.quests.activeList();
            return active.length ? 
              '<div class="profile-quests">' +
              active.slice(0, 3).map(function (row) {
                return '<div class="profile-quest">' +
                  '<b>' + U.esc(row.quest.name) + '</b>' +
                  '<small>Этап ' + (row.active.stage + 1) + '/' + row.quest.stages.length + '</small>' +
                  '</div>';
              }).join('') +
              (active.length > 3 ? '<button class="metal" data-nav="quests">Ещё ' + (active.length - 3) + '</button>' : '') +
              '</div>' :
              '<p class="muted">Нет активных заданий</p>' +
              '<button class="metal" data-nav="quests">Открыть журнал</button>';
          })() +
          '</section>' +
          '</div>' +
          '</div>';
      }

      /* Вкладка: Характеристики */
      function renderStats() {
        const statRows = Object.keys(p.stats).map(function (key) {
          return '<div class="profile-stat-row">' +
            '<span class="profile-stat-label">' + S.statLabel(key) + '</span>' +
            '<b class="profile-stat-value">' + p.stats[key] + '</b>' +
            (p.statPoints > 0 ? '<button class="profile-stat-add" data-act="stat" data-stat="' + key + '" aria-label="Добавить очко">' + UI.icon('plus') + '</button>' : '') +
            '</div>';
        }).join('');

        return '<div class="profile-tab-content">' +
          '<section class="profile-section">' +
          '<h2 class="profile-section-title">Характеристики</h2>' +
          '<div class="profile-stats-grid">' + statRows + '</div>' +
          (p.statPoints > 0 ? '<p class="profile-hint">Доступно очков: <b>' + p.statPoints + '</b></p>' : '') +
          '</section>' +

          '<section class="profile-section">' +
          '<h2 class="profile-section-title">Производные характеристики</h2>' +
          '<div class="profile-derived-grid">' +
          '<div class="profile-derived"><span>Атака</span><b>' + p.attack + '</b></div>' +
          '<div class="profile-derived"><span>Защита</span><b>' + p.defense + '</b></div>' +
          '<div class="profile-derived"><span>Крит</span><b>' + Math.round(p.crit * 100) + '%</b></div>' +
          '<div class="profile-derived"><span>Уклонение</span><b>' + Math.round(p.dodge * 100) + '%</b></div>' +
          '</div>' +
          '</section>' +

          '<section class="profile-section">' +
          '<h2 class="profile-section-title">Статистика</h2>' +
          '<div class="profile-stats-summary">' +
          '<div class="profile-stat-item"><span>Побед</span><b>' + d.combat.record.wins + '</b></div>' +
          '<div class="profile-stat-item"><span>Поражений</span><b>' + d.combat.record.losses + '</b></div>' +
          '<div class="profile-stat-item"><span>Боссов</span><b>' + d.combat.record.bossesDefeated.length + '</b></div>' +
          '<div class="profile-stat-item"><span>Заданий</span><b>' + Object.keys(d.quests.completed).length + '</b></div>' +
          '<div class="profile-stat-item"><span>Мечей</span><b>' + SW.workshop.save.list().length + '</b></div>' +
          '<div class="profile-stat-item"><span>Планет</span><b>' + d.galaxy.visited.length + '</b></div>' +
          '<div class="profile-stat-item"><span>Крафтов</span><b>' + d.crafting.crafted + '</b></div>' +
          '<div class="profile-stat-item"><span>Локаций</span><b>' + Object.keys(d.exploration.locations).length + '</b></div>' +
          '</div>' +
          '</section>' +
          '</div>';
      }

      /* Вкладка: Экипировка */
      function renderEquipment() {
        return '<div class="profile-tab-content">' +
          '<section class="profile-section">' +
          '<h2 class="profile-section-title">Экипировка</h2>' +
          '<div class="profile-equipment">' +
          
          '<div class="profile-equip-slot">' +
          '<div class="profile-equip-icon">' + UI.icon('sword') + '</div>' +
          '<div class="profile-equip-content">' +
          '<span class="profile-equip-label">Меч</span>' +
          (sword ? 
            '<b class="profile-equip-name">' + U.esc(sword.name) + '</b>' +
            '<small class="profile-equip-desc">Урон ' + swordStats.damage + ' · Крит ' + Math.round(swordStats.crit * 100) + '% · Энергия ' + swordStats.energy + '</small>' +
            '<button class="metal" data-nav="preview/' + sword.id + '">Открыть</button>' :
            '<span class="muted">Не экипирован</span>' +
            '<button class="metal" data-nav="catalog">Выбрать</button>') +
          '</div>' +
          '</div>' +

          '<div class="profile-equip-slot">' +
          '<div class="profile-equip-icon">' + UI.icon('shield') + '</div>' +
          '<div class="profile-equip-content">' +
          '<span class="profile-equip-label">Броня</span>' +
          (armor ? 
            '<b class="profile-equip-name">' + U.esc(armor.name) + '</b>' +
            '<small class="profile-equip-desc">Защита +' + ((armor.stats || {}).def || 0) + '</small>' :
            '<span class="muted">Нет брони</span>' +
            '<button class="metal" data-nav="inventory">Инвентарь</button>') +
          '</div>' +
          '</div>' +

          '<div class="profile-equip-slot">' +
          '<div class="profile-equip-icon">' + UI.icon('hammer') + '</div>' +
          '<div class="profile-equip-content">' +
          '<span class="profile-equip-label">Инструмент</span>' +
          (tool ? 
            '<b class="profile-equip-name">' + U.esc(tool.name) + '</b>' +
            '<small class="profile-equip-desc">' + U.esc(tool.desc) + '</small>' :
            '<span class="muted">Нет инструмента</span>' +
            '<button class="metal" data-nav="inventory">Инвентарь</button>') +
          '</div>' +
          '</div>' +

          '</div>' +
          '</section>' +
          '</div>';
      }

      /* Вкладка: Репутация */
      function renderReputation() {
        const repRows = SW.data.world.factions.map(function (f) {
          const value = d.reputation[f.id] || 0;
          const level = SW.game.repLevel(value);
          return '<div class="profile-rep-row">' +
            '<span class="profile-rep-dot" style="--rep-color:' + f.color + '"></span>' +
            '<div class="profile-rep-info">' +
            '<b class="profile-rep-name">' + U.esc(f.name) + '</b>' +
            '<div class="profile-rep-bar">' + UI.bar(value + 100, 200, 'rep', level) + '</div>' +
            '</div>' +
            '<b class="profile-rep-value">' + value + '</b>' +
            '</div>';
        }).join('');

        return '<div class="profile-tab-content">' +
          '<section class="profile-section">' +
          '<h2 class="profile-section-title">Репутация фракций</h2>' +
          '<div class="profile-reputation">' + repRows + '</div>' +
          '</section>' +
          '</div>';
      }

      /* Выбор содержимого вкладки */
      let tabContent = '';
      if (activeTab === 'overview') tabContent = renderOverview();
      else if (activeTab === 'stats') tabContent = renderStats();
      else if (activeTab === 'equipment') tabContent = renderEquipment();
      else if (activeTab === 'reputation') tabContent = renderReputation();

      return '<div class="screen profile-screen"><div class="screen-body">' +
        '<header class="profile-header">' +
        '<div class="profile-header-main">' +
        '<span class="eyebrow">Персонаж</span>' +
        '<h1>' + U.esc(d.player.name) + '</h1>' +
        '</div>' +
        '</header>' +

        '<nav class="profile-tabs" role="tablist">' +
        tabs.map(function (tab) {
          return '<button class="profile-tab ' + (activeTab === tab.id ? 'active' : '') + '" ' +
            'role="tab" aria-selected="' + (activeTab === tab.id) + '" data-act="tab" data-id="' + tab.id + '">' +
            UI.icon(tab.icon) + '<span>' + tab.label + '</span></button>';
        }).join('') +
        '</nav>' +

        tabContent +
        '</div></div>';
    },
    enter: function () { S.watchGame(); },
    leave: function () { S.unwatchGame(); },
    actions: {
      tab: function (el) { 
        activeTab = el.dataset.id; 
        SW.router.rerender(); 
      },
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
