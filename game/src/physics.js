// physics.js - a small rigid-body engine written for CrashLab.
// Bodies are circles and oriented boxes. Collisions are resolved with
// impulses, friction and restitution, so stacks lean, towers topple and
// rolling wheels carry momentum the way a player expects.

export const TAU = Math.PI * 2;

let nextBodyId = 1;

export class Body {
  constructor(kind, x, y, options = {}) {
    this.id = nextBodyId++;
    this.kind = kind; // 'circle' or 'box'
    this.x = x;
    this.y = y;
    this.vx = options.vx ?? 0;
    this.vy = options.vy ?? 0;
    this.angle = options.angle ?? 0;
    this.va = options.va ?? 0; // angular velocity
    this.isStatic = options.isStatic ?? false;
    this.restitution = options.restitution ?? 0.25;
    this.friction = options.friction ?? 0.55;
    this.density = options.density ?? 1;
    this.material = options.material ?? 'wood';
    this.tag = options.tag ?? '';
    this.sleeping = false;
    this.stillTime = 0;
    if (kind === 'circle') {
      this.r = options.r ?? 18;
      this.w = this.r * 2;
      this.h = this.r * 2;
      const area = Math.PI * this.r * this.r;
      this.mass = this.isStatic ? Infinity : area * this.density * 0.001;
      this.inertia = 0.5 * this.mass * this.r * this.r;
    } else {
      this.w = options.w ?? 44;
      this.h = options.h ?? 44;
      this.r = Math.hypot(this.w, this.h) / 2;
      const area = this.w * this.h;
      this.mass = this.isStatic ? Infinity : area * this.density * 0.001;
      this.inertia = (this.mass * (this.w * this.w + this.h * this.h)) / 12;
    }
    this.invMass = this.isStatic ? 0 : 1 / this.mass;
    this.invInertia = this.isStatic ? 0 : 1 / this.inertia;
  }

  corners() {
    const c = Math.cos(this.angle);
    const s = Math.sin(this.angle);
    const hw = this.w / 2;
    const hh = this.h / 2;
    const pts = [];
    for (const [lx, ly] of [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]]) {
      pts.push({ x: this.x + lx * c - ly * s, y: this.y + lx * s + ly * c });
    }
    return pts;
  }

  containsPoint(px, py) {
    const dx = px - this.x;
    const dy = py - this.y;
    if (this.kind === 'circle') return dx * dx + dy * dy <= this.r * this.r;
    const c = Math.cos(-this.angle);
    const s = Math.sin(-this.angle);
    const lx = dx * c - dy * s;
    const ly = dx * s + dy * c;
    return Math.abs(lx) <= this.w / 2 && Math.abs(ly) <= this.h / 2;
  }

  speed() {
    return Math.hypot(this.vx, this.vy);
  }
}

function clamp(value, lo, hi) {
  return value < lo ? lo : value > hi ? hi : value;
}

function cross(ax, ay, bx, by) {
  return ax * by - ay * bx;
}

// Closest point on an oriented box to a point, in world space.
function closestOnBox(box, px, py) {
  const dx = px - box.x;
  const dy = py - box.y;
  const c = Math.cos(-box.angle);
  const s = Math.sin(-box.angle);
  let lx = dx * c - dy * s;
  let ly = dx * s + dy * c;
  lx = clamp(lx, -box.w / 2, box.w / 2);
  ly = clamp(ly, -box.h / 2, box.h / 2);
  const wc = Math.cos(box.angle);
  const ws = Math.sin(box.angle);
  return { x: box.x + lx * wc - ly * ws, y: box.y + lx * ws + ly * wc, lx, ly };
}

function collideCircleCircle(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const minDist = a.r + b.r;
  if (dist === 0 || dist >= minDist) return null;
  const nx = dx / dist;
  const ny = dy / dist;
  return {
    a, b, nx, ny,
    depth: minDist - dist,
    px: a.x + nx * a.r,
    py: a.y + ny * a.r,
  };
}

