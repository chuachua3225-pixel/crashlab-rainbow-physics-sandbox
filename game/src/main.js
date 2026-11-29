// main.js — boots CrashLab, wires the toolbar to the world and runs
// the fixed-step simulation loop.

import { World, explode, wakeAround } from './physics.js';
import { BUILDS, PARTS, spawnPart } from './catalog.js';
import {
  GROUND_Y, buildDemoScene, countStarsInGoal, makeCannon, makeGoalRing, tallestHeight,
} from './stage.js';
import { Renderer } from './render.js';
import { InputHandler, TOOLS } from './input.js';
import { SoundKit } from './sound.js';
import { buildShotScene } from './shots.js';

const canvas = document.getElementById('stage');
const renderer = new Renderer(canvas);
const sound = new SoundKit();

const params = new URLSearchParams(location.search);
const shotNumber = Number(params.get('shot') || 0);

let world;
let cannon;
let goal;
let car = null;
let chaos = 0;
let goalsScored = 0;
let goalWasFilled = false;
let gravityMode = 0;
const GRAVITIES = [
  { name: 'Earth', x: 0, y: 1500 },
  { name: 'Moon', x: 0, y: 420 },
  { name: 'Jupiter', x: 0, y: 2600 },
  { name: 'Sideways', x: 900, y: 500 },
  { name: 'Zero-G', x: 0, y: 0 },
];

if (shotNumber >= 1 && shotNumber <= 4) {
  const scene = buildShotScene(shotNumber);
  world = scene.world;
  cannon = scene.cannon;
  goal = scene.goal;
  car = scene.car;
  // Fill the HUD with the scene's real numbers so the still frame reads true.
  document.getElementById('hud-pieces').textContent =
    String(world.bodies.filter((b) => !b.isStatic).length);
  document.getElementById('hud-height').textContent =
    `${tallestHeight(world).toFixed(1)} m`;
  renderer.draw(world, cannon, goal, 0);
} else {
  startGame();
}

function startGame() {
  world = new World();
  const demo = buildDemoScene(world);
  car = demo.car;
  cannon = makeCannon(world, 90, GROUND_Y - 20);
  goal = makeGoalRing(world, 1450, GROUND_Y - 90);
}

const input = new InputHandler(canvas, world, {
  onBlast(x, y, radius) {
    renderer.addFlash(x, y, radius);
    sound.boom();
    chaos = Math.min(100, chaos + 14);
    chainKegs(x, y, radius);
  },
  onSpawn() {
    sound.pop();
  },
  onErase() {
    sound.blip(220, 0.07, 'square', 0.05, -90);
  },
  onKey(code, down) {
    if (!down) return;
    if (code === 'Space') fireCannon();
    if (code === 'KeyQ') cannon.angle -= 0.09;
    if (code === 'KeyE') cannon.angle += 0.09;
    if (code === 'KeyG') cycleGravity();
    if (code === 'KeyR') resetScene();
  },
});

function chainKegs(x, y, radius) {
  for (const b of [...world.bodies]) {
    if (b.data.special !== 'keg') continue;
    if (Math.hypot(b.x - x, b.y - y) > radius + 30) continue;
    world.remove(b);
    setTimeout(() => {
      explode(world, b.x, b.y, 300, 760);
      renderer.addFlash(b.x, b.y, 300);
      sound.boom();
      chaos = Math.min(100, chaos + 12);
      chainKegs(b.x, b.y, 300);
    }, 130);
  }
}

function damageFromImpacts() {
  for (const hit of world.impacts) {
    renderer.addSparks(hit.x, hit.y, hit.strength);
    if (hit.strength > 240) sound.thud(hit.strength);
    chaos = Math.min(100, chaos + hit.strength / 260);
    for (const b of [hit.a, hit.b]) {
      if (!b || b.isStatic || b.health === Infinity) continue;
      b.health -= hit.strength * 0.55;
      if (b.health <= 0 && b.data.special !== 'star') {
        world.remove(b);
        renderer.addSparks(b.x, b.y, 260);
        if (b.data.special === 'keg') {
          explode(world, b.x, b.y, 300, 760);
          renderer.addFlash(b.x, b.y, 300);
          sound.boom();
        }
      }
    }
  }
}

function fireCannon() {
  const ball = cannon.fire(world, spawnPart);
  if (ball) {
    renderer.addFlash(ball.x, ball.y, 90);
    sound.boom();
  }
}

