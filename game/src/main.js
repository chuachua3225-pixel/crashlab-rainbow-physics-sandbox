// main.js - CrashLab game flow: tools, cannon, explosions, scoring,
// challenges and the title screen. The physics lives in physics.js,
// the pieces in parts.js and the drawing in render.js.

import { World, Body } from './physics.js';
import { MATERIALS, SPAWN_TOOLS, BUILDERS, makePart, makeStar } from './parts.js';
import { Particles, drawBackground, drawBody, drawStaticBody, drawCannon, drawHeightRuler, VIEW_W, VIEW_H, FLOOR_Y } from './render.js';
import { SoundBank } from './sound.js';
import { setupShotScene } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const world = new World(VIEW_W, VIEW_H);
const particles = new Particles();
const sounds = new SoundBank();

const state = {
  tool: 'grab',           // grab | spawn | bomb | erase
  part: 'wood',
  paused: false,
  started: false,         // title screen dismissed
  score: 0,
  starsCollected: 0,
  starsTotal: 0,
  chaos: 0,
  bestHeight: 0,
  shakeTime: 0,
  shakePower: 0,
  cannonAngle: -0.42,
  cannonCooldown: 0,
  gravityMode: 0,         // 0 normal, 1 low, 2 flipped
  banner: '',
  bannerTime: 0,
  mouse: { x: 0, y: 0, down: false },
  grabbed: null,
  grabOffset: { x: 0, y: 0 },
  time: 0,
};

// --- Static scenery -------------------------------------------------
function addStatics() {
  const ground = new Body('box', VIEW_W / 2, FLOOR_Y + 36, {
    w: VIEW_W + 80, h: 72, isStatic: true, material: 'wood', tag: 'ground',
  });
  ground.friction = 0.9;
  world.add(ground);
  for (const x of [-30, VIEW_W + 30]) {
    world.add(new Body('box', x, VIEW_H / 2, {
      w: 60, h: VIEW_H * 2, isStatic: true, material: 'wood', tag: 'wall',
    }));
  }
  // A launch ramp on the far right and a shelf on the left.
  world.add(new Body('box', 1170, FLOOR_Y - 26, {
    w: 190, h: 22, angle: -0.32, isStatic: true, material: 'wood', tag: 'ramp',
  }));
  world.add(new Body('box', 300, 430, {
    w: 170, h: 16, isStatic: true, material: 'wood', tag: 'platform',
  }));
}

function countStars() {
  state.starsTotal = world.bodies.filter((b) => b.tag === 'star').length + state.starsCollected;
}

// A friendly starter scene so the yard is alive before the first click.
function starterScene() {
  BUILDERS.castle.build(world, 760, FLOOR_Y);
  BUILDERS.dominoes.build(world, 225, FLOOR_Y);
  const car = BUILDERS.car.build(world, 420, FLOOR_Y);
  void car;
  world.add(makePart('rubber', 950, FLOOR_Y - 120));
  world.add(makePart('balloon', 180, 300));
  countStars();
}

// --- Scoring ----------------------------------------------------------
world.onImpact = (speed, x, y) => {
  sounds.ensure();
  sounds.thud(speed);
  const gain = Math.floor(speed / 28);
  if (gain > 0) {
    state.chaos = Math.min(100, state.chaos + gain * 0.7);
    if (speed > 260) {
      particles.burst(x, y, '#ffffff', 3, 120, 0.35, 6, 300);
    }
  }
};

function collectStar(star) {
  world.remove(star);
  state.starsCollected++;
  state.score += 500;
  state.banner = `STAR! +500  (${state.starsCollected}/${state.starsTotal})`;
  state.bannerTime = 2.2;
  sounds.sparkle();
  particles.burst(star.x, star.y, '#ffd92e', 26, 260, 0.9, 9, 350);
  particles.burst(star.x, star.y, '#ff5d8f', 12, 180, 0.8, 7, 350);
}

function checkStars() {
  for (const b of [...world.bodies]) {
    if (b.tag !== 'star') continue;
    // A star is won when it tumbles to the ground or is struck hard.
    if (b.y > FLOOR_Y - 40 || b.speed() > 420) collectStar(b);
  }
}

