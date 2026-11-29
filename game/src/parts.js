// parts.js - the buildable pieces of CrashLab and the ready-made
// constructions a player can drop in with one click. Every part is a
// physics body plus a material that says how it looks and behaves.

import { Body } from './physics.js';

export const MATERIALS = {
  wood:   { label: 'Wood Crate',  fill: '#e8a34c', edge: '#9c6420', density: 0.9,  restitution: 0.22, friction: 0.7 },
  brick:  { label: 'Brick Block', fill: '#d84f3d', edge: '#8e2f22', density: 1.5,  restitution: 0.12, friction: 0.85 },
  steel:  { label: 'Steel Block', fill: '#7d8ea3', edge: '#46566b', density: 2.4,  restitution: 0.3,  friction: 0.45 },
  glass:  { label: 'Glass Pane',  fill: '#9fe8f2', edge: '#4aa7b8', density: 0.7,  restitution: 0.35, friction: 0.25 },
  plank:  { label: 'Long Plank',  fill: '#f2c14e', edge: '#a87c1e', density: 0.8,  restitution: 0.2,  friction: 0.65 },
  rubber: { label: 'Bouncy Ball', fill: '#ff5d8f', edge: '#b92c5c', density: 0.6,  restitution: 0.88, friction: 0.5 },
  bowling:{ label: 'Bowling Ball',fill: '#5b4bdb', edge: '#2f2685', density: 2.6,  restitution: 0.35, friction: 0.35 },
  balloon:{ label: 'Balloon',     fill: '#ffb340', edge: '#c47b12', density: 0.25, restitution: 0.6,  friction: 0.3 },
  bomb:   { label: 'Powder Keg',  fill: '#3a3f4a', edge: '#14161c', density: 1.1,  restitution: 0.2,  friction: 0.6 },
  wheel:  { label: 'Wheel',       fill: '#39404d', edge: '#171a20', density: 1.0,  restitution: 0.45, friction: 0.9 },
  star:   { label: 'Star Prize',  fill: '#ffd92e', edge: '#d99a06', density: 0.8,  restitution: 0.5,  friction: 0.5 },
};

export const SPAWN_TOOLS = [
  { id: 'wood', kind: 'box', w: 46, h: 46 },
  { id: 'brick', kind: 'box', w: 58, h: 30 },
  { id: 'steel', kind: 'box', w: 44, h: 44 },
  { id: 'glass', kind: 'box', w: 52, h: 36 },
  { id: 'plank', kind: 'box', w: 150, h: 18 },
  { id: 'rubber', kind: 'circle', r: 21 },
  { id: 'bowling', kind: 'circle', r: 19 },
  { id: 'wheel', kind: 'circle', r: 23 },
  { id: 'balloon', kind: 'circle', r: 22 },
  { id: 'bomb', kind: 'box', w: 40, h: 40 },
];

export function makePart(materialId, x, y, options = {}) {
  const tool = SPAWN_TOOLS.find((t) => t.id === materialId) ?? SPAWN_TOOLS[0];
  const mat = MATERIALS[materialId];
  const body = new Body(tool.kind, x, y, {
    w: options.w ?? tool.w,
    h: options.h ?? tool.h,
    r: options.r ?? tool.r,
    angle: options.angle ?? 0,
    vx: options.vx ?? 0,
    vy: options.vy ?? 0,
    va: options.va ?? 0,
    density: mat.density,
    restitution: mat.restitution,
    friction: mat.friction,
    material: materialId,
  });
  return body;
}

export function makeStar(x, y) {
  const mat = MATERIALS.star;
  const body = new Body('circle', x, y, {
    r: 17,
    density: mat.density,
    restitution: mat.restitution,
    friction: mat.friction,
    material: 'star',
    tag: 'star',
  });
  return body;
}

// --- Ready-made constructions -------------------------------------
// Each builder adds a little stack of parts at (x, groundY), where
// groundY is the top surface of the floor the stack stands on.

function stackBox(world, material, x, y, w, h, angle = 0) {
  const mat = MATERIALS[material];
  const body = new Body('box', x, y, {
    w, h, angle,
    density: mat.density, restitution: mat.restitution, friction: mat.friction,
    material,
  });
  world.add(body);
  return body;
}

export function buildTower(world, x, groundY) {
  const floors = 6;
  for (let i = 0; i < floors; i++) {
    const y = groundY - 23 - i * 46;
    stackBox(world, i % 2 ? 'brick' : 'wood', x, y, 46, 46);
  }
  const star = makeStar(x, groundY - floors * 46 - 20);
  world.add(star);
  return star;
}

export function buildPyramid(world, x, groundY) {
  const rows = 4;
  for (let row = 0; row < rows; row++) {
    const count = rows - row;
    const y = groundY - 15 - row * 30;
    for (let i = 0; i < count; i++) {
      const px = x + (i - (count - 1) / 2) * 60;
      stackBox(world, 'brick', px, y, 58, 30);
    }
  }
  const star = makeStar(x, groundY - rows * 30 - 22);
  world.add(star);
  return star;
}

export function buildCastle(world, x, groundY) {
  // Two towers, a long plank bridge resting on both tower tops and a
  // little keep in the middle. The bridge spans past both towers so
  // it sits supported at each end, never wedged against a cap piece.
  for (const side of [-120, 120]) {
    for (let i = 0; i < 4; i++) {
      stackBox(world, 'steel', x + side, groundY - 22 - i * 44, 44, 44);
    }
  }
  stackBox(world, 'plank', x, groundY - 4 * 44 - 8, 290, 18);
  for (let i = 0; i < 2; i++) {
    stackBox(world, 'wood', x, groundY - 23 - i * 46, 46, 46);
  }
  stackBox(world, 'glass', x - 40, groundY - 18, 52, 36);
  stackBox(world, 'glass', x + 40, groundY - 18, 52, 36);
  const star = makeStar(x, groundY - 4 * 44 - 26);
  world.add(star);
  return star;
}

export function buildCar(world, x, groundY) {
  const bodyY = groundY - 52;
  const chassis = stackBox(world, 'steel', x, bodyY, 132, 26);
  const cabin = stackBox(world, 'glass', x - 8, bodyY - 26, 62, 26);
  const mat = MATERIALS.wheel;
  const wheels = [];
  for (const side of [-44, 44]) {
    const wheel = new Body('circle', x + side, groundY - 23, {
      r: 23, density: mat.density, restitution: mat.restitution,
      friction: mat.friction, material: 'wheel',
    });
    world.add(wheel);
    wheels.push(wheel);
  }
  return { chassis, wheels, cabin };
}

export function buildBridge(world, x, groundY) {
  for (const side of [-110, 110]) {
    for (let i = 0; i < 2; i++) {
      stackBox(world, 'brick', x + side, groundY - 15 - i * 30, 58, 30);
    }
  }
  stackBox(world, 'plank', x, groundY - 68, 250, 18);
  stackBox(world, 'plank', x, groundY - 86, 170, 18);
}

export function buildDominoes(world, x, groundY) {
  const made = [];
  for (let i = 0; i < 8; i++) {
    made.push(stackBox(world, i % 2 ? 'glass' : 'wood', x + i * 46, groundY - 30, 16, 60));
  }
  return made;
}

export const BUILDERS = {
  tower: { label: 'Tower', build: buildTower },
  pyramid: { label: 'Pyramid', build: buildPyramid },
  castle: { label: 'Castle', build: buildCastle },
  car: { label: 'Car', build: (w, x, g) => buildCar(w, x, g) },
  bridge: { label: 'Bridge', build: buildBridge },
  dominoes: { label: 'Dominoes', build: buildDominoes },
};