function collideCircleBox(circle, box, flip) {
  const closest = closestOnBox(box, circle.x, circle.y);
  let dx = circle.x - closest.x;
  let dy = circle.y - closest.y;
  let dist = Math.hypot(dx, dy);
  let nx;
  let ny;
  let px;
  let py;
  if (dist < 1e-6) {
    // The circle centre is inside the box: push it out along the
    // smallest local axis so deep overlaps still resolve.
    const local = closest;
    const pushX = box.w / 2 - Math.abs(local.lx);
    const pushY = box.h / 2 - Math.abs(local.ly);
    const c = Math.cos(box.angle);
    const s = Math.sin(box.angle);
    if (pushX < pushY) {
      const sign = local.lx >= 0 ? 1 : -1;
      nx = sign * c;
      ny = sign * s;
      dist = -pushX;
    } else {
      const sign = local.ly >= 0 ? 1 : -1;
      nx = -sign * s;
      ny = sign * c;
      dist = -pushY;
    }
    px = closest.x;
    py = closest.y;
  } else {
    if (dist >= circle.r) return null;
    nx = dx / dist;
    ny = dy / dist;
    px = closest.x;
    py = closest.y;
  }
  // The contact normal must point from a to b. The outward direction
  // computed above points from the box toward the circle, so it is the
  // a->b normal only in the flipped case (a is the box); when the
  // circle is a, the normal is its opposite.
  const depth = circle.r - dist;
  if (flip) {
    return { a: box, b: circle, nx, ny, depth, px, py };
  }
  return { a: circle, b: box, nx: -nx, ny: -ny, depth, px, py };
}

function projectCorners(corners, ax, ay) {
  let min = Infinity;
  let max = -Infinity;
  for (const p of corners) {
    const v = p.x * ax + p.y * ay;
    if (v < min) min = v;
    if (v > max) max = v;
  }
  return { min, max };
}

function collideBoxBox(a, b) {
  const ca = a.corners();
  const cb = b.corners();
  const axes = [];
  for (const body of [a, b]) {
    const c = Math.cos(body.angle);
    const s = Math.sin(body.angle);
    axes.push({ x: c, y: s });
    axes.push({ x: -s, y: c });
  }
  let bestDepth = Infinity;
  let bestAxis = null;
  for (const axis of axes) {
    const pa = projectCorners(ca, axis.x, axis.y);
    const pb = projectCorners(cb, axis.x, axis.y);
    const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
    if (overlap <= 0) return null;
    if (overlap < bestDepth) {
      bestDepth = overlap;
      bestAxis = axis;
    }
  }
  let nx = bestAxis.x;
  let ny = bestAxis.y;
  if ((b.x - a.x) * nx + (b.y - a.y) * ny < 0) {
    nx = -nx;
    ny = -ny;
  }
  // Contact points: every corner of one box that lies inside the
  // other. A face resting on a face gives two points, which keeps
  // stacks from tipping around a single corner.
  const points = [];
  for (const p of ca) if (b.containsPoint(p.x, p.y)) points.push({ x: p.x, y: p.y });
  for (const p of cb) if (a.containsPoint(p.x, p.y)) points.push({ x: p.x, y: p.y });
  if (points.length === 0) points.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  return { a, b, nx, ny, depth: bestDepth, px: points[0].x, py: points[0].y, points };
}

export function collide(a, b) {
  if (a.kind === 'circle' && b.kind === 'circle') return collideCircleCircle(a, b);
  if (a.kind === 'circle' && b.kind === 'box') return collideCircleBox(a, b, false);
  if (a.kind === 'box' && b.kind === 'circle') return collideCircleBox(b, a, true);
  return collideBoxBox(a, b);
}

function applyImpulseAt(body, ix, iy, px, py) {
  body.vx += ix * body.invMass;
  body.vy += iy * body.invMass;
  const rx = px - body.x;
  const ry = py - body.y;
  body.va += cross(rx, ry, ix, iy) * body.invInertia;
}

function velocityAt(body, px, py) {
  const rx = px - body.x;
  const ry = py - body.y;
  return { x: body.vx - body.va * ry, y: body.vy + body.va * rx };
}

