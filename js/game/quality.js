'use strict';
/* Качество изготовления мечей (STAGE-2-PLAN §6.2.2).
   Одна функция расчёта используется и для прогноза, и для итога. */
(function () {
  const SW = window.SW;
  const U = SW.util;

  const quality = SW.game.quality = {};

  const TIERS = SW.data.workshop.QUALITY;
  const PARTS = SW.data.workshop.PART_SCORE;

  quality.MAX = 87;
  quality.TIERS = TIERS;
  quality.QUALITY = TIERS;

  quality.partScore = function (sword) {
    if (!sword) return 0;
    const h = PARTS.handle[U.int(sword.handle, 0, 4)] || 0;
    const e = PARTS.emitter[U.int(sword.emitter, 0, 4)] || 0;
    const c = PARTS.crystal[U.int(sword.crystal, 0, 6)] || 0;
    return h + e + c;
  };

  function benchLevel() {
    return SW.game.upgrades ? SW.game.upgrades.value('bench') : 0;
  }

  function toolCraft() {
    const tool = SW.game.derived.tool();
    return tool && tool.stats && typeof tool.stats.craft === 'number' ? tool.stats.craft : 0;
  }

  /* Сумма очков качества по текущим деталям, навыкам, инструменту,
     верстаку и сохранённому броску меча. */
  quality.score = function (sword) {
    if (!sword) return 0;
    const score = quality.partScore(sword)
      + (SW.game.derived.skillRank('artificer') || 0) * 8
      + (SW.game.derived.skillRank('crystal-lore') || 0) * 5
      + toolCraft() * 0.5
      + benchLevel()
      + U.int(sword.qualityRoll, 0, 9);
    return Math.max(0, Math.min(quality.MAX, Math.round(score)));
  };

  quality.tierOf = function (score) {
    let found = TIERS[0];
    TIERS.forEach(function (tier) {
      if (score >= tier.min) found = tier;
    });
    return found;
  };

  quality.tier = function (sword) {
    const tierId = sword && typeof sword.quality === 'number' ? sword.quality : 0;
    return TIERS[U.int(tierId, 0, TIERS.length - 1)] || TIERS[0];
  };

  /* Прогноз для черновика или меча: та же функция, что и итог (§4.13.4). */
  quality.forecast = function (sword) {
    const score = quality.score(sword);
    const tier = quality.tierOf(score);
    return {
      score: score,
      tier: tier,
      changed: !!(sword && typeof sword.quality === 'number' && sword.quality !== TIERS.indexOf(tier)),
      downgrade: !!(sword && typeof sword.quality === 'number' && TIERS.indexOf(tier) < sword.quality)
    };
  };

  /* Записывает ступень в меч. Бросок уже должен быть в мече. */
  quality.apply = function (sword) {
    if (!sword) return null;
    const tier = quality.tierOf(quality.score(sword));
    sword.quality = TIERS.indexOf(tier);
    return tier;
  };

  quality.roll = function () {
    return U.rand(0, 9);
  };

  /* Совместимость деталей (§4.4, [решение D4-A]). Правила пустые в этапе 2 —
     функция возвращает { ok: true, notes: [] } для всех комбинаций и не
     ограничивает существующие сборки. */
  quality.compatibility = function (cat, index, sword) {
    const notes = [];
    (SW.data.workshop.COMPAT_RULES || []).forEach(function (rule) {
      if (!rule || rule.cat !== cat) return;
      if (rule.index != null && rule.index !== index) return;
      if (rule.when && sword && !rule.when(sword)) return;
      notes.push(rule.note || 'Деталь несовместима с текущим мечом.');
    });
    return { ok: notes.length === 0, notes: notes };
  };

  /* Бейдж ступени для каталога, предпросмотра и инвентаря. */
  quality.badge = function (sword, compact) {
    const tier = quality.tier(sword);
    const label = tier.name;
    return '<span class="q-badge q-' + tier.id + (compact ? ' q-compact' : '') + '" title="Качество: ' + U.esc(label) + '">' +
      '<i aria-hidden="true"></i>' + U.esc(compact ? label.slice(0, 1) : label) + '</span>';
  };

  /* Строка прогноза в конструкторе и предпросмотре. */
  quality.forecastLine = function (sword) {
    const info = quality.forecast(sword);
    const previous = sword && typeof sword.quality === 'number' ? TIERS[sword.quality] : null;
    const note = previous && previous.id !== info.tier.id
      ? ' (было: ' + previous.name + ')'
      : previous ? ' (без изменений)' : '';
    return '<div class="q-forecast ' + (info.downgrade ? 'q-down' : '') + '">' +
      'Качество после сохранения: <b class="q-' + info.tier.id + '">' + info.tier.name + '</b>' +
      '<small>' + note + ' · очки ' + info.score + '/' + quality.MAX + '</small></div>';
  };
})();
