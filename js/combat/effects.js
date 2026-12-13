'use strict';
/*
 * SABER WORKSHOP — visual effects for the real-time arena.
 * Fixed-size pools only: nothing here allocates during a fight, so long
 * sessions cannot leak or degrade.
 */
(function () {
  const SW = window.SW;
  const P = SW.combatPhysics;
  const fx = SW.combatEffects = SW.combatEffects || {};

  const MAX_SPARKS = 260;
  const MAX_RINGS = 12;
  const MAX_FLOATS = 24;
  const TRAIL_POINTS = 14;

  function makeSpark() {
    return { alive: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 2, hue: 190, hot: 0 };
  }

  function create(options) {
    options = options || {};
    const reduced = !!options.reduced;

    const sparks = [];
    const sparkCount = reduced ? 90 : MAX_SPARKS;
    for (let i = 0; i < sparkCount; i++) sparks.push(makeSpark());

    const rings = [];
    for (let i = 0; i < MAX_RINGS; i++) rings.push({ alive: false, x: 0, y: 0, r: 0, max: 1, life: 0, ttl: 1, hue: 190, width: 3 });

    const floats = [];
    for (let i = 0; i < MAX_FLOATS; i++) floats.push({ alive: false, x: 0, y: 0, text: '', life: 0, ttl: 1, kind: 'hit' });

    let sparkCursor = 0;
    let ringCursor = 0;
    let floatCursor = 0;

    const trailA = [];
    const trailB = [];
    for (let i = 0; i < TRAIL_POINTS; i++) {
      trailA.push({ x: 0, y: 0, t: 0 });
      trailB.push({ x: 0, y: 0, t: 0 });
    }
    let trailATick = 0;
    let trailBTick = 0;

    const shake = { power: 0, x: 0, y: 0, t: 0 };
    let flash = 0;

    function spawnSparks(x, y, count, hue, force) {
      const n = reduced ? Math.ceil(count * 0.45) : count;
      for (let i = 0; i < n; i++) {
        const s = sparks[sparkCursor];
        sparkCursor = (sparkCursor + 1) % sparks.length;
        const a = Math.random() * Math.PI * 2;
        const speed = (60 + Math.random() * 260) * (force || 1);
        s.alive = true;
        s.x = x;
        s.y = y;
        s.vx = Math.cos(a) * speed;
        s.vy = Math.sin(a) * speed - 40;
        s.max = 0.22 + Math.random() * 0.36;
        s.life = s.max;
        s.size = 1.4 + Math.random() * 2.2;
        s.hue = hue;
        s.hot = Math.random() < 0.5 ? 1 : 0;
      }
    }

    function spawnRing(x, y, hue, radius, ttl, width) {
      const r = rings[ringCursor];
      ringCursor = (ringCursor + 1) % rings.length;
      r.alive = true;
      r.x = x;
      r.y = y;
      r.r = 6;
      r.max = radius || 90;
      r.ttl = ttl || 0.4;
      r.life = r.ttl;
      r.hue = hue;
      r.width = width || 3;
    }

    function spawnFloat(x, y, text, kind) {
      const f = floats[floatCursor];
      floatCursor = (floatCursor + 1) % floats.length;
      f.alive = true;
      f.x = x;
      f.y = y;
      f.text = String(text);
      f.ttl = 0.9;
      f.life = f.ttl;
      f.kind = kind || 'hit';
    }

    function kick(power) {
      if (reduced) return;
      shake.power = Math.min(9, Math.max(shake.power, power));
      shake.t = 0;
    }

    function flashScreen(amount) {
      if (reduced) return;
      flash = Math.max(flash, amount);
    }

    function update(dt) {
      for (let i = 0; i < sparks.length; i++) {
        const s = sparks[i];
        if (!s.alive) continue;
        s.life -= dt;
        if (s.life <= 0) { s.alive = false; continue; }
        s.vy += 900 * dt;
        s.vx *= Math.pow(0.12, dt);
        s.x += s.vx * dt;
        s.y += s.vy * dt;
      }
      for (let i = 0; i < rings.length; i++) {
        const r = rings[i];
        if (!r.alive) continue;
        r.life -= dt;
        if (r.life <= 0) { r.alive = false; continue; }
        const t = 1 - r.life / r.ttl;
        r.r = 6 + (r.max - 6) * t;
      }
      for (let i = 0; i < floats.length; i++) {
        const f = floats[i];
        if (!f.alive) continue;
        f.life -= dt;
        if (f.life <= 0) { f.alive = false; continue; }
        f.y -= 46 * dt;
      }
      if (shake.power > 0) {
        shake.t += dt;
        const decay = Math.max(0, 1 - shake.t / 0.28);
        shake.power *= Math.pow(0.02, dt);
        if (decay <= 0 || shake.power < 0.3) { shake.power = 0; shake.x = 0; shake.y = 0; }
        else {
          shake.x = (Math.random() * 2 - 1) * shake.power * decay;
          shake.y = (Math.random() * 2 - 1) * shake.power * decay;
        }
      }
      if (flash > 0) flash = Math.max(0, flash - dt * 2.6);
    }

    function pushTrail(trail, tick, f) {
      const slot = trail[tick % TRAIL_POINTS];
      const tip = P.bladeTip(f);
      slot.x = tip.x;
      slot.y = tip.y;
      slot.t = 1;
    }

    function updateTrails(dt, player, enemy) {
      trailATick++;
      trailBTick++;
      if (player) pushTrail(trailA, trailATick, player);
      if (enemy) pushTrail(trailB, trailBTick, enemy);
      for (let i = 0; i < TRAIL_POINTS; i++) {
        if (trailA[i].t > 0) trailA[i].t = Math.max(0, trailA[i].t - dt * 4.5);
        if (trailB[i].t > 0) trailB[i].t = Math.max(0, trailB[i].t - dt * 4.5);
      }
    }

    /* ---------- Drawing ---------- */

    function drawTrail(ctx, trail, hue) {
      let prev = null;
      for (let i = 0; i < TRAIL_POINTS; i++) {
        const idx = (trailATick - i + TRAIL_POINTS * 2) % TRAIL_POINTS;
        const pt = trail === trailA ? trailA[idx] : trailB[(trailBTick - i + TRAIL_POINTS * 2) % TRAIL_POINTS];
        if (!pt || pt.t <= 0) { prev = null; continue; }
        if (prev) {
          ctx.strokeStyle = 'hsla(' + hue + ',100%,72%,' + (pt.t * 0.4).toFixed(3) + ')';
          ctx.lineWidth = 9 * pt.t + 1;
          ctx.beginPath();
          ctx.moveTo(prev.x, prev.y);
          ctx.lineTo(pt.x, pt.y);
          ctx.stroke();
        }
        prev = pt;
      }
    }

    function drawSparks(ctx) {
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < sparks.length; i++) {
        const s = sparks[i];
        if (!s.alive) continue;
        const a = Math.max(0, s.life / s.max);
        ctx.fillStyle = s.hot
          ? 'rgba(255,255,255,' + a.toFixed(3) + ')'
          : 'hsla(' + s.hue + ',100%,70%,' + a.toFixed(3) + ')';
        ctx.fillRect(s.x - s.size / 2, s.y - s.size / 2, s.size, s.size);
      }
      ctx.globalCompositeOperation = 'source-over';
    }

    function drawRings(ctx) {
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < rings.length; i++) {
        const r = rings[i];
        if (!r.alive) continue;
        const a = Math.max(0, r.life / r.ttl);
        ctx.strokeStyle = 'hsla(' + r.hue + ',100%,72%,' + (a * 0.75).toFixed(3) + ')';
        ctx.lineWidth = r.width * a + 0.6;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over';
    }

    function drawFloats(ctx) {
      ctx.textAlign = 'center';
      for (let i = 0; i < floats.length; i++) {
        const f = floats[i];
        if (!f.alive) continue;
        const a = Math.max(0, Math.min(1, f.life / f.ttl * 1.6));
        const size = f.kind === 'crit' ? 30 : f.kind === 'heal' ? 22 : 24;
        ctx.font = '700 ' + size + 'px Ithaca, monospace';
        ctx.globalAlpha = a;
        if (f.kind === 'crit') ctx.fillStyle = '#ffcf6b';
        else if (f.kind === 'heal') ctx.fillStyle = '#6cff9e';
        else if (f.kind === 'player') ctx.fillStyle = '#ff6b7d';
        else ctx.fillStyle = '#e8f2ff';
        ctx.fillText(f.text, f.x, f.y);
        ctx.globalAlpha = 1;
      }
      ctx.textAlign = 'left';
    }

    function drawFlash(ctx, w, h) {
      if (flash <= 0) return;
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(180,235,255,' + (flash * 0.22).toFixed(3) + ')';
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'source-over';
    }

    function clear() {
      for (let i = 0; i < sparks.length; i++) sparks[i].alive = false;
      for (let i = 0; i < rings.length; i++) rings[i].alive = false;
      for (let i = 0; i < floats.length; i++) floats[i].alive = false;
      for (let i = 0; i < TRAIL_POINTS; i++) { trailA[i].t = 0; trailB[i].t = 0; }
      shake.power = 0;
      shake.x = 0;
      shake.y = 0;
      flash = 0;
    }

    return {
      reduced: reduced,
      sparks: sparks,
      spawnSparks: spawnSparks,
      spawnRing: spawnRing,
      spawnFloat: spawnFloat,
      kick: kick,
      flashScreen: flashScreen,
      update: update,
      updateTrails: updateTrails,
      drawTrail: drawTrail,
      drawSparks: drawSparks,
      drawRings: drawRings,
      drawFloats: drawFloats,
      drawFlash: drawFlash,
      clear: clear,
      shake: shake,
      trailA: trailA,
      trailB: trailB
    };
  }

  fx.create = create;
  fx.MAX_SPARKS = MAX_SPARKS;
})();
