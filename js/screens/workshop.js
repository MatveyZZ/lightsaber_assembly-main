'use strict';
/* Workshop screens: catalog, constructor and preview. Preserves legacy routes and behaviour. */
(function () {
  const SW = window.SW;
  const U = SW.util;
  const UI = SW.ui;
  const S = SW.screens;

  let catalogPage = 0;
  let previewLit = false;

  function pages() {
    return Math.max(1, Math.ceil(SW.config.maxSwords / SW.config.slotsPerPage));
  }

  /* Компактная строка персонажа: мастерская скрывает HUD и док, поэтому
     уровень, здоровье, энергия и кредиты остаются в её собственной панели. */
  function playerStrip() {
    const data = SW.game && SW.game.state && SW.game.state.data;
    if (!data || !data.player) return '';
    const p = SW.game.derived.player();
    return '<span class="ws-player" aria-label="Персонаж">' +
      '<span class="ws-avatar"><img src="' + UI.portrait(data.player) + '" alt="">' +
      '<span class="ws-lvl">' + p.level + '</span></span>' +
      '<span class="ws-bars">' +
      UI.bar(p.hp, p.hpMax, 'hp') + UI.bar(p.energy, p.energyMax, 'en') +
      '</span>' +
      '<span class="ws-credit">' + UI.icon('coin') + U.fmt(data.player.credits) + '</span>' +
      '</span>';
  }

  /* minimal: у каталога есть HUD и нижняя навигация, дублирующие «Каталог/Хаб». */
  function workshopBar(extra, minimal) {
    return '<nav class="ws-bar" aria-label="Мастерская">' +
      (minimal ? '' : '<button class="ws-btn" data-nav="catalog">' + UI.icon('left') + 'Каталог</button>' +
        '<button class="ws-btn" data-nav="home">' + UI.icon('home') + 'Хаб</button>') +
      '<span class="ws-spacer"></span>' + (minimal ? '' : playerStrip()) + (extra || '') + '</nav>';
  }

  function openRename(id) {
    const sword = id ? SW.workshop.save.find(id) : (SW.workshop.save.data && SW.workshop.save.data.draft);
    if (!sword) return;
    SW.ui.dialog({
      title: 'Имя меча',
      body: '<label class="rename-label" for="sword-name">Имя меча</label>' +
        '<input id="sword-name" class="rename-input" minlength="3" maxlength="20" value="' + U.esc(sword.name) + '" autocomplete="off">' +
        '<p class="field-hint">От 3 до 20 символов</p><p id="dlg-error" class="dlg-error" role="alert"></p>',
      focus: 'sword-name',
      actions: [
        {
          label: 'Сохранить', cls: 'primary', onClick: function () {
            const input = document.getElementById('sword-name');
            const name = input.value.trim();
            if (id) {
              const result = SW.workshop.save.rename(id, name);
              if (!result.ok) { SW.ui.dialog.error(result.reason); return false; }
              SW.ui.toast('Меч переименован.', 'success');
            } else {
              const validation = SW.workshop.save.validateName(name, sword.id);
              if (!validation.ok) { SW.ui.dialog.error(validation.reason); return false; }
              SW.workshop.save.updateDraft({ name: validation.name });
              SW.ui.toast('Имя обновлено.', 'success');
            }
            SW.router.rerender();
          }
        },
        { label: 'Отмена' }
      ]
    });
    const input = document.getElementById('sword-name');
    if (input) {
      input.addEventListener('keydown', function (event) {
        if (event.key === 'Enter') {
          event.preventDefault();
          const btn = document.querySelector('[data-dlg="0"]');
          if (btn) btn.click();
        }
      });
    }
  }

  /* ---------- Catalog ---------- */

  /* Компактная панель мастерской: уровень и иконки улучшенных помещений.
     Кнопки нет: навигация на экран улучшений — в ws-bar. */
  function workshopPanel(summary) {
    const owned = summary.entries.filter(function (entry) { return entry.level > 0; });
    return '<section class="ws-master" aria-label="Мастерская">' +
      '<span class="ws-master-level">' + UI.icon('hammer') + 'Мастерская: ур. ' + summary.master + '</span>' +
      (owned.length
        ? '<span class="ws-master-icons">' + owned.map(function (entry) {
          return '<i class="ws-up-icon" title="' + U.esc(entry.name) + ' — ур. ' + entry.level + '">' + UI.icon(entry.icon) + '</i>';
        }).join('') + '</span>'
        : '<span class="ws-master-icons muted">Помещения не улучшены</span>') +
      '</section>';
  }

  SW.router.add('catalog', {
    name: 'catalog', title: 'Каталог', className: 'app game-app workbench', shell: true,
    view: function () {
      const swords = SW.workshop.save.list();
      const totalPages = pages();
      catalogPage = Math.max(0, Math.min(catalogPage, totalPages - 1));
      let slots = '';
      for (let i = 0; i < SW.config.slotsPerPage; i++) {
        const sword = swords[catalogPage * SW.config.slotsPerPage + i];
        slots += '<article class="slot ' + (sword ? 'filled' : 'empty') + '" ' + (sword ? 'data-id="' + U.esc(sword.id) + '"' : '') + '>' +
          '<div class="slot-name">' +
          (sword ? UI.assetIcon(32, 'Переименовать ' + sword.name, 'rename', 'data-id="' + U.esc(sword.id) + '"') : '') +
          '<span>' + (sword ? U.esc(sword.name) : 'Пустой слот') + '</span>' +
          (sword ? SW.game.quality.badge(sword, true) : '') + '</div>' +
          '<div class="slot-frame">' + (sword ? SW.workshop.model.render(sword, { mini: true }) : '') + '</div>' +
          '<div class="slot-actions">' +
          (sword
            ? UI.assetIcon(31, 'Просмотреть ' + sword.name, 'view', 'data-id="' + U.esc(sword.id) + '"') + UI.assetIcon(29, 'Удалить ' + sword.name, 'delete', 'data-id="' + U.esc(sword.id) + '"')
            : UI.assetIcon(27, 'Создать меч в пустом слоте', 'new')) +
          '</div></article>';
      }
      const stats = swords.length ? SW.game.derived.sword(swords[swords.length - 1]) : null;
      const upSummary = SW.game.upgrades.summary();
      return workshopBar('<span class="ws-count">' + swords.length + ' / ' + SW.config.maxSwords + '</span>' +
        '<button class="ws-btn" data-nav="orders" title="Заказы мастерской">' + UI.icon('scroll') + 'Заказы</button>' +
        '<button class="ws-btn" data-nav="upgrades" title="Улучшения мастерской">' + UI.icon('gear') + 'Улучшения</button>' +
        '<button class="ws-btn accent" data-act="new">' + UI.icon('plus') + 'Новый меч</button>', true) +
        '<section class="catalog-panel"><h1 class="catalog-title">КАТАЛОГ КЛИНКОВ</h1><div class="slots">' + slots + '</div>' +
        '<nav class="pagination" aria-label="Страницы каталога">' +
        UI.assetIcon(33, 'Предыдущая страница', 'page-prev', catalogPage === 0 ? 'disabled' : '') +
        '<output>' + (catalogPage + 1) + '/' + totalPages + '</output>' +
        UI.assetIcon(26, 'Следующая страница', 'page-next', catalogPage === totalPages - 1 ? 'disabled' : '') +
        '</nav></section>' +
        workshopPanel(upSummary) +
        (stats ? '<div class="catalog-hint"><span class="catalog-hint-label">Последний клинок</span> урон ' + stats.damage + ' · крит ' + Math.round(stats.crit * 100) + '% · энергия ' + stats.energy + ' · качество: ' + U.esc(stats.qualityName) + '</div>' : '');
    },
    enter: function () {
      if (SW.audio) SW.audio.hum(false);
      S.watchGame();
    },
    leave: function () { S.unwatchGame(); },
    actions: {
      new: function () {
        const result = SW.workshop.save.startNew();
        if (!result.ok) {
          SW.ui.dialog({
            title: 'Каталог заполнен',
            body: '<p>Свободных слотов нет. Удалите ненужный меч или продайте его в инвентаре.</p>',
            actions: [{ label: 'Понятно' }]
          });
          return;
        }
        SW.router.navigate('constructor/1');
      },
      view: function (el) { SW.router.navigate('preview/' + el.dataset.id); },
      rename: function (el) { openRename(el.dataset.id); },
      delete: function (el) {
        const sword = SW.workshop.save.find(el.dataset.id);
        if (!sword) return;
        SW.ui.confirm('Удалить меч?', '«' + U.esc(sword.name) + '» будет удалён безвозвратно.', function () {
          SW.workshop.save.remove(el.dataset.id);
          SW.ui.toast('Меч удалён.', 'success');
          SW.router.rerender();
        }, 'Удалить', true);
      },
      'page-prev': function () { catalogPage--; SW.router.rerender(); },
      'page-next': function () { catalogPage++; SW.router.rerender(); }
    }
  });

  /* ---------- Constructor ---------- */

  function carousel(step) {
    const parts = SW.data.parts;
    const list = step === 1 ? parts.handles : step === 2 ? parts.emitters : parts.crystals;
    const prop = step === 1 ? 'handle' : step === 2 ? 'emitter' : 'crystal';
    const draft = SW.workshop.save.data.draft;
    const offset = SW.workshop.save.offsets[step] || 0;
    let cards = '';
    for (let i = 0; i < 4; i++) {
      const index = (offset + i) % list.length;
      const selected = draft[prop] === index;
      cards += '<button class="part-card ' + (selected ? 'selected' : '') + '" aria-label="' + U.esc(list[index].name) + '" aria-pressed="' + selected + '" data-act="part" data-index="' + index + '">' +
        SW.workshop.model.sprite(list[index], step === 3 ? 'tinted' : '') + '<span>' + U.esc(list[index].name) + '</span></button>';
    }
    return '<div class="parts-carousel">' +
      UI.assetIcon(33, 'Предыдущие детали', 'carousel-prev') +
      '<div class="part-cards" style="--hue:' + draft.hue + '">' + cards + '</div>' +
      UI.assetIcon(26, 'Следующие детали', 'carousel-next') +
      '</div>';
  }

  /* Панель «выбранная деталь»: реальные характеристики детали из js/data/parts.js.
     Только отображение — значения не меняются. */
  function statRows(pairs, max) {
    return '<div class="part-stats">' + pairs.map(function (p) {
      const ratio = Math.max(0, Math.min(1, p[1] / max));
      return '<div class="part-stat"><span>' + p[0] + '</span>' +
        '<i class="part-meter"><b style="width:' + Math.round(ratio * 100) + '%"></b></i>' +
        '<em>' + p[1] + '</em></div>';
    }).join('') + '</div>';
  }

  function partInfo(step, draft) {
    const parts = SW.data.parts;
    if (step === 4) {
      return '<aside class="editor-side" aria-label="Свойства">' +
        '<section class="side-block"><span class="eyebrow">Выбранная деталь</span>' +
        '<h3>Цвет клинка</h3>' +
        '<div class="color-swatch" style="--swatch:hsl(' + draft.hue + ' 100% 65%)"><i></i>' +
        '<span>Оттенок ' + draft.hue + '°</span></div>' +
        '<p class="side-note">Цвет задаёт форму и свечение клинка. Он не влияет на характеристики.</p>' +
        '</section>' + swordSummary(draft) + '</aside>';
    }
    if (step === 1) {
      const idx = draft.handle;
      const item = parts.handles[idx] || parts.handles[0];
      const st = parts.handleStats[idx] || parts.handleStats[0];
      return '<aside class="editor-side" aria-label="Свойства">' +
        '<section class="side-block"><span class="eyebrow">Рукоять</span>' +
        '<h3>' + U.esc(item.name) + '</h3>' +
        statRows([['Мощность', st.power], ['Стабильность', st.stability], ['Защита', st.defense],
          ['Скорость', st.speed], ['Энергия', st.energy]], 8) +
        '</section>' + swordSummary(draft) + '</aside>';
    }
    if (step === 2) {
      const idx = draft.emitter;
      const item = parts.emitters[idx] || parts.emitters[0];
      const st = parts.emitterStats[idx] || parts.emitterStats[0];
      return '<aside class="editor-side" aria-label="Свойства">' +
        '<section class="side-block"><span class="eyebrow">Эмиттер</span>' +
        '<h3>' + U.esc(item.name) + '</h3>' +
        statRows([['Мощность', st.power], ['Фокус', st.focus], ['Крит', st.crit],
          ['Пробивание', st.pierce], ['Энергия', st.energy]], 8) +
        '</section>' + swordSummary(draft) + '</aside>';
    }
    const idx = draft.crystal;
    const item = parts.crystals[idx] || parts.crystals[0];
    const st = parts.crystalStats[idx] || parts.crystalStats[0];
    return '<aside class="editor-side" aria-label="Свойства">' +
      '<section class="side-block"><span class="eyebrow">Кристалл</span>' +
      '<h3>' + U.esc(item.name) + '</h3>' +
      statRows([['Урон', st.damage], ['Скорость', st.speed], ['Крит', st.crit],
        ['Пробивание', st.pierce], ['Энергия', st.energy], ['Стабильность', st.stability]], 10) +
      '<p class="side-effect"><b>' + U.esc(st.effectName) + '</b>' + U.esc(st.desc) + '</p>' +
      '</section>' + swordSummary(draft) + '</aside>';
  }

  /* Итоговые характеристики меча и прогноз качества. */
  function swordSummary(draft) {
    const stats = SW.game.derived.sword(draft);
    if (!stats) return '';
    return '<section class="side-block side-summary">' +
      '<span class="eyebrow">Итоговый меч</span>' +
      '<div class="summary-grid">' +
      '<span>Урон<b>' + stats.damage + '</b></span>' +
      '<span>Скорость<b>' + stats.speed + '</b></span>' +
      '<span>Крит<b>' + Math.round(stats.crit * 100) + '%</b></span>' +
      '<span>Пробивание<b>' + Math.round(stats.pierce * 100) + '%</b></span>' +
      '<span>Энергия<b>' + stats.energy + '</b></span>' +
      '<span>Стабильность<b>' + stats.stability + '</b></span>' +
      '</div>' +
      SW.game.quality.forecastLine(draft) +
      '</section>';
  }

  function colorSlider(draft) {
    return '<div class="color-control"><label for="hue">Цвет кристалла и клинка</label>' +
      '<div class="range-frame color-range"><input id="hue" type="range" min="0" max="360" value="' + draft.hue + '" aria-label="Цвет кристалла и клинка"></div>' +
      '<output id="color-value" style="--swatch:hsl(' + draft.hue + ' 100% 65%)"><i></i><span>' + draft.hue + '°</span></output></div>';
  }

  SW.router.add('constructor/:step', {
    name: 'constructor', title: 'Конструктор', className: 'app game-app workbench', shell: false,
    view: function (ctx) {
      const step = Math.min(4, Math.max(1, Number(ctx.params.step) || 1));
      const data = SW.workshop.save.data;
      if (!data.draft) data.draft = SW.workshop.save.fresh();
      const draft = data.draft;
      const stats = SW.game.derived.sword(draft);

      return workshopBar('<button class="ws-btn" data-act="rename">' + UI.icon('grid') + U.esc(draft.name) + '</button>' +
        '<button class="ws-btn accent" data-act="save">' + UI.icon('check') + 'Сохранить</button>') +
        /* Имя меча показано кнопкой в ws-bar; .editor-name дублировал его
           и перекрывал сцену — удалён. */
        '<section class="work-area" aria-label="Собираемый меч">' + SW.workshop.model.render(draft, { stage: step }) + '</section>' +
        partInfo(step, draft) +
        '<section class="editor-bottom"><div class="module-row">' +
        '<nav class="modules" aria-label="Этапы сборки">' + ['Рукоять', 'Эмиттер', 'Кристалл', 'Цвет'].map(function (label, i) {
          return '<button data-act="step" data-step="' + (i + 1) + '" aria-label="' + (i + 1) + '. ' + label + '" ' + (step === i + 1 ? 'aria-current="step"' : '') + '>' + (i + 1) + '</button>';
        }).join('') + '</nav>' +
        '<h2>' + ['Рукоять', 'Эмиттер', 'Форма кристалла', 'Цвет клинка'][step - 1] + '</h2>' +
        '<button class="metal" data-act="assemble">Собрать меч</button></div>' +
        '<div class="parts-tray">' + (step === 4 ? colorSlider(draft) : carousel(step)) + '</div></section>';
    },
    enter: function () {
      if (SW.audio) SW.audio.hum(false);
      S.watchGame();
    },
    leave: function () { S.unwatchGame(); },
    onInput: function (event) {
      const el = event.target;
      if (el.id !== 'hue') return;
      const data = SW.workshop.save.data;
      if (!data.draft) return;
      data.draft.hue = Number(el.value);
      data.draft.dirty = true;
      SW.workshop.save.persist();
      document.querySelectorAll('.sword,.part-cards').forEach(function (node) {
        node.style.setProperty('--hue', el.value);
        node.style.setProperty('--blade', 'hsl(' + el.value + ' 100% 65%)');
      });
      const out = document.getElementById('color-value');
      if (out) {
        out.style.setProperty('--swatch', 'hsl(' + el.value + ' 100% 65%)');
        const span = out.querySelector('span');
        if (span) span.textContent = el.value + '°';
      }
    },
    actions: {
      step: function (el) { SW.router.navigate('constructor/' + el.dataset.step); },
      'carousel-next': function () {
        const step = Math.min(4, Math.max(1, Number(SW.router.params.step) || 1));
        const parts = SW.data.parts;
        const n = step === 1 ? parts.handles.length : step === 2 ? parts.emitters.length : parts.crystals.length;
        SW.workshop.save.offsets[step] = ((SW.workshop.save.offsets[step] || 0) + 1 + n) % n;
        SW.router.rerender();
      },
      'carousel-prev': function () {
        const step = Math.min(4, Math.max(1, Number(SW.router.params.step) || 1));
        const parts = SW.data.parts;
        const n = step === 1 ? parts.handles.length : step === 2 ? parts.emitters.length : parts.crystals.length;
        SW.workshop.save.offsets[step] = ((SW.workshop.save.offsets[step] || 0) - 1 + n) % n;
        SW.router.rerender();
      },
      part: function (el) {
        const step = Math.min(4, Math.max(1, Number(SW.router.params.step) || 1));
        const prop = step === 1 ? 'handle' : step === 2 ? 'emitter' : 'crystal';
        const patch = {};
        patch[prop] = Number(el.dataset.index);
        SW.workshop.save.updateDraft(patch);
        SW.router.rerender();
      },
      rename: function () { openRename(null); },
      assemble: function () { SW.router.navigate('preview/editor'); },
      save: function () {
        const draft = SW.workshop.save.data.draft;
        if (!draft) return;
        const result = SW.workshop.save.commit(draft);
        if (!result.ok) { SW.ui.toast(result.reason, 'danger', 3200); return; }
        SW.ui.toast('Меч сохранён!', 'success');
        SW.router.navigate('catalog');
      }
    }
  });

  /* ---------- Preview ---------- */

  function previewView(id) {
    const isEditor = !id || id === 'editor';
    const sword = isEditor ? (SW.workshop.save.data && SW.workshop.save.data.draft) : SW.workshop.save.find(id);
    if (!sword) return S.lockedPanel('Меч не найден', 'Возможно, он был удалён.', 'catalog');
    const stats = SW.game.derived.sword(sword);
    const mods = SW.game.modsFor(sword.id);
    const availableMods = SW.game.inventory.category('mod');

    return workshopBar('<button class="ws-btn" data-nav="catalog">' + UI.icon('bag') + 'Каталог</button>') +
      '<section class="preview-model ' + (previewLit ? 'energized' : '') + '" aria-label="Предпросмотр меча">' + SW.workshop.model.render(sword, { lit: previewLit }) + '</section>' +
      '<section class="preview-controls"><div class="preview-name"><span class="preview-sword-name">' + U.esc(sword.name) + '</span>' +
      SW.game.quality.badge(sword) +
      UI.assetIcon(32, 'Переименовать меч', 'rename', 'data-id="' + U.esc(sword.id || '') + '"') + '</div>' +
      '<div class="preview-buttons">' +
      '<button class="metal" data-act="power" aria-pressed="' + previewLit + '">' + (previewLit ? 'Выключить' : 'Включить') + '</button>' +
      (isEditor ? '<button class="metal" data-act="edit">Редактировать</button><button class="metal primary" data-act="save">Сохранить</button>'
        : '<button class="metal" data-act="edit" data-id="' + U.esc(sword.id) + '">Редактировать</button>') +
      '</div></section>' +
      '<aside class="preview-stats"><h3 class="preview-section-title">Боевые характеристики</h3>' +
      '<div class="stat-grid"><span>Урон <b>' + stats.damage + '</b></span><span>Скорость <b>' + stats.speed + '</b></span>' +
      '<span>Крит <b>' + Math.round(stats.crit * 100) + '%</b></span><span>Пробивание <b>' + Math.round(stats.pierce * 100) + '%</b></span>' +
      '<span>Энергия <b>' + stats.energy + '</b></span><span>Стабильность <b>' + stats.stability + '</b></span></div>' +
      '<div class="effect-line"><b>' + U.esc(stats.effectName) + '</b><small>' + U.esc(stats.effectDesc) + '</small></div>' +
      (isEditor ? SW.game.quality.forecastLine(sword) : '<div class="q-forecast"><small>Очки качества: ' + SW.game.quality.score(sword) + '/' + SW.game.quality.MAX + '</small></div>') +
      '<h4 class="preview-section-title">Модификации ' + mods.length + '/' + SW.game.derived.modSlots(sword) + '</h4>' +
      (mods.length ? '<div class="mod-list">' + mods.map(function (modId, index) {
        const item = SW.data.item(modId);
        return '<span class="mod-chip">' + U.esc(item ? item.name : modId) +
          (sword.id ? '<button class="mod-remove" type="button" data-act="remove-mod" data-id="' + U.esc(sword.id) +
            '" data-index="' + index + '" aria-label="Снять модификацию" title="Снять модификацию">' + UI.icon('close') + '</button>' : '') +
          '</span>';
      }).join('') + '</div>' : '<p class="muted">Модов нет. Соберите их в крафте или купите у инженера.</p>') +
      (sword.id && availableMods.length ? '<div class="mod-install"><select id="mod-pick">' + availableMods.map(function (entry) {
        const item = SW.data.item(entry.id);
        return '<option value="' + entry.id + '">' + U.esc(item.name) + ' ×' + entry.qty + '</option>';
      }).join('') + '</select><button class="metal" data-act="install-mod" data-id="' + U.esc(sword.id) + '">Установить</button></div>' : '') +
      '<div class="replace-parts" aria-label="Замена детали">' +
      '<span class="replace-label">Заменить деталь</span>' +
      [1, 2, 3].map(function (step) {
        return '<button class="metal small" data-act="replace" data-step="' + step + '" data-id="' + U.esc(sword.id || '') + '">' +
          ['Рукоять', 'Эмиттер', 'Кристалл'][step - 1] + '</button>';
      }).join('') + '</div>' +
      (sword.id ? '<button class="metal primary wide" data-act="equip" data-id="' + U.esc(sword.id) + '">Экипировать меч</button>' : '') +
      (sword.id ? '<button class="metal danger wide" data-act="dismantle" data-id="' + U.esc(sword.id) + '">Разобрать меч</button>' : '') +
      '</aside>';
  }

  const previewDef = {
    name: 'preview', title: 'Предпросмотр', className: 'app game-app workbench', shell: false,
    view: function (ctx) { return previewView(ctx.params.id); },
    enter: function () {
      S.watchGame();
    },
    leave: function () {
      S.unwatchGame();
      previewLit = false;
      if (SW.audio) SW.audio.hum(false);
    },
    actions: {
      power: function () {
        previewLit = !previewLit;
        if (SW.audio) SW.audio.hum(previewLit);
        SW.router.rerender();
      },
      edit: function (el) {
        const id = el.dataset.id;
        if (id) SW.workshop.save.edit(id);
        previewLit = false;
        if (SW.audio) SW.audio.hum(false);
        SW.router.navigate('constructor/1');
      },
      save: function () {
        const draft = SW.workshop.save.data.draft;
        if (!draft) return;
        const result = SW.workshop.save.commit(draft);
        if (!result.ok) { SW.ui.toast(result.reason, 'danger', 3200); return; }
        SW.ui.toast('Меч сохранён!', 'success');
        catalogPage = Math.floor(Math.max(0, SW.workshop.save.list().findIndex(function (s) { return s.id === result.sword.id; })) / SW.config.slotsPerPage);
        SW.router.navigate('catalog');
      },
      rename: function (el) { openRename(el.dataset.id || null); },
      replace: function (el) {
        /* Замена детали без пересборки (§8.2.2): конструктор на нужный шаг
           с уже выбранным мечом. */
        if (el.dataset.id) SW.workshop.save.edit(el.dataset.id);
        previewLit = false;
        if (SW.audio) SW.audio.hum(false);
        SW.router.navigate('constructor/' + (Number(el.dataset.step) || 1));
      },
      'remove-mod': function (el) {
        const index = Number(el.dataset.index);
        SW.ui.confirm('Снять модификацию?', 'Модификация вернётся в инвентарь, слот освободится.', function () {
          const result = SW.game.removeMod(el.dataset.id, index);
          if (!result.ok) { SW.ui.toast(result.reason, 'danger', 3200); return; }
          SW.ui.toast('Модификация снята.', 'success');
          SW.router.rerender();
        }, 'Снять', true);
      },
      dismantle: function (el) {
        S.dismantleDialog(el.dataset.id, function () {
          catalogPage = 0;
          SW.router.navigate('catalog');
        });
      },
      equip: function (el) {
        SW.game.inventory.equipSword(el.dataset.id);
        SW.router.rerender();
      },
      'install-mod': function (el) {
        const pick = document.getElementById('mod-pick');
        if (!pick) return;
        if (SW.game.addMod(el.dataset.id, pick.value)) {
          SW.ui.toast('Модификация установлена.', 'success');
          SW.router.rerender();
        }
      }
    }
  };

  SW.router.add('preview/editor', Object.assign({}, previewDef, { name: 'preview-editor' }));
  SW.router.add('preview/:id', Object.assign({}, previewDef, { name: 'preview-id' }));

  /* Guard against losing an unsaved draft. */
  SW.workshop.guard = function (next) {
    const data = SW.workshop.save.data;
    if (!data || !data.draft || !data.draft.dirty) return true;
    const path = SW.router.parse();
    const inEditor = path.indexOf('constructor') === 0 || path === 'preview/editor';
    if (!inEditor) return true;
    if (next.indexOf('constructor') === 0 || next === 'preview/editor') return true;

    SW.ui.dialog({
      title: 'Меч не сохранён',
      body: '<p>Текущий меч не сохранён. При выходе прогресс потеряется.</p>',
      actions: [
        {
          label: 'Сохранить и выйти', cls: 'primary', onClick: function () {
            const draft = data.draft;
            const result = SW.workshop.save.commit(draft);
            if (!result.ok) { SW.ui.dialog.error(result.reason); return false; }
            SW.router.navigate(next, { force: true });
          }
        },
        {
          label: 'Выйти', cls: 'danger', onClick: function () {
            data.draft = null;
            SW.workshop.save.persist();
            SW.router.navigate(next, { force: true });
          }
        },
        { label: 'Отмена' }
      ]
    });
    return false;
  };
})();
