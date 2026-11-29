// catalog.js — the parts shelf: materials, spawnable pieces and the
// one-click constructions the player can drop into the yard.

import { BODY_BOX, BODY_CIRCLE, makeBody } from './physics.js';

export const MATERIALS = {
  wood:   { name: 'Wood',   color: '#c98d4b', edge: '#8a5a28', density: 1.0, friction: 0.75, restitution: 0.08, health: 260 },
  brick:  { name: 'Brick',  color: '#d95f4b', edge: '#93382a', density: 1.7, friction: 0.85, restitution: 0.05, health: 520 },
  steel:  { name: 'Steel',  color: '#9fb4c7', edge: '#5d7186', density: 2.6, friction: 0.45, restitution: 0.18, health: 1600 },
  glass:  { name: 'Glass',  color: '#a8e2f0', edge: '#5fa8bf', density: 0.9, friction: 0.3, restitution: 0.22, health: 90 },
  rubber: { name: 'Rubber', color: '#f2b13c', edge: '#b57e1e', density: 0.8, friction: 0.95, restitution: 0.72, health: 700 },
  ice:    { name: 'Ice',    color: '#dff6ff', edge: '#9fd3e8', density: 0.95, friction: 0.06, restitution: 0.12, health: 160 },
  stone:  { name: 'Stone',  color: '#8d8d99', edge: '#55555f', density: 2.2, friction: 0.9, restitution: 0.04, health: 1100 },
  gold:   { name: 'Gold',   color: '#ffd94d', edge: '#c39a12', density: 3.2, friction: 0.55, restitution: 0.1, health: 2000 },
};

export const PARTS = [
  { id: 'crate',  name: 'Crate',  shape: BODY_BOX, w: 46, h: 46, material: 'wood' },
  { id: 'plank',  name: 'Plank',  shape: BODY_BOX, w: 120, h: 22, material: 'wood' },
  { id: 'beam',   name: 'Beam',   shape: BODY_BOX, w: 200, h: 24, material: 'steel' },
  { id: 'brick',  name: 'Brick',  shape: BODY_BOX, w: 62, h: 30, material: 'brick' },
  { id: 'pane',   name: 'Pane',   shape: BODY_BOX, w: 54, h: 54, material: 'glass' },
  { id: 'block',  name: 'Block',  shape: BODY_BOX, w: 52, h: 52, material: 'stone' },
  { id: 'ball',   name: 'Ball',   shape: BODY_CIRCLE, r: 24, material: 'rubber' },
  { id: 'bowling', name: 'Bowling ball', shape: BODY_CIRCLE, r: 27, material: 'stone' },
  { id: 'wheel',  name: 'Wheel',  shape: BODY_CIRCLE, r: 26, material: 'wood' },
  { id: 'keg',    name: 'Powder keg', shape: BODY_BOX, w: 40, h: 52, material: 'wood', special: 'keg' },
  { id: 'balloon', name: 'Balloon', shape: BODY_CIRCLE, r: 25, material: 'rubber', special: 'balloon' },
  { id: 'star',   name: 'Star',   shape: BODY_CIRCLE, r: 21, material: 'gold', special: 'star' },
];

export function spawnPart(world, partId, x, y, angle = 0) {
  const spec = PARTS.find((p) => p.id === partId) || PARTS[0];
  const mat = MATERIALS[spec.material];
  const body = makeBody({
    shape: spec.shape,
    x, y,
    w: spec.w, h: spec.h, r: spec.r,
    angle,
    density: mat.density,
    friction: mat.friction,
    restitution: mat.restitution,
    material: spec.material,
    health: mat.health,
    label: spec.name,
    data: { partId: spec.id, special: spec.special || null, floaty: spec.special === 'balloon' },
  });
  world.add(body);
  return body;
}

// ---- one-click constructions -------------------------------------------

export function buildTower(world, cx, groundY) {
  // Each storey is a pair of crates with a plank laid across the top:
  // 46px of crate plus 22px of plank, so storeys step up by 68px.
  const rows = 6;
  const step = 68;
  for (let i = 0; i < rows; i++) {
    const y = groundY - 23 - i * step;
    spawnPart(world, 'crate', cx - 26, y);
    spawnPart(world, 'crate', cx + 26, y);
    spawnPart(world, 'plank', cx, y - 34);
  }
  spawnPart(world, 'star', cx, groundY - rows * step - 24);
}

export function buildPyramid(world, cx, groundY) {
  const rows = 5;
  for (let row = 0; row < rows; row++) {
    const count = rows - row;
    const y = groundY - 26 - row * 53;
    for (let i = 0; i < count; i++) {
      const x = cx + (i - (count - 1) / 2) * 54;
      spawnPart(world, row % 2 ? 'block' : 'crate', x, y);
    }
  }
  spawnPart(world, 'star', cx, groundY - rows * 53 - 26);
}

