// input.js — mouse tools: grab and fling pieces, place new parts,
// blast them apart, or erase them. Keyboard drives the car and cannon.

import { BODY_CIRCLE, explode, wakeAround } from './physics.js';
import { spawnPart } from './catalog.js';
import { WORLD_H, WORLD_W } from './stage.js';

export const TOOLS = ['grab', 'place', 'blast', 'erase'];

export class InputHandler {
  constructor(canvas, world, hooks) {
    this.canvas = canvas;
    this.world = world;
    this.hooks = hooks; // {onBlast, onSpawn, onErase}
    this.tool = 'grab';
    this.partId = 'crate';
    this.dragBody = null;
    this.dragOffset = { x: 0, y: 0 };
    this.lastPos = { x: 0, y: 0 };
    this.mouseVel = { x: 0, y: 0 };
    this.mouse = { x: 0, y: 0 };
    this.keys = new Set();
    this.bind();
  }

  toWorld(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const px = (clientX - rect.left) / rect.width * this.canvas.width;
    const py = (clientY - rect.top) / rect.height * this.canvas.height;
    const scale = Math.min(this.canvas.width / WORLD_W, this.canvas.height / WORLD_H);
    const ox = (this.canvas.width - WORLD_W * scale) / 2;
    const oy = (this.canvas.height - WORLD_H * scale) / 2;
    return { x: (px - ox) / scale, y: (py - oy) / scale };
  }

  bodyAt(x, y) {
    const list = this.world.bodies;
    for (let i = list.length - 1; i >= 0; i--) {
      const b = list[i];
      if (b.isStatic) continue;
      if (b.shape === BODY_CIRCLE) {
        if (Math.hypot(b.x - x, b.y - y) <= b.r + 4) return b;
      } else {
        const c = Math.cos(-b.angle);
        const s = Math.sin(-b.angle);
        const dx = x - b.x;
        const dy = y - b.y;
        const lx = dx * c - dy * s;
        const ly = dx * s + dy * c;
        if (Math.abs(lx) <= b.w / 2 + 4 && Math.abs(ly) <= b.h / 2 + 4) return b;
      }
    }
    return null;
  }

  bind() {
    const el = this.canvas;
    el.addEventListener('pointerdown', (e) => {
      const p = this.toWorld(e.clientX, e.clientY);
      this.mouse = p;
      this.lastPos = p;
      this.mouseVel = { x: 0, y: 0 };
      if (this.tool === 'grab') {
        const b = this.bodyAt(p.x, p.y);
        if (b) {
          this.dragBody = b;
          b.asleep = false;
          b.sleepy = 0;
          this.dragOffset = { x: b.x - p.x, y: b.y - p.y };
          el.setPointerCapture(e.pointerId);
        }
      } else if (this.tool === 'place') {
        const body = spawnPart(this.world, this.partId, p.x, p.y, Math.random() * 0.2 - 0.1);
        wakeAround(this.world, p.x, p.y, 160);
        if (this.hooks.onSpawn) this.hooks.onSpawn(body);
      } else if (this.tool === 'blast') {
        explode(this.world, p.x, p.y, 240, 620);
        if (this.hooks.onBlast) this.hooks.onBlast(p.x, p.y, 240);
      } else if (this.tool === 'erase') {
        const b = this.bodyAt(p.x, p.y);
        if (b) {
          this.world.remove(b);
          if (this.hooks.onErase) this.hooks.onErase(b);
        }
      }
    });
    el.addEventListener('pointermove', (e) => {
      const p = this.toWorld(e.clientX, e.clientY);
      this.mouseVel = { x: (p.x - this.lastPos.x) * 22, y: (p.y - this.lastPos.y) * 22 };
      this.mouse = p;
      this.lastPos = p;
      if (this.dragBody) {
        const b = this.dragBody;
        b.x = p.x + this.dragOffset.x;
        b.y = p.y + this.dragOffset.y;
        b.vx = this.mouseVel.x;
        b.vy = this.mouseVel.y;
        b.asleep = false;
      }
    });
    const release = () => {
      if (this.dragBody) {
        this.dragBody.vx = this.mouseVel.x * 1.6;
        this.dragBody.vy = this.mouseVel.y * 1.6;
        this.dragBody = null;
      }
    };
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code);
      if (this.hooks.onKey) this.hooks.onKey(e.code, true);
      if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      if (this.hooks.onKey) this.hooks.onKey(e.code, false);
    });
  }

  driveCar(car, dt) {
    if (!car) return;
    let motor = 0;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) motor = 11;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) motor = -11;
    for (const wheel of car.wheels) wheel.data.motor = motor;
    if (this.keys.has('ArrowUp') || this.keys.has('KeyW')) {
      // A hop: a little lift so the car can climb out of a pile.
      if (Math.random() < dt * 2) car.chassis.vy -= 130;
    }
  }
}
