'use strict';
/*
 * SABER WORKSHOP — physics core for real-time combat.
 * Pure math, no DOM. The arena is a fixed 960x540 virtual grid; rendering
 * scales it to the canvas, so results never depend on the window size.
 */
(function () {
  const SW = window.SW;
  const physics = SW.combatPhysics = SW.combatPhysics || {};

  const ARENA_W = 960;
  const ARENA_H = 540;
  const GROUND_Y = 452;
  const BLADE_LEN = 236;
  const BLADE_R = 7;
  const BODY_R = 30;
  const TAU = Math.PI * 2;

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function len(x, y) { return Math.sqrt(x * x + y * y); }

  function normalize(x, y) {
    const l = len(x, y);
    if (l < 1e-9) return { x: 0, y: 0 };
    return { x: x / l, y: y / l };
  }

  function angleDelta(from, to) {
    let d = (to - from) % TAU;
    if (d > Math.PI) d -= TAU;
    if (d < -Math.PI) d += TAU;
    return d;
  }

  /* Shortest signed rotation from one angle to another. */
  function angleTo(from, to) { return angleDelta(from, to); }

  /*
   * Blade handling parameters derived from RPG stats. Equipment and skills
   * change how the saber *feels*, not only the damage number.
   */
  function makeParams(opts) {
    opts = opts || {};
    const speed = Number(opts.speed) || 10;
    const agility = Number(opts.agility) || 5;
    const stability = Number(opts.stability) || 50;
    const strength = Number(opts.strength) || 5;

    return {
      handSpring: 96 + agility * 3.0 + speed * 1.0,
      handDamping: 0.96,
      maxHandSpeed: 1050 + agility * 9 + speed * 4,
      maxHandAccel: 24000 + agility * 320,
      angleSpring: 130 + agility * 4.2 + speed * 1.2,
      angleDamping: 0.94,
      maxAngVel: 7.4 + agility * 0.05 + speed * 0.02,
      mass: 1 + stability / 150 + strength * 0.012,
      bladeLen: BLADE_LEN,
      bladeR: BLADE_R,
      bodyR: BODY_R,
      restitution: 0.46,
      minHitSpeed: 430,
      hitCooldown: 0.34,
      invuln: 0.34,
      clashLock: 0.09,
      parryWindow: 0.18,
      parryCone: 1.15
    };
  }

  function createFighter(opts) {
    opts = opts || {};
    const side = opts.side > 0 ? 1 : -1;
    const x = opts.x != null ? opts.x : (side > 0 ? 300 : 660);
    const params = opts.params || makeParams();
    const handX = x + side * 40;
    const handY = GROUND_Y - 100;
    const guard = side > 0 ? -0.62 : Math.PI + 0.62;

    return {
      id: opts.id || (side > 0 ? 'player' : 'enemy'),
      side: side,
      x: x,
      y: GROUND_Y,
      vx: 0,
      hp: opts.hp || 100,
      hpMax: opts.hpMax || 100,
      energy: opts.energy || 100,
      energyMax: opts.energyMax || 100,
      energyRegen: opts.energyRegen || 6,
      hand: { x: handX, y: handY, vx: 0, vy: 0 },
      target: { x: handX, y: handY },
      angle: guard,
      angVel: 0,
      targetAngle: guard,
      guardAngle: guard,
      bladeLen: params.bladeLen,
      bladeR: params.bladeR,
      bodyR: params.bodyR,
      mass: params.mass,
      inertia: params.mass * params.bladeLen * params.bladeLen / 3,
      params: params,
      stance: 'idle',
      stanceT: 0,
      blocking: false,
      hitCooldown: 0,
      invuln: 0,
      stagger: 0,
      clashLock: 0,
      swingPhase: 'none',
      swingT: 0,
      swingPower: 0,
      swingKind: null,
      hitFlash: 0,
      chargeFlash: 0,
      barrier: 0,
      poison: 0,
      statuses: {},
      cooldowns: {},
      dead: false,
      lastHitAt: -99
    };
  }

  function bladeBase(f) { return { x: f.hand.x, y: f.hand.y }; }

  function bladeTip(f) {
    return {
      x: f.hand.x + Math.cos(f.angle) * f.bladeLen,
      y: f.hand.y + Math.sin(f.angle) * f.bladeLen
    };
  }

  /* Velocity of a point rigidly attached to the rotating blade. */
  function pointVelocity(f, rx, ry) {
    return {
      x: f.hand.vx - f.angVel * ry,
      y: f.hand.vy + f.angVel * rx
    };
  }

  function tipVelocity(f) {
    return pointVelocity(f, Math.cos(f.angle) * f.bladeLen, Math.sin(f.angle) * f.bladeLen);
  }

  function tipSpeed(f) {
    const v = tipVelocity(f);
    return len(v.x, v.y);
  }

  /* Torso as a vertical capsule. */
  function bodySegment(f) {
    return { ax: f.x, ay: f.y - 108, bx: f.x, by: f.y - 10, r: f.bodyR };
  }

  function headCenter(f) {
    return { x: f.x, y: f.y - 132, r: f.bodyR * 0.62 };
  }

  /* Closest parameters between two segments. */
  function segSegParams(p1, p2, q1, q2) {
    const d1x = p2.x - p1.x, d1y = p2.y - p1.y;
    const d2x = q2.x - q1.x, d2y = q2.y - q1.y;
    const rx = p1.x - q1.x, ry = p1.y - q1.y;
    const a = d1x * d1x + d1y * d1y;
    const e = d2x * d2x + d2y * d2y;
    const f = d2x * rx + d2y * ry;
    const EPS = 1e-9;
    let s, t;

    if (a <= EPS && e <= EPS) { s = 0; t = 0; }
    else if (a <= EPS) { s = 0; t = clamp(f / e, 0, 1); }
    else {
      const c = d1x * rx + d1y * ry;
      if (e <= EPS) { t = 0; s = clamp(-c / a, 0, 1); }
      else {
        const b = d1x * d2x + d1y * d2y;
        const denom = a * e - b * b;
        s = denom !== 0 ? clamp((b * f - c * e) / denom, 0, 1) : 0;
        t = (b * s + f) / e;
        if (t < 0) { t = 0; s = clamp(-c / a, 0, 1); }
        else if (t > 1) { t = 1; s = clamp((b - c) / a, 0, 1); }
      }
    }
    return { s: s, t: t };
  }

  function segSegClosest(p1, p2, q1, q2) {
    const st = segSegParams(p1, p2, q1, q2);
    const p = { x: p1.x + (p2.x - p1.x) * st.s, y: p1.y + (p2.y - p1.y) * st.s };
    const q = { x: q1.x + (q2.x - q1.x) * st.t, y: q1.y + (q2.y - q1.y) * st.t };
    return { p: p, q: q, dist: len(p.x - q.x, p.y - q.y) };
  }

  function segSegIntersect(p1, p2, q1, q2) {
    const d1x = p2.x - p1.x, d1y = p2.y - p1.y;
    const d2x = q2.x - q1.x, d2y = q2.y - q1.y;
    const denom = d1x * d2y - d1y * d2x;
    if (Math.abs(denom) < 1e-9) return false;
    const rx = q1.x - p1.x, ry = q1.y - p1.y;
    const s = (rx * d2y - ry * d2x) / denom;
    const t = (rx * d1y - ry * d1x) / denom;
    return s >= 0 && s <= 1 && t >= 0 && t <= 1;
  }

  function pointSegDist(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay;
    const l2 = dx * dx + dy * dy;
    const t = l2 > 1e-9 ? clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1) : 0;
    return len(px - (ax + dx * t), py - (ay + dy * t));
  }

  /* Blade segment against a fighter torso capsule. */
  function bladeHitsBody(attacker, target) {
    if (!attacker || !target || target.dead) return null;
    if (target.invuln > 0) return null;
    const base = bladeBase(attacker);
    const tip = bladeTip(attacker);
    const body = bodySegment(target);
    const dx = tip.x - base.x, dy = tip.y - base.y;
    const l2 = dx * dx + dy * dy;
    const t = l2 > 1e-9 ? clamp(((body.ax - base.x) * dx + (body.ay - base.y) * dy) / l2, 0, 1) : 0;
    const cx = base.x + dx * t, cy = base.y + dy * t;
    const d = len(cx - body.ax, cy - body.ay);
    const reach = body.r + attacker.bladeR;
    if (d > reach) return null;
    return { x: cx, y: cy, depth: reach - d };
  }

  /* Blade against blade. Returns contact info or null. */
  function bladesContact(a, b) {
    const reach = a.bladeR + b.bladeR;
    const a1 = bladeBase(a), a2 = bladeTip(a);
    const b1 = bladeBase(b), b2 = bladeTip(b);

    if (Math.min(a1.x, a2.x) - reach > Math.max(b1.x, b2.x) + reach) return null;
    if (Math.min(b1.x, b2.x) - reach > Math.max(a1.x, a2.x) + reach) return null;

    let near = segSegClosest(a1, a2, b1, b2);
    if (near.dist > reach) {
      /* Tunneling fallback: the segments crossed but endpoints are apart. */
      if (!segSegIntersect(a1, a2, b1, b2)) return null;
      const mid = { x: (near.p.x + near.q.x) / 2, y: (near.p.y + near.q.y) / 2 };
      near = { p: mid, q: mid, dist: 0 };
    }

    let nx, ny;
    if (near.dist > 1e-4) {
      nx = (near.p.x - near.q.x) / near.dist;
      ny = (near.p.y - near.q.y) / near.dist;
    } else {
      /*
       * Overlapping blades: pick the separation axis along which the blades
       * actually move relative to each other, otherwise a crossed clash would
       * look (and feel) like a weak touch.
       */
      const adx = a2.x - a1.x, ady = a2.y - a1.y;
      const bdx = b2.x - b1.x, bdy = b2.y - b1.y;
      const nA = normalize(-ady, adx);
      const nB = normalize(-bdx, bdy);
      const px = (near.p.x + near.q.x) / 2, py = (near.p.y + near.q.y) / 2;
      const va = pointVelocity(a, px - a.hand.x, py - a.hand.y);
      const vb = pointVelocity(b, px - b.hand.x, py - b.hand.y);
      const rvx = va.x - vb.x, rvy = va.y - vb.y;
      const dA = Math.abs(rvx * nA.x + rvy * nA.y);
      const dB = Math.abs(rvx * nB.x + rvy * nB.y);
      const pick = dA >= dB ? nA : nB;
      nx = pick.x; ny = pick.y;
      if ((b.hand.x - a.hand.x) * nx + (b.hand.y - a.hand.y) * ny > 0) { nx = -nx; ny = -ny; }
    }

    return {
      point: { x: near.p.x, y: near.p.y },
      normal: { x: nx, y: ny },
      penetration: reach - near.dist
    };
  }

  /* Impulse along the contact normal, including rotational response. */
  function applyClashImpulse(a, b, contact, restitution, closingOverride) {
    const n = contact.normal;
    const rax = contact.point.x - a.hand.x, ray = contact.point.y - a.hand.y;
    const rbx = contact.point.x - b.hand.x, rby = contact.point.y - b.hand.y;

    const va = pointVelocity(a, rax, ray);
    const vb = pointVelocity(b, rbx, rby);
    const vn = (va.x - vb.x) * n.x + (va.y - vb.y) * n.y;
    const closing = closingOverride != null ? closingOverride : vn;

    const crA = rax * n.y - ray * n.x;
    const crB = rbx * n.y - rby * n.x;
    const denom = 1 / a.mass + 1 / b.mass + (crA * crA) / a.inertia + (crB * crB) / b.inertia;
    if (denom <= 1e-9) return 0;

    let j = 0;
    if (closing < 0) j = -(1 + restitution) * closing / denom;
    if (j <= 0) return 0;

    a.hand.vx += (j * n.x) / a.mass;
    a.hand.vy += (j * n.y) / a.mass;
    a.angVel += (rax * (j * n.y) - ray * (j * n.x)) / a.inertia;

    b.hand.vx -= (j * n.x) / b.mass;
    b.hand.vy -= (j * n.y) / b.mass;
    b.angVel -= (rbx * (j * n.y) - rby * (j * n.x)) / b.inertia;

    clampFighter(a);
    clampFighter(b);
    return j;
  }

  /* Positional correction so blades never stay stuck inside each other. */
  function separateBlades(a, b, contact) {
    const n = contact.normal;
    const push = contact.penetration * 0.8;
    const total = a.mass + b.mass;
    if (total <= 1e-9) return;
    const wa = b.mass / total;
    const wb = a.mass / total;
    a.hand.x += n.x * push * wa;
    a.hand.y += n.y * push * wa;
    b.hand.x -= n.x * push * wb;
    b.hand.y -= n.y * push * wb;
    clampFighter(a);
    clampFighter(b);
  }

  function clampFighter(f) {
    const p = f.params;
    const sp = len(f.hand.vx, f.hand.vy);
    if (sp > p.maxHandSpeed) {
      const k = p.maxHandSpeed / sp;
      f.hand.vx *= k;
      f.hand.vy *= k;
    }
    const maxSpin = p.maxAngVel * 1.7;
    f.angVel = clamp(f.angVel, -maxSpin, maxSpin);
    f.hand.x = clamp(f.hand.x, 30, ARENA_W - 30);
    f.hand.y = clamp(f.hand.y, 70, ARENA_H - 24);
  }

  /* Critically damped spring: the hand lags the pointer, which is the inertia. */
  function stepHand(f, dt) {
    const p = f.params;
    const dx = f.target.x - f.hand.x;
    const dy = f.target.y - f.hand.y;
    const k = p.handSpring;
    const c = 2 * Math.sqrt(k) * p.handDamping;

    let ax = k * dx - c * f.hand.vx;
    let ay = k * dy - c * f.hand.vy;
    const am = len(ax, ay);
    if (am > p.maxHandAccel) {
      const s = p.maxHandAccel / am;
      ax *= s;
      ay *= s;
    }

    f.hand.vx += ax * dt;
    f.hand.vy += ay * dt;
    f.hand.x += f.hand.vx * dt;
    f.hand.y += f.hand.vy * dt;
    clampFighter(f);
  }

  function stepAngle(f, dt) {
    const p = f.params;
    const d = angleDelta(f.angle, f.targetAngle);
    const k = p.angleSpring;
    const c = 2 * Math.sqrt(k) * p.angleDamping;
    f.angVel += (k * d - c * f.angVel) * dt;
    f.angle += f.angVel * dt;
    if (f.angle > Math.PI * 6 || f.angle < -Math.PI * 6) f.angle %= TAU;
  }

  /*
   * Full blade-vs-blade resolution with substeps.
   * Returns the strongest clash of this frame or null.
   */
  function resolveClash(a, b, dt) {
    const maxSpeed = Math.max(tipSpeed(a), tipSpeed(b));
    const minR = Math.min(a.bladeR, b.bladeR);
    const substeps = clamp(Math.ceil((maxSpeed * dt) / (minR * 1.5)), 1, 8);
    const h = dt / substeps;
    let best = null;

    for (let i = 0; i < substeps; i++) {
      const contact = bladesContact(a, b);
      if (!contact) continue;

      let power = 0;
      if (a.clashLock <= 0 && b.clashLock <= 0) {
        const rax = contact.point.x - a.hand.x, ray = contact.point.y - a.hand.y;
        const rbx = contact.point.x - b.hand.x, rby = contact.point.y - b.hand.y;
        const va = pointVelocity(a, rax, ray);
        const vb = pointVelocity(b, rbx, rby);
        const rvx = va.x - vb.x, rvy = va.y - vb.y;
        const relSpeed = len(rvx, rvy);
        const vn = rvx * contact.normal.x + rvy * contact.normal.y;
        /*
         * Game-facing clash power is the relative speed of the two blades.
         * The impulse itself uses the closing speed along the contact normal,
         * with a floor so a fast crossed strike still knocks the blades apart.
         */
        power = relSpeed;
        const closing = vn < 0 ? vn : -0.34 * relSpeed;
        applyClashImpulse(a, b, contact, a.params.restitution, closing);
      }

      separateBlades(a, b, contact);
      if (!best || power > best.power) best = { point: contact.point, normal: contact.normal, power: power };
      if (best && best.power > 0) break;
    }

    if (best && best.power > 0) {
      a.clashLock = a.params.clashLock;
      b.clashLock = b.params.clashLock;
    }
    return best;
  }

  function clashKind(power) {
    if (power < 320) return 'touch';
    if (power < 900) return 'normal';
    if (power < 1700) return 'heavy';
    return 'strong';
  }

  /* Horizontal footwork with damping; the hand rides along with the body. */
  function stepMove(f, dt) {
    f.x += f.vx * dt;
    f.vx *= Math.pow(0.0018, dt);
    f.x = clamp(f.x, 100, ARENA_W - 100);
    f.hand.x += f.vx * dt * 0.9;
  }

  function stepTimers(f, dt) {
    if (f.hitCooldown > 0) f.hitCooldown = Math.max(0, f.hitCooldown - dt);
    if (f.invuln > 0) f.invuln = Math.max(0, f.invuln - dt);
    if (f.clashLock > 0) f.clashLock = Math.max(0, f.clashLock - dt);
    if (f.stagger > 0) f.stagger = Math.max(0, f.stagger - dt);
    if (f.hitFlash > 0) f.hitFlash = Math.max(0, f.hitFlash - dt);
    if (f.chargeFlash > 0) f.chargeFlash = Math.max(0, f.chargeFlash - dt);
    f.stanceT += dt;
  }

  /*
   * Swing phase machine. A swing needs real speed aimed at the target, so
   * waving the saber around never deals damage by itself.
   */
  function stepSwing(f, dt, opts) {
    opts = opts || {};
    const speed = tipSpeed(f);
    const toward = opts.towardAngle;
    f.swingT += dt;

    if (f.swingPhase === 'none') {
      if (speed > 620 && toward != null && Math.abs(angleDelta(f.angle, toward)) < 1.5) {
        f.swingPhase = 'windup';
        f.swingT = 0;
        f.chargeFlash = 0.12;
      }
      return;
    }

    if (f.swingPhase === 'windup') {
      if (f.swingT >= 0.055) {
        f.swingPhase = 'active';
        f.swingT = 0;
        f.swingPower = speed;
        f.swingKind = classifySwing(f);
      }
      return;
    }

    if (f.swingPhase === 'active') {
      if (f.swingT > 0.26 || speed < 300) {
        f.swingPhase = 'recover';
        f.swingT = 0;
      }
      return;
    }

    if (f.swingPhase === 'recover') {
      if (f.swingT >= 0.15) {
        f.swingPhase = 'none';
        f.swingT = 0;
      }
    }
  }

  /* Horizontal / vertical / diagonal / circular classification from motion. */
  function classifySwing(f) {
    const v = tipVelocity(f);
    const spin = Math.abs(f.angVel);
    if (spin > 6.2) return 'circle';
    const ax = Math.abs(v.x), ay = Math.abs(v.y);
    if (ay > ax * 2.4) return v.y > 0 ? 'down' : 'up';
    if (ax > ay * 2.4) return v.x > 0 ? 'right' : 'left';
    return 'diagonal';
  }

  physics.ARENA_W = ARENA_W;
  physics.ARENA_H = ARENA_H;
  physics.GROUND_Y = GROUND_Y;
  physics.BLADE_LEN = BLADE_LEN;
  physics.BLADE_R = BLADE_R;
  physics.BODY_R = BODY_R;
  physics.TAU = TAU;
  physics.clamp = clamp;
  physics.lerp = lerp;
  physics.len = len;
  physics.normalize = normalize;
  physics.angleDelta = angleDelta;
  physics.angleTo = angleTo;
  physics.makeParams = makeParams;
  physics.createFighter = createFighter;
  physics.bladeBase = bladeBase;
  physics.bladeTip = bladeTip;
  physics.pointVelocity = pointVelocity;
  physics.tipVelocity = tipVelocity;
  physics.tipSpeed = tipSpeed;
  physics.bodySegment = bodySegment;
  physics.headCenter = headCenter;
  physics.segSegParams = segSegParams;
  physics.segSegClosest = segSegClosest;
  physics.segSegIntersect = segSegIntersect;
  physics.pointSegDist = pointSegDist;
  physics.bladeHitsBody = bladeHitsBody;
  physics.bladesContact = bladesContact;
  physics.applyClashImpulse = applyClashImpulse;
  physics.separateBlades = separateBlades;
  physics.clampFighter = clampFighter;
  physics.stepHand = stepHand;
  physics.stepAngle = stepAngle;
  physics.resolveClash = resolveClash;
  physics.clashKind = clashKind;
  physics.stepMove = stepMove;
  physics.stepTimers = stepTimers;
  physics.stepSwing = stepSwing;
  physics.classifySwing = classifySwing;
})();
