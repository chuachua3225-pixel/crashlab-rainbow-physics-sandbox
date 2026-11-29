// render.js — canvas drawing: rainbow materials, impact sparks,
// explosion flashes and the cannon, all in flat colours with texture marks.

import { BODY_CIRCLE } from './physics.js';
import { MATERIALS } from './catalog.js';
import { GROUND_Y, WORLD_H, WORLD_W } from './stage.js';

const RAINBOW = ['#ff5d5d', '#ff9f43', '#ffd94d', '#7ed957', '#4db8ff', '#b06bff'];

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.sparks = [];
    this.flashes = [];
    this.shake = 0;
    this.banner = '';
    this.bannerTime = 0;
  }

  addSparks(x, y, strength) {
    const n = Math.min(14, 3 + Math.floor(strength / 60));
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 60 + Math.random() * strength * 0.5;
      this.sparks.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 80,
        life: 0.45, color: RAINBOW[i % RAINBOW.length], size: 2 + Math.random() * 3,
      });
    }
  }

  addFlash(x, y, radius) {
    this.flashes.push({ x, y, radius, life: 0.35, max: 0.35 });
    this.shake = Math.min(16, this.shake + 9);
  }

  showBanner(text) {
    this.banner = text;
    this.bannerTime = 2.4;
  }

  draw(world, cannon, goal, dt) {
    const ctx = this.ctx;
    const W = this.canvas.width;
    const H = this.canvas.height;
    const scale = Math.min(W / WORLD_W, H / WORLD_H);
    const ox = (W - WORLD_W * scale) / 2 + (Math.random() - 0.5) * this.shake;
    const oy = (H - WORLD_H * scale) / 2 + (Math.random() - 0.5) * this.shake;
    this.shake *= 0.86;

    // Sky: soft vertical wash with drifting clouds.
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#8ed8ff');
    sky.addColorStop(0.7, '#d8f4ff');
    sky.addColorStop(1, '#fff3cf');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);
    this.drawClouds(world.time);
    this.drawBackdrop();
    this.drawGoal(goal, world.time);
    for (const body of world.bodies) this.drawBody(body);
    this.drawCannon(cannon);
    this.drawEffects(dt);
    ctx.restore();

    if (this.bannerTime > 0) {
      this.bannerTime -= dt;
      ctx.save();
      ctx.globalAlpha = Math.min(1, this.bannerTime);
      ctx.font = 'bold 44px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = '#33334d';
      ctx.lineWidth = 8;
      const cx = W / 2;
      const cy = H * 0.3;
      ctx.strokeText(this.banner, cx, cy);
      ctx.fillText(this.banner, cx, cy);
      ctx.restore();
    }
  }

  drawClouds(time) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 5; i++) {
      const x = ((i * 360 + time * 12) % (WORLD_W + 240)) - 120;
      const y = 60 + (i % 3) * 55;
      ctx.beginPath();
      ctx.ellipse(x, y, 70, 24, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 45, y + 6, 50, 18, 0, 0, Math.PI * 2);
      ctx.ellipse(x - 48, y + 8, 44, 15, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawBackdrop() {
    const ctx = this.ctx;
    // Rolling hills behind the yard.
    ctx.fillStyle = '#a5dd8f';
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    for (let x = 0; x <= WORLD_W; x += 100) {
      ctx.lineTo(x, GROUND_Y - 130 - Math.sin(x * 0.006) * 60 - (x % 300 === 0 ? 40 : 0));
    }
    ctx.lineTo(WORLD_W, GROUND_Y);
    ctx.closePath();
    ctx.fill();
    // Grass strip and rainbow fence posts along the ground line.
    ctx.fillStyle = '#6fbf5a';
    ctx.fillRect(-200, GROUND_Y, WORLD_W + 400, 12);
    ctx.fillStyle = '#5a4632';
    ctx.fillRect(-200, GROUND_Y + 12, WORLD_W + 400, WORLD_H - GROUND_Y);
    for (let i = 0; i <= 16; i++) {
      ctx.fillStyle = RAINBOW[i % RAINBOW.length];
      ctx.fillRect(i * 100 - 4, GROUND_Y - 4, 8, 10);
    }
  }

  drawGoal(goal, time) {
    if (!goal) return;
    const ctx = this.ctx;
    const pulse = 1 + Math.sin(time * 3) * 0.06;
    ctx.save();
    ctx.translate(goal.x, goal.y);
    ctx.scale(pulse, pulse);
    ctx.strokeStyle = '#ffb800';
    ctx.lineWidth = 6;
    ctx.setLineDash([14, 10]);
    ctx.strokeRect(-62, -58, 124, 124);
    ctx.setLineDash([]);
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#8a5a00';
    ctx.fillText('GOAL', 0, -72);
    ctx.restore();
  }

  drawBody(b) {
    const ctx = this.ctx;
    const mat = MATERIALS[b.material] || MATERIALS.wood;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle);
    ctx.fillStyle = mat.color;
    ctx.strokeStyle = mat.edge;
    ctx.lineWidth = 3;
    if (b.shape === BODY_CIRCLE) {
      ctx.beginPath();
      ctx.arc(0, 0, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      this.drawCircleDetail(b, mat);
    } else {
      ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
      ctx.strokeRect(-b.w / 2, -b.h / 2, b.w, b.h);
      this.drawBoxDetail(b, mat);
    }
    ctx.restore();
    if (b.data.special === 'star') this.drawStar(b);
  }

  drawBoxDetail(b, mat) {
    const ctx = this.ctx;
    ctx.save();
    if (b.material === 'wood') {
      ctx.strokeStyle = 'rgba(120,72,20,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-b.w / 2 + 6, -b.h / 4);
      ctx.lineTo(b.w / 2 - 6, -b.h / 4);
      ctx.moveTo(-b.w / 2 + 6, b.h / 4);
      ctx.lineTo(b.w / 2 - 6, b.h / 4);
      ctx.stroke();
    } else if (b.material === 'brick') {
      ctx.strokeStyle = 'rgba(90,30,20,0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-b.w / 2, 0);
      ctx.lineTo(b.w / 2, 0);
      ctx.moveTo(0, -b.h / 2);
      ctx.lineTo(0, 0);
      ctx.moveTo(0, 0);
      ctx.lineTo(0, b.h / 2);
      ctx.stroke();
    } else if (b.material === 'glass') {
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.moveTo(-b.w / 2 + 6, b.h / 2 - 6);
      ctx.lineTo(-b.w / 6, -b.h / 2 + 6);
      ctx.lineTo(0, -b.h / 2 + 6);
      ctx.lineTo(-b.w / 2 + 16, b.h / 2 - 6);
      ctx.closePath();
      ctx.fill();
    } else if (b.material === 'steel') {
      ctx.fillStyle = 'rgba(40,55,70,0.6)';
      for (const [cx, cy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        ctx.beginPath();
        ctx.arc(cx * (b.w / 2 - 8), cy * (b.h / 2 - 8), 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (b.data.special === 'keg') {
      ctx.fillStyle = '#33334d';
      ctx.fillRect(-b.w / 2, -6, b.w, 12);
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffdf3c';
      ctx.fillText('★', 0, 7);
    }
    ctx.restore();
  }

  drawCircleDetail(b, mat) {
    const ctx = this.ctx;
    if (b.data.partId === 'wheel' || b.label === 'Car wheel') {
      ctx.strokeStyle = mat.edge;
      ctx.lineWidth = 4;
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * b.r * 0.85, Math.sin(a) * b.r * 0.85);
        ctx.stroke();
      }
      ctx.fillStyle = '#5d7186';
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();
    } else if (b.data.special === 'balloon') {
      ctx.strokeStyle = '#b57e1e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, b.r);
      ctx.quadraticCurveTo(6, b.r + 16, 0, b.r + 30);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.ellipse(-b.r * 0.35, -b.r * 0.4, b.r * 0.22, b.r * 0.32, -0.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (b.material === 'rubber') {
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.arc(-b.r * 0.3, -b.r * 0.35, b.r * 0.18, 0, Math.PI * 2);
      ctx.fill();
    } else if (b.material === 'stone') {
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      for (const [ox, oy] of [[-0.3, -0.2], [0.25, 0.1], [0, 0.35]]) {
        ctx.beginPath();
        ctx.arc(ox * b.r, oy * b.r, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  drawStar(b) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle);
    ctx.fillStyle = '#ffd94d';
    ctx.strokeStyle = '#c39a12';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rr = i % 2 === 0 ? b.r + 7 : (b.r + 7) * 0.5;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const px = Math.cos(a) * rr;
      const py = Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  drawCannon(cannon) {
    if (!cannon) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(cannon.x, cannon.y);
    ctx.rotate(cannon.angle);
    ctx.fillStyle = '#33334d';
    ctx.fillRect(0, -11, 58, 22);
    ctx.fillStyle = '#55556e';
    ctx.fillRect(44, -13, 14, 26);
    ctx.restore();
    ctx.save();
    ctx.translate(cannon.x, cannon.y + 26);
    ctx.fillStyle = '#8a5a28';
    ctx.beginPath();
    ctx.arc(-16, 14, 13, 0, Math.PI * 2);
    ctx.arc(16, 14, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawEffects(dt) {
    const ctx = this.ctx;
    for (const f of this.flashes) {
      f.life -= dt;
      const t = Math.max(0, f.life / f.max);
      ctx.save();
      ctx.globalAlpha = t * 0.85;
      const grad = ctx.createRadialGradient(f.x, f.y, 4, f.x, f.y, f.radius);
      grad.addColorStop(0, '#fff6c9');
      grad.addColorStop(0.4, '#ffb03a');
      grad.addColorStop(1, 'rgba(255,80,40,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    this.flashes = this.flashes.filter((f) => f.life > 0);
    for (const s of this.sparks) {
      s.life -= dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 700 * dt;
      ctx.fillStyle = s.color;
      ctx.fillRect(s.x - s.size / 2, s.y - s.size / 2, s.size, s.size);
    }
    this.sparks = this.sparks.filter((s) => s.life > 0);
  }
}