function measureHeight() {
  let best = 0;
  for (const b of world.bodies) {
    if (b.isStatic || b.tag === 'star' || b.material === 'balloon') continue;
    const top = FLOOR_Y - (b.y - b.r);
    if (top > best) best = top;
  }
  if (best > state.bestHeight + 4) {
    state.bestHeight = Math.floor(best);
    if (state.bestHeight > 200 && state.started) {
      state.score += 2;
    }
  }
}

// --- Explosions ---------------------------------------------------------
function explodeAt(x, y, radius = 190, power = 620) {
  const moved = world.explode(x, y, radius, power);
  state.score += moved * 15;
  state.chaos = Math.min(100, state.chaos + 22);
  state.shakeTime = 0.35;
  state.shakePower = 9;
  sounds.boom();
  particles.burst(x, y, '#ff8c42', 30, 430, 0.7, 12, 500);
  particles.burst(x, y, '#ffd92e', 22, 330, 0.6, 9, 400);
  particles.burst(x, y, '#5a4632', 16, 220, 1.1, 8, 700);
  // Chain other kegs caught in the blast.
  for (const b of [...world.bodies]) {
    if (b.material === 'bomb' && Math.hypot(b.x - x, b.y - y) < radius) {
      world.remove(b);
      setTimeout(() => explodeAt(b.x, b.y, 170, 560), 130);
    }
  }
}

// --- Cannon ---------------------------------------------------------------
const CANNON = { x: 86, y: FLOOR_Y - 34 };
function fireCannon() {
  if (state.cannonCooldown > 0) return;
  state.cannonCooldown = 0.9;
  const a = state.cannonAngle;
  const mx = CANNON.x + Math.cos(a) * 74;
  const my = CANNON.y + Math.sin(a) * 74;
  const ball = makePart('bowling', mx, my, {
    vx: Math.cos(a) * 880,
    vy: Math.sin(a) * 880,
  });
  world.add(ball);
  sounds.ensure();
  sounds.launch();
  particles.burst(mx, my, '#ffd92e', 10, 180, 0.35, 7, 200);
  state.shakeTime = Math.max(state.shakeTime, 0.12);
  state.shakePower = Math.max(state.shakePower, 3);
}

// --- Input ------------------------------------------------------------------
function toWorld(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * VIEW_W,
    y: ((event.clientY - rect.top) / rect.height) * VIEW_H,
  };
}

canvas.addEventListener('pointerdown', (event) => {
  sounds.ensure();
  const p = toWorld(event);
  state.mouse.x = p.x;
  state.mouse.y = p.y;
  state.mouse.down = true;
  if (!state.started) { dismissTitle(); return; }
  if (state.paused) return;
  if (state.tool === 'grab') {
    const body = world.bodyAt(p.x, p.y);
    if (body) {
      state.grabbed = body;
      state.grabOffset = { x: body.x - p.x, y: body.y - p.y };
      body.sleeping = false;
      body.stillTime = 0;
      // Anything resting on the grabbed piece wakes too, so it does
      // not hang in the air when its support is pulled away.
      world.wakeNear(body.x, body.y - 60, 130);
    }
  } else if (state.tool === 'spawn') {
    const part = makePart(state.part, p.x, p.y);
    world.add(part);
    if (state.part === 'balloon') countStars();
    sounds.pop();
    particles.burst(p.x, p.y, MATERIALS[state.part].fill, 6, 120, 0.4, 6, 300);
  } else if (state.tool === 'bomb') {
    explodeAt(p.x, p.y);
  } else if (state.tool === 'erase') {
    const body = world.bodyAt(p.x, p.y);
    if (body) {
      particles.burst(body.x, body.y, MATERIALS[body.material]?.fill ?? '#ccc', 12, 200, 0.5, 7, 500);
      if (body.tag === 'star') state.starsTotal--;
      world.remove(body);
      // Pieces that were resting on the erased one wake and fall.
      world.wakeNear(body.x, body.y - 40, 130);
      sounds.pop();
    }
  }
});

window.addEventListener('pointermove', (event) => {
  const p = toWorld(event);
  state.mouse.x = p.x;
  state.mouse.y = p.y;
});

window.addEventListener('pointerup', () => {
  state.mouse.down = false;
  if (state.grabbed) {
    // A released drag throws the piece with the pointer's motion.
    state.grabbed = null;
  }
});

