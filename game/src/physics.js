// physics.js — a small rigid-body engine written for CrashLab.
// Bodies are boxes or circles. Contacts are found with SAT for boxes and
// closest-point tests for circles, then resolved with sequential impulses.

export const BODY_BOX = 'box';
export const BODY_CIRCLE = 'circle';

let nextBodyId = 1;

export function makeBody(options) {
  const shape = options.shape || BODY_BOX;
  const w = options.w || 40;
  const h = options.h || 40;
  const r = options.r || 20;
  const density = options.density == null ? 1 : options.density;
  let mass;
  let inertia;
  if (shape === BODY_CIRCLE) {
    mass = density * Math.PI * r * r * 0.001;
    inertia = 0.5 * mass * r * r;
  } else {
    mass = density * w * h * 0.001;
    inertia = (mass * (w * w + h * h)) / 12;
  }
  const isStatic = !!options.static;
  return {
    id: nextBodyId++,
    shape,
    x: options.x || 0,
    y: options.y || 0,
    w,
    h,
    r,
    angle: options.angle || 0,
    vx: options.vx || 0,
    vy: options.vy || 0,
    va: options.va || 0,
    mass: isStatic ? Infinity : mass,
    invMass: isStatic ? 0 : 1 / mass,
    inertia: isStatic ? Infinity : inertia,
    invInertia: isStatic ? 0 : 1 / inertia,
    friction: options.friction == null ? 0.6 : options.friction,
    restitution: options.restitution == null ? 0.1 : options.restitution,
    material: options.material || 'wood',
    label: options.label || '',
    isStatic,
    sensor: !!options.sensor,
    health: options.health == null ? Infinity : options.health,
    data: options.data || {},
    sleepy: 0,
    asleep: false,
  };
}

export function bodyCorners(b) {
  const c = Math.cos(b.angle);
  const s = Math.sin(b.angle);
  const hw = b.w / 2;
  const hh = b.h / 2;
  const pts = [];
  const local = [
    [-hw, -hh],
    [hw, -hh],
    [hw, hh],
    [-hw, hh],
  ];
  for (const [lx, ly] of local) {
    pts.push({ x: b.x + lx * c - ly * s, y: b.y + lx * s + ly * c });
  }
  return pts;
}

export function pointVelocity(b, px, py) {
  const rx = px - b.x;
  const ry = py - b.y;
  return { x: b.vx - b.va * ry, y: b.vy + b.va * rx };
}

export function applyImpulse(b, jx, jy, px, py) {
  if (b.invMass === 0) return;
  b.vx += jx * b.invMass;
  b.vy += jy * b.invMass;
  const rx = px - b.x;
  const ry = py - b.y;
  b.va += (rx * jy - ry * jx) * b.invInertia;
  if (Math.abs(jx) + Math.abs(jy) > 0.001) b.asleep = false;
}

