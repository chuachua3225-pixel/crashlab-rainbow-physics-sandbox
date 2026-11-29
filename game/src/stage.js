// stage.js — the yard itself: ground, walls, the cannon, the goal ring
// and the demo scene that greets the player.

import { BODY_BOX, makeBody } from './physics.js';
import { buildCar, buildPyramid, buildTower, spawnPart } from './catalog.js';

export const WORLD_W = 1600;
export const WORLD_H = 900;
export const GROUND_Y = 800;

export function makeGround(world) {
  const ground = makeBody({
    shape: BODY_BOX, x: WORLD_W / 2, y: GROUND_Y + 40, w: WORLD_W + 400, h: 80,
    static: true, friction: 0.95, restitution: 0.05,
    material: 'stone', label: 'Ground',
  });
  world.add(ground);
  for (const side of [-1, 1]) {
    const wall = makeBody({
      shape: BODY_BOX, x: WORLD_W / 2 + side * (WORLD_W / 2 + 60), y: WORLD_H / 2,
      w: 80, h: WORLD_H * 2, static: true, friction: 0.4, restitution: 0.2,
      material: 'steel', label: 'Wall',
    });
    world.add(wall);
  }
  return ground;
}

export function makeGoalRing(world, x, y) {
  // A hoop of three short steel bars: park a star inside to score.
  const mk = (dx, dy, w, h, angle) => {
    const bar = makeBody({
      shape: BODY_BOX, x: x + dx, y: y + dy, w, h, angle,
      static: true, friction: 0.5, restitution: 0.2,
      material: 'gold', label: 'Goal ring',
    });
    world.add(bar);
    return bar;
  };
  mk(-52, 20, 14, 90, 0.35);
  mk(52, 20, 14, 90, -0.35);
  mk(0, 62, 110, 14, 0);
  return { x, y };
}

export function makeCannon(world, x, y) {
  const base = makeBody({
    shape: BODY_BOX, x, y, w: 64, h: 40, static: true,
    friction: 0.9, restitution: 0.05, material: 'steel', label: 'Cannon base',
  });
  world.add(base);
  return {
    x, y: y - 26, angle: -0.55, power: 900, cooldown: 0,
    fire(worldRef, spawnFn) {
      if (this.cooldown > 0) return null;
      this.cooldown = 0.45;
      const mx = this.x + Math.cos(this.angle) * 52;
      const my = this.y + Math.sin(this.angle) * 52;
      const ball = spawnFn(worldRef, 'bowling', mx, my);
      ball.vx = Math.cos(this.angle) * this.power;
      ball.vy = Math.sin(this.angle) * this.power;
      ball.data.partId = 'cannonball';
      return ball;
    },
  };
}

export function makeRamp(world, x, groundY, flip = false) {
  const ramp = makeBody({
    shape: BODY_BOX, x, y: groundY - 42, w: 260, h: 22, angle: flip ? 0.32 : -0.32,
    static: true, friction: 0.25, restitution: 0.05,
    material: 'steel', label: 'Ramp',
  });
  world.add(ramp);
  return ramp;
}

export function buildDemoScene(world) {
  makeGround(world);
  buildTower(world, 1060, GROUND_Y);
  buildPyramid(world, 420, GROUND_Y);
  const car = buildCar(world, 700, GROUND_Y);
  spawnPart(world, 'keg', 1180, GROUND_Y - 26);
  spawnPart(world, 'balloon', 250, GROUND_Y - 200);
  spawnPart(world, 'ball', 560, GROUND_Y - 160);
  return { car };
}

export function countStarsInGoal(world, goal) {
  let n = 0;
  for (const b of world.bodies) {
    if (b.data.special !== 'star') continue;
    if (Math.abs(b.x - goal.x) < 60 && Math.abs(b.y - goal.y) < 70) n++;
  }
  return n;
}

export function tallestHeight(world) {
  let top = GROUND_Y;
  for (const b of world.bodies) {
    if (b.isStatic || b.data.floaty) continue; // balloons do not count
    if (b.y < top) top = b.y;
  }
  return Math.max(0, (GROUND_Y - top) / 50); // metres, 50px = 1m
}
