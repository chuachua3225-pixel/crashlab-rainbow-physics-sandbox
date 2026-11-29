// shots.js - deterministic scenes for the maker's screenshots.
// Each scene builds a real, playable arrangement with the normal
// builders, then steps the simulation a fixed number of frames so the
// capture shows genuine motion: pieces mid-flight, a tower collapsing.

import { BUILDERS, makePart } from './parts.js';

function stepFrames(world, frames, dt = 1 / 60) {
  for (let i = 0; i < frames; i++) world.step(dt);
}

export function setupShotScene(mode, api) {
  const { world, particles, state, explodeAt, countStars, FLOOR_Y } = api;

  if (mode === 'title') {
    // The cover: a castle and a car behind the title card.
    BUILDERS.castle.build(world, 760, FLOOR_Y);
    BUILDERS.car.build(world, 430, FLOOR_Y);
    world.add(makePart('rubber', 990, FLOOR_Y - 160, { vx: -60, vy: -160 }));
    world.add(makePart('balloon', 250, 260));
    world.add(makePart('balloon', 1080, 200));
    stepFrames(world, 40);
    countStars();
    state.score = 1250;
    state.bestHeight = 296;
  } else if (mode === 'build') {
    // A finished construction site: a pyramid, a castle and a tall
    // tower standing complete, with a bouncy ball mid-bounce between
    // them and every golden star still on its perch.
    BUILDERS.pyramid.build(world, 360, FLOOR_Y);
    BUILDERS.castle.build(world, 760, FLOOR_Y);
    BUILDERS.tower.build(world, 1015, FLOOR_Y);
    world.add(makePart('bowling', 565, FLOOR_Y - 19));
    world.add(makePart('rubber', 565, 250, { vx: 90, vy: 30 }));
    world.add(makePart('balloon', 215, 330));
    stepFrames(world, 52);
    countStars();
    state.score = 2840;
    state.bestHeight = 310;
    state.chaos = 62;
  } else if (mode === 'collapse') {
    // A tall tower, a keg at its base and a cannon ball already in
    // flight: the capture lands in the middle of the collapse.
    BUILDERS.tower.build(world, 760, FLOOR_Y);
    BUILDERS.castle.build(world, 420, FLOOR_Y);
    world.add(makePart('bomb', 700, FLOOR_Y - 20));
    const ball = makePart('bowling', 180, FLOOR_Y - 190, { vx: 760, vy: -60 });
    world.add(ball);
    stepFrames(world, 26);
    explodeAt(712, FLOOR_Y - 24, 210, 660);
    stepFrames(world, 15);
    // Particles only move in the live loop, so advance them by hand
    // or the whole burst would render as one stacked dot.
    particles.update(0.16);
    particles.burst(760, FLOOR_Y - 200, '#ffd92e', 16, 260, 1, 8, 420);
    particles.update(0.05);
    countStars();
    state.score = 3975;
    state.starsCollected = 1;
    state.bestHeight = 388;
    state.chaos = 88;
    state.banner = 'TIMBER!';
    state.bannerTime = 3;
  } else if (mode === 'flight') {
    // A car launched off the ramp, balloons rising, a star bursting:
    // the sandbox at its most airborne.
    const car = BUILDERS.car.build(world, 880, FLOOR_Y - 120);
    car.chassis.vx = 360;
    car.chassis.vy = -320;
    car.chassis.va = -0.3;
    car.cabin.vx = 360;
    car.cabin.vy = -320;
    car.cabin.va = -0.3;
    car.wheels.forEach((wheel, i) => {
      // Seat the wheels exactly under the chassis: in mid-air there is
      // no ground to settle the small overlap the ground build uses.
      wheel.x = car.chassis.x + (i === 0 ? -44 : 44);
      wheel.y = car.chassis.y + 36;
      wheel.vx = 360;
      wheel.vy = -320;
      wheel.va = -0.3;
    });
    BUILDERS.tower.build(world, 430, FLOOR_Y);
    world.add(makePart('balloon', 520, 300, { vy: -30 }));
    world.add(makePart('balloon', 590, 350, { vy: -20 }));
    world.add(makePart('rubber', 700, 180, { vx: -200, vy: 60 }));
    stepFrames(world, 20);
    particles.burst(950, 320, '#ffd92e', 22, 300, 1, 9, 300);
    particles.burst(950, 320, '#ff5d8f', 12, 220, 0.9, 8, 300);
    particles.update(0.14);
    countStars();
    state.score = 5120;
    state.starsCollected = 2;
    state.bestHeight = 415;
    state.chaos = 54;
    state.banner = 'AIRBORNE! +250';
    state.bannerTime = 3;
  }
}