export function buildCastle(world, cx, groundY) {
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      spawnPart(world, 'brick', cx + side * 130, groundY - 15 - i * 31);
      spawnPart(world, 'brick', cx + side * 66, groundY - 15 - i * 31);
    }
    spawnPart(world, 'block', cx + side * 98, groundY - 4 * 31 - 26);
  }
  const roof = spawnPart(world, 'plank', cx, groundY - 4 * 31 - 52 - 12);
  roof.w = 330;
  spawnPart(world, 'pane', cx, groundY - 27);
  spawnPart(world, 'star', cx, groundY - 4 * 31 - 52 - 24 - 22);
}

export function buildBridge(world, cx, groundY) {
  // Three stone piers and two long steel beams, each beam resting on
  // two piers, wide enough for the car to drive across.
  for (const off of [-190, 0, 190]) {
    for (let i = 0; i < 3; i++) {
      spawnPart(world, 'block', cx + off, groundY - 26 - i * 53);
    }
  }
  for (const off of [-95, 95]) {
    spawnPart(world, 'beam', cx + off, groundY - 3 * 53 - 12);
  }
  spawnPart(world, 'star', cx + 300, groundY - 3 * 53 - 40);
}

export function buildDominoes(world, cx, groundY) {
  for (let i = 0; i < 9; i++) {
    const domino = spawnPart(world, 'brick', cx - 260 + i * 54, groundY - 31);
    domino.h = 62;
    domino.w = 18;
  }
  // The ball drops in from above the first domino's shoulder so the
  // hit lands high and the whole run topples.
  const ball = spawnPart(world, 'ball', cx - 260 - 58, groundY - 66);
  ball.vx = 320;
}

export function buildCar(world, x, groundY, withDriverStar = true) {
  const chassis = makeBody({
    shape: BODY_BOX, x, y: groundY - 78, w: 150, h: 30,
    density: 1.4, friction: 0.5, restitution: 0.1,
    material: 'steel', label: 'Car body', data: { partId: 'car' },
  });
  world.add(chassis);
  const cabin = makeBody({
    shape: BODY_BOX, x: x - 8, y: groundY - 108, w: 74, h: 30,
    density: 0.7, friction: 0.5, restitution: 0.1,
    material: 'glass', label: 'Car cabin', data: { partId: 'car' },
  });
  world.add(cabin);
  const wheels = [];
  for (const off of [-52, 52]) {
    const wheel = makeBody({
      shape: BODY_CIRCLE, x: x + off, y: groundY - 28, r: 27,
      density: 1.1, friction: 1.15, restitution: 0.25,
      material: 'rubber', label: 'Car wheel',
      data: { partId: 'wheel', motor: 0 },
    });
    world.add(wheel);
    wheels.push(wheel);
    // Suspension: two spring links per wheel, at their resting lengths
    // (the wheel centre hangs 50px below the chassis centre).
    world.addJoint({ a: chassis, b: wheel, ax: off, ay: 16, bx: 0, by: 0, length: 34, stiffness: 0.35 });
    world.addJoint({ a: chassis, b: wheel, ax: off, ay: -6, bx: 0, by: 0, length: 56, stiffness: 0.2 });
  }
  world.addJoint({ a: chassis, b: cabin, ax: -8, ay: -15, bx: 0, by: 15, length: 0, stiffness: 0.6 });
  if (withDriverStar) {
    const star = spawnPart(world, 'star', x - 8, groundY - 140);
    star.data.isDriver = true;
  }
  return { chassis, cabin, wheels };
}

export function buildCatapult(world, cx, groundY) {
  const base = spawnPart(world, 'block', cx, groundY - 26);
  base.data.partId = 'catapult-base';
  const arm = makeBody({
    shape: BODY_BOX, x: cx + 40, y: groundY - 66, w: 190, h: 16, angle: -0.5,
    density: 0.8, friction: 0.7, restitution: 0.1,
    material: 'wood', label: 'Catapult arm', data: { partId: 'arm' },
  });
  world.add(arm);
  world.addJoint({ a: base, b: arm, ax: 0, ay: -10, bx: -40, by: 0, length: 16, stiffness: 0.3 });
  const load = spawnPart(world, 'bowling', cx + 118, groundY - 118);
  load.data.partId = 'catapult-load';
  return { base, arm, load };
}

export const BUILDS = [
  { id: 'tower', name: 'Tower', run: buildTower },
  { id: 'pyramid', name: 'Pyramid', run: buildPyramid },
  { id: 'castle', name: 'Castle', run: buildCastle },
  { id: 'bridge', name: 'Bridge', run: buildBridge },
  { id: 'car', name: 'Car', run: (w, x, y) => buildCar(w, x, y) },
  { id: 'dominoes', name: 'Dominoes', run: buildDominoes },
  { id: 'catapult', name: 'Catapult', run: buildCatapult },
];