window.addEventListener('keydown', (event) => {
  if (!state.started) { dismissTitle(); return; }
  const k = event.key.toLowerCase();
  if (k === ' ') { event.preventDefault(); fireCannon(); }
  else if (k === 'p') togglePause();
  else if (k === 'e') explodeAt(state.mouse.x, state.mouse.y);
  else if (k === 'q') state.cannonAngle -= 0.07;
  else if (k === 'a') state.cannonAngle += 0.07;
  else if (k === 'c') clearYard();
});

function dragStep(dt) {
  const g = state.grabbed;
  if (!g) return;
  const tx = state.mouse.x + state.grabOffset.x;
  const ty = state.mouse.y + state.grabOffset.y;
  const stiffness = 22;
  g.vx = (tx - g.x) * stiffness * 0.32;
  g.vy = (ty - g.y) * stiffness * 0.32 - 40;
  g.va *= 0.8;
  void dt;
}

// --- Toolbar wiring ---------------------------------------------------------
const hud = {
  score: document.getElementById('hud-score'),
  stars: document.getElementById('hud-stars'),
  height: document.getElementById('hud-height'),
  chaos: document.getElementById('hud-chaos-fill'),
  gravity: document.getElementById('btn-gravity'),
};

function selectTool(tool) {
  state.tool = tool;
  document.querySelectorAll('[data-tool]').forEach((el) => {
    el.classList.toggle('active', el.dataset.tool === tool);
  });
}

function selectPart(part) {
  state.part = part;
  state.tool = 'spawn';
  document.querySelectorAll('[data-part]').forEach((el) => {
    el.classList.toggle('active', el.dataset.part === part);
  });
  document.querySelectorAll('[data-tool]').forEach((el) => {
    el.classList.toggle('active', el.dataset.tool === 'spawn');
  });
}

function clearYard() {
  world.clearDynamics();
  state.starsCollected = 0;
  state.bestHeight = 0;
  countStars();
}

function togglePause() {
  state.paused = !state.paused;
  document.getElementById('btn-pause').textContent = state.paused ? 'Resume' : 'Pause';
}

function cycleGravity() {
  state.gravityMode = (state.gravityMode + 1) % 3;
  world.gravityScale = [1, 0.35, -0.8][state.gravityMode];
  hud.gravity.textContent = ['Gravity: Normal', 'Gravity: Low', 'Gravity: FLIPPED'][state.gravityMode];
  for (const b of world.bodies) { b.sleeping = false; b.stillTime = 0; }
}

function wireToolbar() {
  document.querySelectorAll('[data-tool]').forEach((el) => {
    el.addEventListener('click', () => { sounds.ensure(); selectTool(el.dataset.tool); });
  });
  document.querySelectorAll('[data-part]').forEach((el) => {
    el.addEventListener('click', () => { sounds.ensure(); selectPart(el.dataset.part); });
  });
  document.querySelectorAll('[data-build]').forEach((el) => {
    el.addEventListener('click', () => {
      sounds.ensure();
      const builder = BUILDERS[el.dataset.build];
      if (!builder) return;
      const x = 340 + Math.random() * 560;
      builder.build(world, x, FLOOR_Y);
      countStars();
      sounds.pop();
    });
  });
  document.getElementById('btn-fire').addEventListener('click', fireCannon);
  document.getElementById('btn-quake').addEventListener('click', () => {
    world.shake(330);
    state.shakeTime = 0.4;
    state.shakePower = 7;
    state.chaos = Math.min(100, state.chaos + 12);
    sounds.boom();
  });
  document.getElementById('btn-gravity').addEventListener('click', cycleGravity);
  document.getElementById('btn-pause').addEventListener('click', togglePause);
  document.getElementById('btn-clear').addEventListener('click', clearYard);
  document.getElementById('btn-demo').addEventListener('click', () => {
    clearYard();
    starterScene();
  });
}

// --- Title screen ---------------------------------------------------------
const titleEl = document.getElementById('title-screen');
function dismissTitle() {
  if (state.started) return;
  state.started = true;
  titleEl.classList.add('hidden');
}
titleEl.addEventListener('click', dismissTitle);