function projectOntoAxis(pts, ax, ay) {
  let min = Infinity;
  let max = -Infinity;
  for (const p of pts) {
    const d = p.x * ax + p.y * ay;
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return [min, max];
}

// Box vs box through the separating axis theorem.
export function collideBoxBox(a, b) {
  const pa = bodyCorners(a);
  const pb = bodyCorners(b);
  const axes = [];
  for (const pts of [pa, pb]) {
    for (let i = 0; i < 2; i++) {
      const p = pts[i];
      const q = pts[(i + 1) % 4];
      let ex = q.x - p.x;
      let ey = q.y - p.y;
      const len = Math.hypot(ex, ey) || 1;
      axes.push({ x: -ey / len, y: ex / len });
    }
  }
  let best = null;
  for (const axis of axes) {
    const [minA, maxA] = projectOntoAxis(pa, axis.x, axis.y);
    const [minB, maxB] = projectOntoAxis(pb, axis.x, axis.y);
    const overlap = Math.min(maxA, maxB) - Math.max(minA, minB);
    if (overlap <= 0) return null;
    if (!best || overlap < best.depth) best = { nx: axis.x, ny: axis.y, depth: overlap };
  }
  // Point the normal from a toward b.
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (dx * best.nx + dy * best.ny < 0) {
    best.nx = -best.nx;
    best.ny = -best.ny;
  }
  // Contact point: deepest corner of either box inside the other.
  let px = (a.x + b.x) / 2;
  let py = (a.y + b.y) / 2;
  let deepest = -Infinity;
  for (const p of pa.concat(pb)) {
    const depthA = pointInBoxDepth(p, b);
    const depthB = pointInBoxDepth(p, a);
    const d = Math.max(depthA, depthB);
    if (d > deepest) {
      deepest = d;
      px = p.x;
      py = p.y;
    }
  }
  best.px = px;
  best.py = py;
  return best;
}

function pointInBoxDepth(p, box) {
  const c = Math.cos(-box.angle);
  const s = Math.sin(-box.angle);
  const dx = p.x - box.x;
  const dy = p.y - box.y;
  const lx = dx * c - dy * s;
  const ly = dx * s + dy * c;
  const ix = box.w / 2 - Math.abs(lx);
  const iy = box.h / 2 - Math.abs(ly);
  if (ix < 0 || iy < 0) return -Infinity;
  return Math.min(ix, iy);
}

export function collideCircleCircle(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const total = a.r + b.r;
  if (dist >= total || dist === 0) return null;
  const nx = dx / dist;
  const ny = dy / dist;
  return {
    nx,
    ny,
    depth: total - dist,
    px: a.x + nx * (a.r - (total - dist) / 2),
    py: a.y + ny * (a.r - (total - dist) / 2),
  };
}

export function collideCircleBox(circle, box) {
  const c = Math.cos(-box.angle);
  const s = Math.sin(-box.angle);
  const dx = circle.x - box.x;
  const dy = circle.y - box.y;
  const lx = dx * c - dy * s;
  const ly = dx * s + dy * c;
  const hw = box.w / 2;
  const hh = box.h / 2;
  const qx = Math.max(-hw, Math.min(hw, lx));
  const qy = Math.max(-hh, Math.min(hh, ly));
  let nx;
  let ny;
  let depth;
  let localPx;
  let localPy;
  if (qx === lx && qy === ly) {
    // Centre inside the box: push out through the nearest face.
    const left = lx + hw;
    const right = hw - lx;
    const top = ly + hh;
    const bottom = hh - ly;
    const m = Math.min(left, right, top, bottom);
    if (m === left) { nx = -1; ny = 0; localPx = -hw; localPy = ly; }
    else if (m === right) { nx = 1; ny = 0; localPx = hw; localPy = ly; }
    else if (m === top) { nx = 0; ny = -1; localPx = lx; localPy = -hh; }
    else { nx = 0; ny = 1; localPx = lx; localPy = hh; }
    depth = m + circle.r;
  } else {
    const ddx = lx - qx;
    const ddy = ly - qy;
    const dist = Math.hypot(ddx, ddy);
    if (dist >= circle.r) return null;
    nx = ddx / dist;
    ny = ddy / dist;
    depth = circle.r - dist;
    localPx = qx;
    localPy = qy;
  }
  // Rotate the normal and contact back into world space.
  const wc = Math.cos(box.angle);
  const ws = Math.sin(box.angle);
  return {
    nx: nx * wc - ny * ws,
    ny: nx * ws + ny * wc,
    depth,
    px: box.x + localPx * wc - localPy * ws,
    py: box.y + localPx * ws + localPy * wc,
    flipped: true, // normal points from box toward circle
  };
}

export function findContact(a, b) {
  if (a.shape === BODY_CIRCLE && b.shape === BODY_CIRCLE) return collideCircleCircle(a, b);
  if (a.shape === BODY_BOX && b.shape === BODY_BOX) return collideBoxBox(a, b);
  if (a.shape === BODY_CIRCLE && b.shape === BODY_BOX) {
    const hit = collideCircleBox(a, b);
    if (!hit) return null;
    // collideCircleBox returns a normal from box to circle; we need a -> b.
    hit.nx = -hit.nx;
    hit.ny = -hit.ny;
    return hit;
  }
  const hit = collideCircleBox(b, a);
  return hit; // normal already runs from a (the box) toward b (the circle)
}

export class World {
  constructor() {
    this.bodies = [];
    this.joints = [];
    this.gravity = { x: 0, y: 1500 };
    this.time = 0;
    this.impacts = []; // {strength, x, y} gathered each step for effects/sound
  }

  add(body) {
    this.bodies.push(body);
    return body;
  }

  remove(body) {
    this.bodies = this.bodies.filter((b) => b !== body);
    this.joints = this.joints.filter((j) => j.a !== body && j.b !== body);
  }

  addJoint(joint) {
    this.joints.push(joint);
    return joint;
  }

  step(dt) {
    this.impacts.length = 0;
    const sub = 2;
    const h = dt / sub;
    for (let s = 0; s < sub; s++) this.substep(h);
    this.time += dt;
  }

  substep(h) {
    // Integrate forces.
    for (const b of this.bodies) {
      if (b.invMass === 0 || b.asleep) continue;
      b.vx += this.gravity.x * h * (b.data.floaty ? -0.35 : 1);
      b.vy += this.gravity.y * h * (b.data.floaty ? -0.35 : 1);
      if (b.data.motor) {
        // A driven wheel: spin it and let contact friction do the work.
        b.va += (b.data.motor - b.va) * Math.min(1, h * 6);
      }
      b.vx *= 0.999;
      b.vy *= 0.999;
      b.va *= 0.995;
      b.x += b.vx * h;
      b.y += b.vy * h;
      b.angle += b.va * h;
    }
    // Solve distance joints (springs when soft, rods when stiff).
    for (let i = 0; i < 3; i++) {
      for (const j of this.joints) this.solveJoint(j);
    }
    // Find and resolve contacts.
    const contacts = [];
    const list = this.bodies;
    for (let i = 0; i < list.length; i++) {
      for (let k = i + 1; k < list.length; k++) {
        const a = list[i];
        const b = list[k];
        if (a.invMass === 0 && b.invMass === 0) continue;
        if (!broadOverlap(a, b)) continue;
        const hit = findContact(a, b);
        if (hit) contacts.push({ a, b, ...hit });
      }
    }
    for (let i = 0; i < 4; i++) {
      for (const c of contacts) this.solveContact(c, h, i === 0);
    }
    // Sleep bookkeeping: calm bodies doze so stacks settle.
    for (const b of this.bodies) {
      if (b.invMass === 0) continue;
      const speed = Math.hypot(b.vx, b.vy) + Math.abs(b.va) * 20;
      if (speed < 14) {
        b.sleepy += h;
        if (b.sleepy > 0.7) {
          b.asleep = true;
          b.vx = 0;
          b.vy = 0;
          b.va = 0;
        }
      } else {
        b.sleepy = 0;
        b.asleep = false;
      }
    }
  }

  solveJoint(j) {
    const a = j.a;
    const b = j.b;
    const pa = jointAnchor(a, j.ax, j.ay);
    const pb = jointAnchor(b, j.bx, j.by);
    const dx = pb.x - pa.x;
    const dy = pb.y - pa.y;
    const dist = Math.hypot(dx, dy) || 0.0001;
    const diff = (dist - j.length) / dist;
    const stiff = j.stiffness == null ? 0.4 : j.stiffness;
    const totalInv = a.invMass + b.invMass;
    if (totalInv === 0) return;
    const cx = dx * diff * stiff;
    const cy = dy * diff * stiff;
    if (a.invMass > 0 && !a.asleep) {
      a.x += cx * (a.invMass / totalInv) * 2 * 0.5;
      a.y += cy * (a.invMass / totalInv) * 2 * 0.5;
    }
    if (b.invMass > 0 && !b.asleep) {
      b.x -= cx * (b.invMass / totalInv) * 2 * 0.5;
      b.y -= cy * (b.invMass / totalInv) * 2 * 0.5;
    }
  }

  solveContact(c, h, firstPass) {
    const { a, b } = c;
    const totalInv = a.invMass + b.invMass;
    if (totalInv === 0) return;
    const rax = c.px - a.x;
    const ray = c.py - a.y;
    const rbx = c.px - b.x;
    const rby = c.py - b.y;
    // Effective mass along the normal, rotation included: without the
    // rotational terms a box stack over-impulses and blows itself apart.
    const raCrossN = rax * c.ny - ray * c.nx;
    const rbCrossN = rbx * c.ny - rby * c.nx;
    const kn = totalInv + a.invInertia * raCrossN * raCrossN + b.invInertia * rbCrossN * rbCrossN;
    if (firstPass) {
      // Positional correction once per substep, to undo sinking.
      const corr = (Math.max(c.depth - 0.5, 0) * 0.4) / totalInv;
      if (a.invMass > 0) {
        a.x -= c.nx * corr * a.invMass;
        a.y -= c.ny * corr * a.invMass;
      }
      if (b.invMass > 0) {
        b.x += c.nx * corr * b.invMass;
        b.y += c.ny * corr * b.invMass;
      }
    }
    const pvb = pointVelocity(b, c.px, c.py);
    const pva = pointVelocity(a, c.px, c.py);
    const rvx = pvb.x - pva.x;
    const rvy = pvb.y - pva.y;
    const velAlongNormal = rvx * c.nx + rvy * c.ny;
    if (velAlongNormal > 0) return;
    const restitution = Math.max(a.restitution, b.restitution);
    const bounce = velAlongNormal < -140 ? restitution : 0;
    const jimp = (-(1 + bounce) * velAlongNormal) / kn;
    applyImpulse(a, -jimp * c.nx, -jimp * c.ny, c.px, c.py);
    applyImpulse(b, jimp * c.nx, jimp * c.ny, c.px, c.py);
    if (firstPass && velAlongNormal < -160) {
      this.impacts.push({ strength: -velAlongNormal, x: c.px, y: c.py, a, b });
    }
    // Friction: impulse along the tangent, capped by the normal impulse.
    let tx = rvx - velAlongNormal * c.nx;
    let ty = rvy - velAlongNormal * c.ny;
    const tlen = Math.hypot(tx, ty);
    if (tlen > 0.001) {
      tx /= tlen;
      ty /= tlen;
      const raCrossT = rax * ty - ray * tx;
      const rbCrossT = rbx * ty - rby * tx;
      const kt = totalInv + a.invInertia * raCrossT * raCrossT + b.invInertia * rbCrossT * rbCrossT;
      const mu = Math.sqrt(a.friction * b.friction);
      let jt = (-(rvx * tx + rvy * ty)) / kt;
      jt = Math.max(-jimp * mu, Math.min(jimp * mu, jt));
      applyImpulse(a, -jt * tx, -jt * ty, c.px, c.py);
      applyImpulse(b, jt * tx, jt * ty, c.px, c.py);
    }
  }
}

function jointAnchor(b, lx, ly) {
  const c = Math.cos(b.angle);
  const s = Math.sin(b.angle);
  return { x: b.x + lx * c - ly * s, y: b.y + lx * s + ly * c };
}

function broadOverlap(a, b) {
  const ra = a.shape === BODY_CIRCLE ? a.r : Math.hypot(a.w, a.h) / 2;
  const rb = b.shape === BODY_CIRCLE ? b.r : Math.hypot(b.w, b.h) / 2;
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const rr = ra + rb;
  return dx * dx + dy * dy < rr * rr;
}

export function wakeAround(world, x, y, radius) {
  for (const b of world.bodies) {
    if (Math.hypot(b.x - x, b.y - y) < radius) {
      b.asleep = false;
      b.sleepy = 0;
    }
  }
}

export function explode(world, x, y, radius, power) {
  wakeAround(world, x, y, radius * 1.2);
  for (const b of world.bodies) {
    if (b.invMass === 0) continue;
    const dx = b.x - x;
    const dy = b.y - y;
    const dist = Math.hypot(dx, dy);
    if (dist > radius || dist === 0) continue;
    const fall = 1 - dist / radius;
    const kick = power * fall;
    b.vx += (dx / dist) * kick;
    b.vy += (dy / dist) * kick - power * 0.25 * fall;
    b.va += (Math.random() - 0.5) * 6 * fall;
    b.asleep = false;
  }
}