export class World {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.bodies = [];
    this.gravity = 1500; // px per second^2
    this.gravityScale = 1;
    this.onImpact = null; // (energy, x, y, a, b) => void
    this.time = 0;
  }

  add(body) {
    this.bodies.push(body);
    return body;
  }

  remove(body) {
    const i = this.bodies.indexOf(body);
    if (i >= 0) this.bodies.splice(i, 1);
  }

  clearDynamics() {
    this.bodies = this.bodies.filter((b) => b.isStatic);
  }

  bodyAt(px, py) {
    for (let i = this.bodies.length - 1; i >= 0; i--) {
      const b = this.bodies[i];
      if (!b.isStatic && b.containsPoint(px, py)) return b;
    }
    return null;
  }

  explode(cx, cy, radius, power) {
    let moved = 0;
    for (const b of this.bodies) {
      if (b.isStatic) continue;
      const dx = b.x - cx;
      const dy = b.y - cy;
      const dist = Math.max(24, Math.hypot(dx, dy));
      if (dist > radius + b.r) continue;
      const fall = 1 - Math.min(1, dist / (radius + b.r));
      const strength = power * (0.35 + fall);
      const ix = (dx / dist) * strength * b.mass;
      const iy = (dy / dist - 0.55) * strength * b.mass;
      applyImpulseAt(b, ix, iy, b.x, b.y + b.r * 0.3);
      b.sleeping = false;
      b.stillTime = 0;
      moved++;
    }
    return moved;
  }

  shake(power) {
    for (const b of this.bodies) {
      if (b.isStatic) continue;
      b.vx += (Math.random() - 0.5) * power;
      b.vy -= Math.random() * power * 0.45;
      b.va += (Math.random() - 0.5) * 2.4;
      b.sleeping = false;
      b.stillTime = 0;
    }
  }

  step(dt) {
    this.time += dt;
    const sub = 2;
    const h = dt / sub;
    for (let s = 0; s < sub; s++) this.substep(h);
  }

  substep(h) {
    const g = this.gravity * this.gravityScale;
    for (const b of this.bodies) {
      if (b.isStatic || b.sleeping) continue;
      const buoy = b.material === 'balloon' ? -1.65 : 1;
      b.vy += g * buoy * h;
      b.vx *= Math.pow(0.999, h * 60);
      b.va *= Math.pow(0.995, h * 60);
      b.x += b.vx * h;
      b.y += b.vy * h;
      b.angle += b.va * h;
    }
    for (const b of this.bodies) b.supported = false;
    // Pairwise collision passes, iterated so a stack of bodies can
    // converge instead of sinking a little at every contact. The
    // sandbox stays under a few hundred bodies, so the simple
    // broadphase is fast enough and predictable.
    for (let pass = 0; pass < 9; pass++) {
      for (let i = 0; i < this.bodies.length; i++) {
        for (let j = i + 1; j < this.bodies.length; j++) {
          const a = this.bodies[i];
          const b = this.bodies[j];
          if (a.isStatic && b.isStatic) continue;
          if (a.sleeping && b.sleeping) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const rr = a.r + b.r;
          if (dx * dx + dy * dy > rr * rr) continue;
          const hit = collide(a, b);
          if (hit) {
            if (hit.points && hit.points.length > 1) {
              for (const p of hit.points) {
                this.resolve({ ...hit, px: p.x, py: p.y }, 1 / hit.points.length);
              }
            } else {
              this.resolve(hit);
            }
          }
        }
      }
    }
    // A slow body resting on something gets extra grip: without it,
    // tiny solver asymmetries make stacks creep sideways over time.
    // Circles also get rolling resistance, or a ball that rolls off a
    // tower would roll across the whole yard without slowing.
    for (const b of this.bodies) {
      if (b.isStatic || b.sleeping || !b.supported) continue;
      if (b.speed() < 42) {
        b.vx *= 0.84;
        b.va *= 0.8;
      }
      if (b.kind === 'circle') {
        b.vx *= 0.988;
        b.va *= 0.96;
      }
    }
    // Sleep slow bodies so tall stacks settle instead of jittering.
    // A resting body's centre keeps a small downward velocity that
    // the contact impulse cancels each step, so the speed threshold
    // sits above that resting level; position is what truly settles.
    for (const b of this.bodies) {
      if (b.isStatic || b.sleeping) continue;
      if (b.supported && b.speed() < 30 && Math.abs(b.va) < 0.55) {
        b.stillTime += h;
        if (b.stillTime > 0.35) {
          b.sleeping = true;
          b.vx = 0; b.vy = 0; b.va = 0;
        }
      } else {
        b.stillTime = 0;
        b.sleeping = false;
      }
    }
  }

  wakeNear(x, y, radius) {
    for (const b of this.bodies) {
      if (b.isStatic) continue;
      if (Math.hypot(b.x - x, b.y - y) < radius + b.r) {
        b.sleeping = false;
        b.stillTime = 0;
      }
    }
  }

  resolve(hit, correctionScale = 1) {
    const { a, b, nx, ny, depth, px, py } = hit;
    if (ny < -0.55) b.supported = true;
    if (ny > 0.55) a.supported = true;

    const va0 = velocityAt(a, px, py);
    const vb0 = velocityAt(b, px, py);
    const relNormal0 = (vb0.x - va0.x) * nx + (vb0.y - va0.y) * ny;
    // A sleeping body is a fixture until something lands on it hard:
    // while asleep it counts as immovable, so a resting neighbour
    // cannot push it down into its own support a fraction at a time
    // (the slow pump that used to topple tall stacks).
    if ((a.sleeping || b.sleeping) && (relNormal0 < -110 || depth > 7)) {
      a.sleeping = false; a.stillTime = 0;
      b.sleeping = false; b.stillTime = 0;
    }
    const aInvMass = a.sleeping ? 0 : a.invMass;
    const bInvMass = b.sleeping ? 0 : b.invMass;
    const aInvInertia = a.sleeping ? 0 : a.invInertia;
    const bInvInertia = b.sleeping ? 0 : b.invInertia;
    const invSum = aInvMass + bInvMass;
    if (invSum === 0) return;

    // Positional correction, split by inverse mass.
    const slop = 0.5;
    const correction = Math.max(0, depth - slop) * 0.72 * correctionScale / invSum;
    a.x -= nx * correction * aInvMass;
    a.y -= ny * correction * aInvMass;
    b.x += nx * correction * bInvMass;
    b.y += ny * correction * bInvMass;

    const va = velocityAt(a, px, py);
    const vb = velocityAt(b, px, py);
    const rvx = vb.x - va.x;
    const rvy = vb.y - va.y;
    const relNormal = rvx * nx + rvy * ny;
    if (relNormal < 0) {
      const ra = { x: px - a.x, y: py - a.y };
      const rb = { x: px - b.x, y: py - b.y };
      const raCrossN = cross(ra.x, ra.y, nx, ny);
      const rbCrossN = cross(rb.x, rb.y, nx, ny);
      const denom = invSum
        + raCrossN * raCrossN * aInvInertia
        + rbCrossN * rbCrossN * bInvInertia;
      const rest = Math.max(a.restitution, b.restitution);
      const bounce = relNormal < -140 ? rest : 0;
      const jimp = (-(1 + bounce) * relNormal) / denom;
      if (!a.sleeping) applyImpulseAt(a, -nx * jimp, -ny * jimp, px, py);
      if (!b.sleeping) applyImpulseAt(b, nx * jimp, ny * jimp, px, py);

      // Friction along the tangent.
      const va2 = velocityAt(a, px, py);
      const vb2 = velocityAt(b, px, py);
      const tx = -ny;
      const ty = nx;
      const relTangent = (vb2.x - va2.x) * tx + (vb2.y - va2.y) * ty;
      const raCrossT = cross(ra.x, ra.y, tx, ty);
      const rbCrossT = cross(rb.x, rb.y, tx, ty);
      const denomT = invSum
        + raCrossT * raCrossT * aInvInertia
        + rbCrossT * rbCrossT * bInvInertia;
      let jt = -relTangent / denomT;
      const mu = Math.sqrt(a.friction * b.friction);
      const maxFriction = mu * jimp;
      jt = clamp(jt, -maxFriction, maxFriction);
      if (!a.sleeping) applyImpulseAt(a, -tx * jt, -ty * jt, px, py);
      if (!b.sleeping) applyImpulseAt(b, tx * jt, ty * jt, px, py);

      if (this.onImpact && relNormal < -120) {
        this.onImpact(Math.abs(relNormal), px, py, a, b);
      }
    }
  }
}