// --- Main loop ------------------------------------------------------------
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  if (state.paused) dt = 0;
  // Screenshot scenes (?shot=...) are composed and stepped inside
  // shots.js; the live loop then holds that exact moment instead of
  // simulating past it, so a capture shows the scene as arranged.
  if (shotMode) dt = 0;
  state.time += dt;
  state.cannonAngle = -0.42 + Math.sin(state.time * 0.35) * 0.13;
  state.cannonCooldown = Math.max(0, state.cannonCooldown - dt);
  if (state.bannerTime > 0) state.bannerTime -= dt;
  if (state.shakeTime > 0) state.shakeTime -= dt;
  state.chaos = Math.max(0, state.chaos - dt * 2.2);

  if (dt > 0) {
    dragStep(dt);
    world.step(dt);
    particles.update(dt);
    checkStars();
    measureHeight();
    // Balloons that float off the top drift away and are removed.
    for (const b of [...world.bodies]) {
      if (b.y < -90 || b.x < -120 || b.x > VIEW_W + 120) world.remove(b);
    }
    // Chaos full: a confetti celebration and a score bonus.
    if (state.chaos >= 100) {
      state.chaos = 40;
      state.score += 250;
      state.banner = 'CHAOS BONUS! +250';
      state.bannerTime = 2.2;
      particles.burst(640, 260, '#ff5d8f', 40, 380, 1.2, 9, 500);
      particles.burst(420, 200, '#ffd92e', 30, 330, 1.1, 8, 500);
      particles.burst(860, 200, '#4fc3f7', 30, 330, 1.1, 8, 500);
    }
  }
  render();
  updateHud();
}

function updateHud() {
  hud.score.textContent = String(state.score);
  hud.stars.textContent = `${state.starsCollected}/${state.starsTotal}`;
  hud.height.textContent = `${(state.bestHeight / 100).toFixed(1)}m`;
  hud.chaos.style.width = `${state.chaos}%`;
}

function render() {
  ctx.save();
  if (state.shakeTime > 0) {
    const p = state.shakePower * (state.shakeTime / 0.35);
    ctx.translate((Math.random() - 0.5) * p * 2, (Math.random() - 0.5) * p * 2);
  }
  drawBackground(ctx, state.time);
  drawHeightRuler(ctx, state.bestHeight);
  for (const b of world.bodies) if (b.isStatic && b.tag !== 'ground' && b.tag !== 'wall') drawStaticBody(ctx, b);
  for (const b of world.bodies) if (!b.isStatic) drawBody(ctx, b, state.time);
  drawCannon(ctx, CANNON.x, CANNON.y, state.cannonAngle, state.cannonCooldown);
  // Aiming guide dots from the cannon muzzle.
  if (state.started && !state.paused) {
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    for (let i = 1; i <= 4; i++) {
      const d = 86 + i * 30;
      ctx.beginPath();
      ctx.arc(CANNON.x + Math.cos(state.cannonAngle) * d, CANNON.y + Math.sin(state.cannonAngle) * d + i * i * 1.6, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  particles.draw(ctx);
  // Grabbed piece highlight.
  if (state.grabbed) {
    ctx.strokeStyle = 'rgba(255,217,46,0.95)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(state.grabbed.x, state.grabbed.y, state.grabbed.r + 7, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  if (state.bannerTime > 0 && state.banner) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, state.bannerTime);
    ctx.font = '900 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 9;
    ctx.strokeStyle = 'rgba(40,20,60,0.85)';
    const y = 190;
    ctx.strokeText(state.banner, VIEW_W / 2 + 120, y);
    ctx.fillStyle = '#ffd92e';
    ctx.fillText(state.banner, VIEW_W / 2 + 120, y);
    ctx.restore();
  }
  if (state.paused) {
    ctx.fillStyle = 'rgba(20,24,40,0.45)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 52px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW_W / 2 + 120, 330);
  }
}

// --- Boot -------------------------------------------------------------------
addStatics();
const shotMode = new URLSearchParams(location.search).get('shot');
if (shotMode) {
  setupShotScene(shotMode, { world, particles, state, explodeAt, fireCannon, countStars, FLOOR_Y });
  state.started = shotMode !== 'title';
  if (shotMode === 'title') titleEl.classList.remove('hidden');
  else titleEl.classList.add('hidden');
} else {
  starterScene();
}
wireToolbar();
selectTool('grab');
requestAnimationFrame(frame);

// A tiny handle for screenshot tooling and curious players.
window.__crashlab = { world, state, explodeAt, fireCannon };
export { world, state };
