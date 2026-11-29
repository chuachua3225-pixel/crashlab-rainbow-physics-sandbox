// render.js - all canvas drawing for CrashLab: the sunny yard, the
// height ruler, every material's texture, particles and the cannon.
// The renderer only reads the world; it never changes it.

import { MATERIALS } from './parts.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const FLOOR_Y = 648;

export class Particles {
  constructor() {
    this.items = [];
  }

  burst(x, y, color, count, speed, life, size, gravity = 900) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.9);
      this.items.push({
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - speed * 0.25,
        life: life * (0.6 + Math.random() * 0.7),
        age: 0,
        size: size * (0.6 + Math.random() * 0.8),
        color,
        gravity,
        spin: (Math.random() - 0.5) * 9,
        angle: Math.random() * Math.PI,
        shape: Math.random() < 0.4 ? 'rect' : 'circle',
      });
    }
  }

  update(dt) {
    for (const p of this.items) {
      p.age += dt;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.angle += p.spin * dt;
      if (p.y > FLOOR_Y - 3 && p.vy > 0) { p.y = FLOOR_Y - 3; p.vy *= -0.35; p.vx *= 0.7; }
    }
    this.items = this.items.filter((p) => p.age < p.life);
  }

  draw(ctx) {
    for (const p of this.items) {
      const t = 1 - p.age / p.life;
      ctx.save();
      ctx.globalAlpha = Math.max(0, t);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.fillStyle = p.color;
      if (p.shape === 'rect') ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
      else { ctx.beginPath(); ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    }
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawBackground(ctx, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
  sky.addColorStop(0, '#7ec8f7');
  sky.addColorStop(0.55, '#bfe6fb');
  sky.addColorStop(1, '#e8f9ff');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Sun with a slow pulse.
  const sunR = 44 + Math.sin(time * 1.4) * 3;
  ctx.fillStyle = '#fff3a0';
  ctx.beginPath(); ctx.arc(1180, 84, sunR + 16, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd92e';
  ctx.beginPath(); ctx.arc(1180, 84, sunR, 0, Math.PI * 2); ctx.fill();

  // Drifting clouds.
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  for (let i = 0; i < 4; i++) {
    const cx = ((i * 340 + time * (9 + i * 3)) % (VIEW_W + 240)) - 120;
    const cy = 58 + i * 34;
    ctx.beginPath();
    ctx.arc(cx, cy, 24, 0, Math.PI * 2);
    ctx.arc(cx + 26, cy + 4, 19, 0, Math.PI * 2);
    ctx.arc(cx - 27, cy + 5, 17, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rolling hills behind the yard.
  ctx.fillStyle = '#9ed68a';
  ctx.beginPath();
  ctx.moveTo(0, FLOOR_Y);
  ctx.quadraticCurveTo(220, 520, 470, FLOOR_Y - 6);
  ctx.quadraticCurveTo(760, 545, 1010, FLOOR_Y - 2);
  ctx.quadraticCurveTo(1160, 585, 1280, FLOOR_Y - 10);
  ctx.lineTo(1280, FLOOR_Y);
  ctx.closePath();
  ctx.fill();

  // The yard floor: grass strip over packed dirt.
  ctx.fillStyle = '#6abe4f';
  ctx.fillRect(0, FLOOR_Y, VIEW_W, 14);
  ctx.fillStyle = '#8a5a33';
  ctx.fillRect(0, FLOOR_Y + 14, VIEW_W, VIEW_H - FLOOR_Y - 14);
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  for (let x = 12; x < VIEW_W; x += 46) {
    ctx.fillRect(x, FLOOR_Y + 34 + ((x * 7) % 23), 16, 5);
  }
  ctx.fillStyle = '#57a047';
  for (let x = 6; x < VIEW_W; x += 31) {
    ctx.fillRect(x, FLOOR_Y - 4, 3, 6);
    ctx.fillRect(x + 5, FLOOR_Y - 2, 3, 4);
  }
}

export function drawHeightRuler(ctx, bestHeight) {
  const x = VIEW_W - 34;
  ctx.save();
  ctx.strokeStyle = 'rgba(30,50,80,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, FLOOR_Y);
  ctx.lineTo(x, 120);
  ctx.stroke();
  ctx.fillStyle = 'rgba(30,50,80,0.75)';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'right';
  for (let m = 1; m <= 5; m++) {
    const y = FLOOR_Y - m * 100;
    ctx.fillRect(x - 12, y, 12, 3);
    ctx.fillText(`${m}m`, x - 16, y + 4);
  }
  if (bestHeight > 30) {
    const y = FLOOR_Y - bestHeight;
    ctx.strokeStyle = '#ff5d8f';
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(150, y);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ff5d8f';
    ctx.textAlign = 'left';
    ctx.fillText('BEST', 154, y - 6);
  }
  ctx.restore();
}

function drawBoxTexture(ctx, body, mat) {
  const w = body.w;
  const h = body.h;
  ctx.fillStyle = mat.fill;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.lineWidth = 3;
  ctx.strokeStyle = mat.edge;
  ctx.strokeRect(-w / 2 + 1.5, -h / 2 + 1.5, w - 3, h - 3);
  if (body.material === 'wood' || body.material === 'plank') {
    ctx.beginPath();
    ctx.moveTo(-w / 2, -h / 2); ctx.lineTo(w / 2, h / 2);
    ctx.moveTo(w / 2, -h / 2); ctx.lineTo(-w / 2, h / 2);
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(120,70,10,0.45)';
    ctx.stroke();
  } else if (body.material === 'brick') {
    ctx.strokeStyle = 'rgba(255,235,220,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-w / 2, 0); ctx.lineTo(w / 2, 0);
    ctx.moveTo(0, -h / 2); ctx.lineTo(0, 0);
    ctx.moveTo(-w / 4, 0); ctx.lineTo(-w / 4, h / 2);
    ctx.moveTo(w / 4, 0); ctx.lineTo(w / 4, h / 2);
    ctx.stroke();
  } else if (body.material === 'steel') {
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (const [cx, cy] of [[-w / 2 + 8, -h / 2 + 8], [w / 2 - 8, -h / 2 + 8], [-w / 2 + 8, h / 2 - 8], [w / 2 - 8, h / 2 - 8]]) {
      ctx.beginPath(); ctx.arc(cx, cy, 3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(-w / 2 + 4, -h / 2 + 4, w - 8, 7);
  } else if (body.material === 'glass') {
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.moveTo(-w / 4, h / 2 - 3);
    ctx.lineTo(w / 6, -h / 2 + 3);
    ctx.lineTo(w / 3, -h / 2 + 3);
    ctx.lineTo(-w / 12, h / 2 - 3);
    ctx.closePath();
    ctx.fill();
  } else if (body.material === 'bomb') {
    ctx.fillStyle = '#ffd92e';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('BOOM', 0, 1);
    ctx.fillStyle = '#ff8c42';
    ctx.beginPath(); ctx.arc(w / 2 - 6, -h / 2 + 2, 5, 0, Math.PI * 2); ctx.fill();
  }
}

function drawCircleTexture(ctx, body, mat, time) {
  ctx.fillStyle = mat.fill;
  ctx.beginPath(); ctx.arc(0, 0, body.r, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = mat.edge;
  ctx.stroke();
  if (body.material === 'rubber') {
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, body.r * 0.62, -0.4, 1.5); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath(); ctx.arc(-body.r * 0.35, -body.r * 0.4, 4, 0, Math.PI * 2); ctx.fill();
  } else if (body.material === 'bowling') {
    ctx.fillStyle = 'rgba(10,8,40,0.65)';
    for (const [cx, cy] of [[-5, -6], [6, -2], [0, 7]]) {
      ctx.beginPath(); ctx.arc(cx, cy, 3.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.arc(-body.r * 0.4, -body.r * 0.45, 4.5, 0, Math.PI * 2); ctx.fill();
  } else if (body.material === 'wheel') {
    ctx.strokeStyle = '#c8d2e0';
    ctx.lineWidth = 5;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * -body.r * 0.78, Math.sin(a) * -body.r * 0.78);
      ctx.lineTo(Math.cos(a) * body.r * 0.78, Math.sin(a) * body.r * 0.78);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffd92e';
    ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = mat.edge;
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (body.material === 'balloon') {
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.arc(-body.r * 0.35, -body.r * 0.4, 5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(90,60,10,0.7)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, body.r);
    ctx.quadraticCurveTo(5, body.r + 10, 0, body.r + 18);
    ctx.stroke();
  } else if (body.material === 'star') {
    const pulse = 1 + Math.sin(time * 5 + body.id) * 0.08;
    ctx.save();
    ctx.scale(pulse, pulse);
    ctx.fillStyle = mat.fill;
    ctx.strokeStyle = mat.edge;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rr = i % 2 === 0 ? body.r + 5 : body.r * 0.52;
      const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
      const px = Math.cos(a) * rr;
      const py = Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

export function drawBody(ctx, body, time) {
  const mat = MATERIALS[body.material] ?? MATERIALS.wood;
  ctx.save();
  ctx.translate(body.x, body.y);
  ctx.rotate(body.angle);
  // Soft drop shadow for dynamic pieces.
  ctx.fillStyle = 'rgba(20,40,20,0.18)';
  if (body.kind === 'circle') {
    ctx.beginPath(); ctx.ellipse(3, body.r * 0.55, body.r * 0.9, body.r * 0.4, 0, 0, Math.PI * 2); ctx.fill();
  }
  if (body.kind === 'circle') drawCircleTexture(ctx, body, mat, time);
  else drawBoxTexture(ctx, body, mat);
  ctx.restore();
}

export function drawStaticBody(ctx, body) {
  ctx.save();
  ctx.translate(body.x, body.y);
  ctx.rotate(body.angle);
  if (body.tag === 'ramp') {
    ctx.fillStyle = '#b0763a';
    ctx.fillRect(-body.w / 2, -body.h / 2, body.w, body.h);
    ctx.fillStyle = '#6abe4f';
    ctx.fillRect(-body.w / 2, -body.h / 2, body.w, 7);
    ctx.strokeStyle = '#7a4d21';
    ctx.lineWidth = 3;
    ctx.strokeRect(-body.w / 2 + 1.5, -body.h / 2 + 1.5, body.w - 3, body.h - 3);
  } else if (body.tag === 'platform') {
    ctx.fillStyle = '#a9805a';
    ctx.fillRect(-body.w / 2, -body.h / 2, body.w, body.h);
    ctx.fillStyle = '#7c5a38';
    ctx.fillRect(-body.w / 2, body.h / 2 - 6, body.w, 6);
  }
  ctx.restore();
}

export function drawCannon(ctx, x, y, angle, cooldown) {
  ctx.save();
  ctx.translate(x, y);
  // Base and wheels of the toy cannon.
  ctx.fillStyle = '#5b4bdb';
  roundRect(ctx, -34, -6, 68, 22, 8);
  ctx.fill();
  ctx.fillStyle = '#39404d';
  ctx.beginPath(); ctx.arc(-20, 20, 12, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(20, 20, 12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd92e';
  ctx.beginPath(); ctx.arc(-20, 20, 5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(20, 20, 5, 0, Math.PI * 2); ctx.fill();
  // Barrel.
  ctx.rotate(angle);
  const grad = ctx.createLinearGradient(0, -13, 0, 13);
  grad.addColorStop(0, '#8d99ae');
  grad.addColorStop(0.5, '#4a5568');
  grad.addColorStop(1, '#2d3748');
  ctx.fillStyle = grad;
  roundRect(ctx, 0, -13, 62, 26, 9);
  ctx.fill();
  ctx.fillStyle = cooldown > 0 ? '#ff8c42' : '#ffd92e';
  ctx.beginPath(); ctx.arc(62, 0, 6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