function cycleGravity() {
  gravityMode = (gravityMode + 1) % GRAVITIES.length;
  const g = GRAVITIES[gravityMode];
  world.gravity = { x: g.x, y: g.y };
  wakeAround(world, 800, 450, 2000);
  renderer.showBanner(`Gravity: ${g.name}`);
  updateHud();
}

function resetScene() {
  startGame();
  input.world = world;
  chaos = 0;
  goalsScored = 0;
  goalWasFilled = false;
  renderer.showBanner('Fresh yard!');
  updateHud();
}

function earthquake() {
  wakeAround(world, 800, GROUND_Y, 2000);
  for (const b of world.bodies) {
    if (b.isStatic) continue;
    b.vy -= 120 + Math.random() * 160;
    b.vx += (Math.random() - 0.5) * 260;
  }
  renderer.shake = 16;
  sound.boom();
  chaos = Math.min(100, chaos + 18);
}

// ---- toolbar ------------------------------------------------------------

const partsRail = document.getElementById('parts-rail');
for (const part of PARTS) {
  const btn = document.createElement('button');
  btn.className = 'part-btn';
  btn.textContent = part.name;
  btn.dataset.part = part.id;
  btn.addEventListener('click', () => {
    input.tool = 'place';
    input.partId = part.id;
    markToolButtons();
  });
  partsRail.appendChild(btn);
}

const buildsRail = document.getElementById('builds-rail');
for (const build of BUILDS) {
  const btn = document.createElement('button');
  btn.className = 'build-btn';
  btn.textContent = build.name;
  btn.addEventListener('click', () => {
    const x = 500 + Math.random() * 500;
    const result = build.run(world, x, GROUND_Y);
    if (build.id === 'car' && result) car = result;
    wakeAround(world, x, GROUND_Y - 100, 700);
    sound.pop();
  });
  buildsRail.appendChild(btn);
}

function markToolButtons() {
  document.querySelectorAll('[data-tool]').forEach((el) => {
    el.classList.toggle('active', el.dataset.tool === input.tool);
  });
  document.querySelectorAll('.part-btn').forEach((el) => {
    el.classList.toggle('active', input.tool === 'place' && el.dataset.part === input.partId);
  });
}

document.querySelectorAll('[data-tool]').forEach((el) => {
  el.addEventListener('click', () => {
    input.tool = el.dataset.tool;
    markToolButtons();
  });
});

document.getElementById('btn-fire').addEventListener('click', fireCannon);
document.getElementById('btn-quake').addEventListener('click', earthquake);
document.getElementById('btn-gravity').addEventListener('click', cycleGravity);
document.getElementById('btn-reset').addEventListener('click', resetScene);
document.getElementById('btn-sound').addEventListener('click', (e) => {
  sound.enabled = !sound.enabled;
  e.currentTarget.textContent = sound.enabled ? 'Sound: on' : 'Sound: off';
});
markToolButtons();

// ---- HUD ----------------------------------------------------------------

const hudPieces = document.getElementById('hud-pieces');
const hudHeight = document.getElementById('hud-height');
const hudChaos = document.getElementById('hud-chaos');
const hudGoals = document.getElementById('hud-goals');
const hudGravity = document.getElementById('hud-gravity');

function updateHud() {
  hudPieces.textContent = String(world.bodies.filter((b) => !b.isStatic).length);
  hudHeight.textContent = `${tallestHeight(world).toFixed(1)} m`;
  hudChaos.style.width = `${chaos}%`;
  hudGoals.textContent = String(goalsScored);
  hudGravity.textContent = GRAVITIES[gravityMode].name;
}

// ---- loop -----------------------------------------------------------------

let last = performance.now();
let accumulator = 0;
const STEP = 1 / 60;

function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.1) dt = 0.1;
  accumulator += dt;
  while (accumulator >= STEP) {
    if (shotNumber === 0) {
      if (cannon.cooldown > 0) cannon.cooldown -= STEP;
      input.driveCar(car, STEP);
      world.step(STEP);
      damageFromImpacts();
      chaos = Math.max(0, chaos - STEP * 3.2);
      const filled = countStarsInGoal(world, goal) > 0;
      if (filled && !goalWasFilled) {
        goalsScored++;
        renderer.showBanner('★ Goal! Star parked! ★');
        sound.fanfare();
      }
      goalWasFilled = filled;
    }
    accumulator -= STEP;
  }
  renderer.draw(world, cannon, goal, dt);
  updateHud();
}

if (shotNumber === 0) requestAnimationFrame(frame);
else renderer.draw(world, cannon, goal, 0);
