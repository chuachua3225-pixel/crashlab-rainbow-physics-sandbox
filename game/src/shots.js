// shots.js — deterministic scenes for the screenshots.
// Open the game with ?shot=1..4 and it builds one frozen-in-time scene,
// steps the simulation a fixed number of ticks, then stops on a lively frame.

import { World, explode } from './physics.js';
import {
  buildBridge, buildCar, buildCastle, buildCatapult, buildDominoes, buildTower, spawnPart,
} from './catalog.js';
import { GROUND_Y, makeCannon, makeGoalRing, makeGround, makeRamp } from './stage.js';

// A tiny seeded random so every screenshot run lands on the same frame.
export function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function buildShotScene(n) {
  const world = new World();
  makeGround(world);
  let cannon = null;
  let goal = null;
  let car = null;

  if (n === 1) {
    // Cover: a tall rainbow tower, the car, the toolbar scene in full.
    buildTower(world, 1120, GROUND_Y);
    buildCastle(world, 430, GROUND_Y);
    car = buildCar(world, 760, GROUND_Y);
    cannon = makeCannon(world, 90, GROUND_Y - 20);
    goal = makeGoalRing(world, 1450, GROUND_Y - 90);
    spawnPart(world, 'balloon', 620, GROUND_Y - 260);
    spawnPart(world, 'balloon', 690, GROUND_Y - 300);
    spawnPart(world, 'ball', 300, GROUND_Y - 90);
    stepWorld(world, 50);
  } else if (n === 2) {
    // The car catches air off the ramp while dominoes topple behind it.
    buildDominoes(world, 560, GROUND_Y);
    makeRamp(world, 1180, GROUND_Y);
    car = buildCar(world, 900, GROUND_Y);
    for (const wheel of car.wheels) wheel.data.motor = 14;
    goal = makeGoalRing(world, 1420, GROUND_Y - 90);
    cannon = makeCannon(world, 90, GROUND_Y - 20);
    stepWorld(world, 132);
    for (const wheel of car.wheels) wheel.data.motor = 0;
  } else if (n === 3) {
    // Mid-collapse: a blast at the tower base and a keg chain going off.
    buildTower(world, 900, GROUND_Y);
    buildCastle(world, 350, GROUND_Y);
    spawnPart(world, 'keg', 800, GROUND_Y - 26);
    spawnPart(world, 'keg', 1010, GROUND_Y - 26);
    cannon = makeCannon(world, 90, GROUND_Y - 20);
    goal = makeGoalRing(world, 1450, GROUND_Y - 90);
    stepWorld(world, 45);
    explode(world, 830, GROUND_Y - 40, 260, 700);
    stepWorld(world, 26);
  } else {
    // The bridge run: planks sag under the car, the star waits at the end.
    buildBridge(world, 800, GROUND_Y);
    buildCatapult(world, 220, GROUND_Y);
    car = buildCar(world, 690, GROUND_Y - 182);
    cannon = makeCannon(world, 90, GROUND_Y - 20);
    goal = makeGoalRing(world, 1450, GROUND_Y - 90);
    spawnPart(world, 'balloon', 1150, GROUND_Y - 330);
    stepWorld(world, 55);
  }
  return { world, cannon, goal, car };
}

function stepWorld(world, ticks) {
  const dt = 1 / 60;
  for (let i = 0; i < ticks; i++) world.step(dt);
}
