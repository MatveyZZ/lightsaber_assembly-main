'use strict';
/* Lightsaber parts. Indices and geometry are preserved from the original workshop. */
(function () {
  const SW = window.SW;
  SW.data = SW.data || {};

  const styles = ['steel', 'copper', 'neon', 'obsidian', 'frost'];

  const handles = ['Стальная', 'Медная', 'Неоновая', 'Обсидиановая', 'Ледяная'].map(function (name, i) {
    return { id: styles[i], name: name, src: 'assets/parts/handle-' + styles[i] + '-pixel.webp' };
  });

  const emitters = ['Стальной', 'Медный', 'Неоновый', 'Обсидиановый', 'Ледяной'].map(function (name, i) {
    return { id: styles[i], name: name, src: 'assets/parts/emitter-' + styles[i] + '-pixel.webp' };
  });

  const crystals = ['Алмаз', 'Призма', 'Игла', 'Кварц', 'Ромб', 'Двойной', 'Классический'].map(function (name, i) {
    return { id: ['diamond', 'prism', 'needle', 'quartz', 'rhombus', 'twin', 'classic'][i], name: name, src: 'assets/parts/part-' + (i + 8) + '.webp' };
  });

  const handleGeometry = [
    { w: 360, h: 113.778, axis: 0.535, port: 64 },
    { w: 360, h: 133.02, axis: 0.5294811320754716, port: 64 },
    { w: 360, h: 148.634, axis: 0.508235294117647, port: 64 },
    { w: 360, h: 123.964, axis: 0.49883720930232556, port: 64 },
    { w: 360, h: 120.651, axis: 0.5456852791878173, port: 64 }
  ];

  const emitterGeometry = [
    { w: 230, h: 99.965, axis: 0.5198300283286119, port: 64 },
    { w: 230, h: 121.263, axis: 0.5291666666666667, port: 64 },
    { w: 230, h: 121.532, axis: 0.5168067226890757, port: 64 },
    { w: 230, h: 97.7, axis: 0.5189873417721519, port: 64 },
    { w: 230, h: 113.398, axis: 0.5273972602739726, port: 64 }
  ];

  const nozzleGeometry = [
    { inset: 3, y: -1.558, opening: 56 },
    { inset: 3, y: -3.2, opening: 56 },
    { inset: 3, y: -1.362, opening: 56 },
    { inset: 3, y: -1.855, opening: 56 },
    { inset: 3, y: -0.621, opening: 56 }
  ];

  const handleStats = [
    { power: 2, stability: 6, defense: 5, speed: 5, energy: 5 },
    { power: 3, stability: 4, defense: 4, speed: 6, energy: 5 },
    { power: 2, stability: 3, defense: 3, speed: 8, energy: 7 },
    { power: 5, stability: 5, defense: 6, speed: 3, energy: 4 },
    { power: 3, stability: 8, defense: 5, speed: 5, energy: 6 }
  ];

  const emitterStats = [
    { power: 3, focus: 5, crit: 4, pierce: 4, energy: 5 },
    { power: 4, focus: 4, crit: 5, pierce: 5, energy: 4 },
    { power: 2, focus: 7, crit: 6, pierce: 6, energy: 7 },
    { power: 6, focus: 5, crit: 5, pierce: 3, energy: 3 },
    { power: 3, focus: 6, crit: 4, pierce: 4, energy: 6 }
  ];

  const crystalStats = [
    { damage: 6, speed: 5, crit: 8, pierce: 5, energy: 5, stability: 6, effect: 'focus', effectName: 'Грань ясности', desc: '+8% к шансу критического удара.' },
    { damage: 5, speed: 5, crit: 5, pierce: 9, energy: 5, stability: 5, effect: 'pierce', effectName: 'Призматический прокол', desc: 'Игнорирует 25% защиты цели.' },
    { damage: 3, speed: 10, crit: 7, pierce: 6, energy: 3, stability: 4, effect: 'fast', effectName: 'Игольный выпад', desc: '+20% скорости и шанс повторного удара.' },
    { damage: 5, speed: 5, crit: 4, pierce: 4, energy: 8, stability: 9, effect: 'stable', effectName: 'Резонанс кварца', desc: 'Расход энергии снижен на 25%.' },
    { damage: 9, speed: 3, crit: 6, pierce: 6, energy: 6, stability: 5, effect: 'heavy', effectName: 'Ромбовый удар', desc: '+25% урона, но -10% скорости.' },
    { damage: 7, speed: 6, crit: 5, pierce: 4, energy: 8, stability: 4, effect: 'double', effectName: 'Двойной клинок', desc: 'Два луча: шанс двойного удара.' },
    { damage: 5, speed: 6, crit: 5, pierce: 5, energy: 5, stability: 8, effect: 'balanced', effectName: 'Классическая форма', desc: '+10% стабильности и урона.' }
  ];

  SW.data.parts = {
    handles: handles,
    emitters: emitters,
    crystals: crystals,
    handleGeometry: handleGeometry,
    emitterGeometry: emitterGeometry,
    nozzleGeometry: nozzleGeometry,
    handleStats: handleStats,
    emitterStats: emitterStats,
    crystalStats: crystalStats
  };
})();
