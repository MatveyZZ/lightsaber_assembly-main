'use strict';
/* Preserved lightsaber geometry and rendering. Values must not drift. */
(function () {
  const SW = window.SW;
  const U = SW.util;

  function sprite(part, cls) {
    return '<img class="' + (cls || '') + '" src="' + U.esc(part.display || part.src) + '" alt="' + U.esc(part.name) + '" draggable="false">';
  }

  function beamProfile(crystal, nozzle, length, second) {
    const lo = 50 - nozzle.opening / 110 * 50;
    const hi = 100 - lo;
    const profiles = [
      [[0, lo], [65, lo - 3], [82, lo + 1], [100, 50], [82, hi - 1], [65, hi + 3], [0, hi]],
      [[0, lo], [95, lo], [100, lo + 10], [100, hi - 10], [95, hi], [0, hi]],
      [[0, lo], [28, lo], [100, 50], [28, hi], [0, hi]],
      [[0, lo], [12, 32], [83, 32], [100, 50], [83, 68], [12, 68], [0, hi]],
      [[0, lo], [20, lo], [62, 12], [100, 50], [62, 88], [20, hi], [0, hi]],
      [[0, lo], [91, lo], [100, lo + 11], [91, 47], [0, 47]],
      [[0, lo], [98.5, lo], [99.5, lo + 6], [100, lo + 16], [100, hi - 16], [99.5, hi - 6], [98.5, hi], [0, hi]]
    ];
    let points = profiles[crystal] || profiles[0];
    if (crystal === 5 && second) points = points.map(function (p) { return [p[0], 100 - p[1]]; });
    return 'top:0;height:100%;transform:none;clip-path:polygon(' + points.map(function (p) { return p[0] + '% ' + p[1] + '%'; }).join(',') + ')';
  }

  SW.workshop = SW.workshop || {};
  const model = SW.workshop.model = SW.workshop.model || {};

  model.sprite = sprite;
  model.beamProfile = beamProfile;

  model.render = function (sword, options) {
    options = options || {};
    const parts = SW.data.parts;
    const explodedOption = !!options.exploded;
    const lit = !!options.lit;
    const mini = !!options.mini;
    const stage = options.stage || 0;
    const exploded = stage ? stage >= 3 : explodedOption;

    const hi = parts.handles[sword.handle] ? sword.handle : 0;
    const ei = parts.emitters[sword.emitter] ? sword.emitter : 0;
    const h = parts.handles[hi];
    const e = parts.emitters[ei];
    const c = parts.crystals[sword.crystal] || parts.crystals[0];
    const hg = parts.handleGeometry[hi];
    const eg = parts.emitterGeometry[ei];
    const nozzle = parts.nozzleGeometry[ei];

    const gap = exploded ? 200 : -8;
    const bladeLength = (!stage && !exploded && !mini) ? 1000 : 0;
    const total = stage ? hg.w + 200 + eg.w : hg.w + gap + eg.w + bladeLength;
    const axis = 125;
    const canvasH = 260;
    const showEmitter = stage !== 1;
    const origin = stage === 1 ? (total - hg.w) / 2 : stage === 2 ? (total - hg.w - gap - eg.w) / 2 : 0;

    function place(x, y, w, hh) {
      return 'left:' + (x / total * 100) + '%;top:' + (y / canvasH * 100) + '%;width:' + (w / total * 100) + '%;height:' + (hh / canvasH * 100) + '%';
    }

    const neck = (exploded || !showEmitter) ? '' : '<div class="coupler" style="' + place(origin + hg.w - 9, axis - 32, 10, 64) + '" aria-hidden="true"></div>';

    const hue = U.int(sword.hue, 0, 360);
    return '<div class="sword assembly ' + (exploded ? 'exploded' : '') + ' ' + (lit ? 'lit' : '') + ' ' + (mini ? 'mini' : '') + '" style="--hue:' + hue + ';--blade:hsl(' + hue + ' 100% 65%);aspect-ratio:' + total + '/' + canvasH + '" aria-label="' + U.esc(sword.name) + ': ' + U.esc(h.name) + ', ' + U.esc(e.name) + ', ' + U.esc(c.name) + '">' +
      '<div class="sword-handle" style="' + place(origin, axis - hg.h * hg.axis, hg.w, hg.h) + '">' + sprite(h) + '</div>' +
      (exploded ? '<div class="sword-crystal" style="' + place(hg.w + (gap - 152) / 2, axis - 38, 152, 76) + '">' + sprite(c) + '</div>' : '') +
      (showEmitter ? '<div class="sword-emitter emitter-' + ei + '" style="' + place(origin + hg.w + gap, axis - eg.h * eg.axis, eg.w, eg.h) + '">' + sprite(e) + '</div>' : '') +
      neck +
      '<div class="blade nozzle-' + ei + ' blade-shape-' + sword.crystal + '" data-crystal="' + sword.crystal + '" style="' + place(hg.w + gap + eg.w - nozzle.inset, axis + nozzle.y - 55, bladeLength + nozzle.inset, 110) + '">' +
      '<i class="blade-aura"></i><i class="blade-root"></i>' +
      '<span class="beam beam-one" style="' + beamProfile(sword.crystal, nozzle, bladeLength + nozzle.inset) + '"><i class="energy-packet"></i><i class="energy-thread"></i></span>' +
      (sword.crystal === 5 ? '<span class="beam beam-two" style="' + beamProfile(sword.crystal, nozzle, bladeLength + nozzle.inset, true) + '"><i class="energy-packet"></i><i class="energy-thread"></i></span>' : '') +
      '<svg class="electric-arc arc-top" viewBox="0 0 120 30" aria-hidden="true"><path d="M2 23 L23 17 L34 21 L48 7 L60 14 L79 10 L91 20 L118 24"/></svg>' +
      '<svg class="electric-arc arc-bottom" viewBox="0 0 120 30" aria-hidden="true"><path d="M2 7 L21 14 L37 9 L55 24 L67 16 L81 20 L99 9 L118 5"/></svg>' +
      '</div></div>';
  };
})();
