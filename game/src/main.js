// main.js — Duskwater's heartbeat: the evening clock, the cast-wait-strike-fight
// loop, the coin economy, and input. Art lives in render.js, reading matter in
// hud.js, species in fish.js, sound in audio.js.

import {
  W, H, WATER_Y, Particles, drawSky, drawShore, drawWater, drawShadowFish,
  drawDockAndAngler, drawLine, drawBobber, drawRipples, drawFish,
} from './render.js';
import {
  SHOP, shopItemState, drawTopBar, drawCatchLog, drawPromptAndMeters,
  drawBiteTell, drawFloaters, drawMessage, drawShop, drawCatchCard,
  drawTitle, drawDayEnd, drawPaused,
} from './hud.js';
import { SPECIES, pickSpecies, rollCatch, zoneAt, RARITY } from './fish.js';
import { initAudio, setMuted, isMuted, setDusk, sfx } from './audio.js';

const canvas = document.getElementById('lake');
const g = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = params.has('seed') ? mulberry32(Number(params.get('seed'))) : Math.random;
const rand = (lo, hi) => lo + rng() * (hi - lo);

const DAY_SECONDS = 240; // 17:00 to dark, plus coffee

const s = {
  time: 0,
  phase: 'title', // title idle charging casting waiting bite fighting landed dayend
  paused: false,
  frozen: false, // screenshot staging: animate water, hold the moment
  elapsed: 0,
  dusk01: 0,
  coins: 20,
  dayTotal: 0,
  catches: [],
  best: null,
  lastCatch: null,
  catchCardAge: 0,
  escaped: 0,
  snapped: 0,
  coffees: 0,
  gear: { rod: 0, bait: 0, line: false, lantern: false },
  shopOpen: false,
  shopButtons: [],
  mouse: { x: -99, y: -99 },
  power: 0,
  powerDir: 1,
  castZoneName: '',
  castFlight: null,
  bobber: null,
  bobberDip: 0,
  nibbleFlash: 0,
  wait: null, // { species, zone, nibblesLeft, nextEvent, stage }
  hooked: null,
  tension: 0,
  tensionCap: 100,
  reeling: false,
  rodAngle: -0.52,
  rodBend: 0,
  anglerLean: 0,
  prompt: '',
  message: '',
  messageAge: 99,
  frenzy: 0,
  frenzyTimer: rand(38, 58),
  ripples: [],
  floaters: [],
  shadows: [],
  reelTickTimer: 0,
};
const particles = new Particles();

function makeShadows() {
  s.shadows = [];
  for (let i = 0; i < 7; i++) {
    s.shadows.push({
      x: rand(430, 1160), y: WATER_Y + rand(46, 240),
      dir: rng() < 0.5 ? -1 : 1, speed: rand(14, 34),
      size: rand(34, 84), phase: rand(0, 9), homeY: 0, biter: false,
    });
    s.shadows[i].homeY = s.shadows[i].y;
  }
}
makeShadows();

function say(text) {
  s.message = text;
  s.messageAge = 0;
}
function floater(x, y, text, color = '#ffd97a', size = 24) {
  s.floaters.push({ x, y, text, color, size, age: 0, life: 1.7 });
}
function ripple(x, y, maxR = 46, life = 1.15) {
  s.ripples.push({ x, y, age: 0, life, maxR });
}

function tensionCap() {
  return 100 + s.gear.rod * 18 + (s.gear.line ? 38 : 0);
}

// ---- the loop of one cast ---------------------------------------------------

function startCharging() {
  s.phase = 'charging';
  s.power = 0;
  s.powerDir = 1;
  sfx.castCharge();
}

function releaseCast() {
  const targetX = 448 + s.power * 712; // 448 (reeds) .. 1160 (deep hole)
  const targetY = WATER_Y + 16 + s.power * 26;
  s.castFlight = {
    t: 0, dur: 0.62 + s.power * 0.3,
    x0: 470, y0: 252, x1: targetX, y1: targetY,
  };
  s.phase = 'casting';
  s.bobber = { x: s.castFlight.x0, y: s.castFlight.y0 };
  sfx.castThrow();
}

function landBobber() {
  const { x1, y1 } = s.castFlight;
  s.bobber = { x: x1, y: y1 };
  s.castFlight = null;
  const zone = zoneAt(x1);
  const species = pickSpecies(rng, zone.id, s.dusk01, s.gear.bait, s.gear.lantern);
  const biteSpeed = (1 - s.gear.bait * 0.22) * (s.frenzy > 0 ? 0.45 : 1);
  s.wait = {
    species, zone,
    stage: 'approach',
    timer: rand(2.2, 5.2) * biteSpeed,
    nibblesLeft: 1 + Math.floor(rng() * 3),
  };
  // The fish that will bite slides in under the bobber.
  const biter = s.shadows[0];
  biter.biter = true;
  biter.x = x1 + rand(120, 220) * (rng() < 0.5 ? -1 : 1);
  biter.y = y1 + rand(38, 70);
  biter.size = 40 + species.strength * 66;
  s.phase = 'waiting';
  ripple(x1, y1 + 4, 54);
  particles.splash(x1, y1, 12, 0.7);
  sfx.plip();
  say(`${zone.name} — ${zone.note}`);
}

function doNibble() {
  s.bobberDip = 7;
  s.nibbleFlash = 0.55;
  ripple(s.bobber.x, s.bobber.y + 3, 30, 0.8);
  sfx.nibble();
}

function doBite() {
  s.phase = 'bite';
  s.bobberDip = 17;
  s.wait.timer = s.wait.species.biteWindow * (s.frenzy > 0 ? 0.92 : 1);
  ripple(s.bobber.x, s.bobber.y + 4, 66, 1.2);
  particles.splash(s.bobber.x, s.bobber.y, 20, 1);
  sfx.bite();
}

function reelInEmpty(reason) {
  s.phase = 'idle';
  s.bobber = null;
  s.wait = null;
  s.shadows[0].biter = false;
  if (reason === 'early') {
    s.escaped++;
    say('Too soon — you scared it off.');
    sfx.miss();
  } else if (reason === 'late') {
    s.escaped++;
    say('It took the bait and left. Strike on the plunge!');
    sfx.miss();
  }
}

function hookFish() {
  const caught = rollCatch(rng, s.wait.species);
  s.hooked = {
    catch: caught,
    dist: Math.max(90, s.bobber.x - 356),
    fishX: s.bobber.x,
    fishY: s.bobber.y + 34,
    angle: Math.PI, // facing the dock
    surging: false,
    surgeTimer: rand(1.4, 2.6),
    fightAge: 0,
    leap: null,
    leapTimer: rand(1.2, 2.4),
  };
  s.tension = 26;
  s.tensionCap = tensionCap();
  s.phase = 'fighting';
  s.shadows[0].biter = false;
  particles.splash(s.bobber.x, s.bobber.y, 26, 1.15);
  ripple(s.bobber.x, s.bobber.y + 4, 80, 1.3);
  sfx.hook();
  sfx.splash(true);
  say(`Hooked — a ${caught.species.name}!`);
  s.bobber = null;
  s.wait = null;
}

function landFish() {
  const c = s.hooked.catch;
  c.isBest = !s.best || c.value > s.best.value;
  if (c.isBest) s.best = c;
  s.catches.push(c);
  s.coins += c.value;
  s.dayTotal += c.value;
  s.lastCatch = c;
  s.catchCardAge = 0;
  s.phase = 'landed';
  s.tension = 0;
  s.reeling = false;
  floater(392, 330, `+${c.value} coins`, '#ffd97a', 27);
  particles.sparkle(392, 356, 10 + RARITY[c.species.rarity].stars * 5);
  particles.splash(372, WATER_Y + 96, 18, 0.9);
  sfx.catchFanfare(RARITY[c.species.rarity].stars);
  sfx.coin();
  s.hooked = null;
}

function snapLine() {
  s.snapped++;
  s.phase = 'idle';
  s.tension = 0;
  s.reeling = false;
  particles.splash(s.hooked.fishX, WATER_Y + 30, 22, 1);
  ripple(s.hooked.fishX, WATER_Y + 34, 70);
  say('The line snapped! Ease off when it surges.');
  sfx.snap();
  s.hooked = null;
}

// ---- shop -------------------------------------------------------------------

function buy(item) {
  const state = shopItemState(s, item);
  if (state !== 'buyable') { sfx.denied(); return; }
  s.coins -= item.price;
  if (item.kind === 'rod') s.gear.rod = item.tier;
  if (item.kind === 'bait') s.gear.bait = item.tier;
  if (item.kind === 'line') s.gear.line = true;
  if (item.kind === 'lantern') s.gear.lantern = true;
  if (item.kind === 'coffee') s.coffees++;
  sfx.buy();
  say(`${item.name} — yours.`);
}

// ---- update -----------------------------------------------------------------

function update(dt) {
  s.time += dt;
  s.messageAge += dt;
  s.nibbleFlash = Math.max(0, s.nibbleFlash - dt);
  s.bobberDip *= Math.pow(0.02, dt); // springs back up
  particles.update(dt);
  for (const r of s.ripples) r.age += dt;
  s.ripples = s.ripples.filter(r => r.age < r.life);
  for (const f of s.floaters) { f.age += dt; f.y -= 34 * dt; }
  s.floaters = s.floaters.filter(f => f.age < f.life);
  if (s.frozen || s.paused) return;

  // Ambient shadow fish wander their water.
  for (const f of s.shadows) {
    if (f.biter && s.bobber) {
      const tx = s.bobber.x + Math.sin(s.time * 0.8) * 26;
      const ty = s.bobber.y + 44;
      f.dir = tx >= f.x ? 1 : -1;
      f.x += Math.sign(tx - f.x) * Math.min(Math.abs(tx - f.x), 62 * dt);
      f.y += (ty - f.y) * Math.min(1, dt * 1.6);
    } else {
      f.x += f.dir * f.speed * dt;
      f.y += Math.sin(s.time * 0.7 + f.phase) * 7 * dt + (f.homeY - f.y) * dt * 0.2;
      if (f.x < 416) f.dir = 1;
      if (f.x > 1186) f.dir = -1;
      if (rng() < dt * 0.05) f.dir *= -1;
    }
  }

  const playing = !['title', 'dayend'].includes(s.phase);
  if (playing) {
    s.elapsed += dt;
    s.dusk01 = Math.min(1, s.elapsed / DAY_SECONDS);
    setDusk(s.dusk01);
    if (s.frenzy > 0) {
      s.frenzy -= dt;
      if (rng() < dt * 6) ripple(rand(450, 1150), WATER_Y + rand(14, 90), rand(26, 52), 0.9);
    } else {
      s.frenzyTimer -= dt;
      if (s.frenzyTimer <= 0 && s.elapsed > 20) {
        s.frenzy = 18;
        s.frenzyTimer = rand(46, 72);
        say('✦ A feeding frenzy — they are biting fast!');
      }
    }
    if (s.elapsed >= DAY_SECONDS + s.coffees * 45 && s.phase !== 'fighting') {
      s.phase = 'dayend';
      s.shopOpen = false;
      sfx.dayEnd();
    }
  }

  // Rod posture follows the action.
  const rodTargets = {
    title: -0.52, idle: -0.52, charging: -0.52 - s.power * 0.62,
    casting: -0.18, waiting: -0.46, bite: -0.46, fighting: -0.34,
    landed: -0.78, dayend: -0.52,
  };
  const target = rodTargets[s.phase] ?? -0.52;
  s.rodAngle += (target - s.rodAngle) * Math.min(1, dt * (s.phase === 'casting' ? 14 : 6));
  s.anglerLean += (((s.phase === 'fighting' && s.reeling) ? 1
    : s.phase === 'charging' ? -0.7 : 0) - s.anglerLean) * Math.min(1, dt * 5);

  switch (s.phase) {
    case 'charging': {
      s.power += s.powerDir * dt * 0.85;
      if (s.power >= 1) { s.power = 1; s.powerDir = -1; }
      if (s.power <= 0) { s.power = 0; s.powerDir = 1; }
      s.castZoneName = zoneAt(448 + s.power * 712).name;
      break;
    }
    case 'casting': {
      const f = s.castFlight;
      f.t += dt / f.dur;
      const t = Math.min(1, f.t);
      s.bobber.x = f.x0 + (f.x1 - f.x0) * t;
      s.bobber.y = f.y0 + (f.y1 - f.y0) * t - Math.sin(t * Math.PI) * 130;
      if (f.t >= 1) landBobber();
      break;
    }
    case 'waiting': {
      s.wait.timer -= dt;
      if (s.wait.timer <= 0) {
        if (s.wait.nibblesLeft > 0) {
          doNibble();
          s.wait.nibblesLeft--;
          s.wait.timer = rand(0.55, 1.5) * (s.frenzy > 0 ? 0.55 : 1);
        } else {
          doBite();
        }
      }
      break;
    }
    case 'bite': {
      s.wait.timer -= dt;
      if (s.wait.timer <= 0) reelInEmpty('late');
      break;
    }
    case 'fighting': {
      const h = s.hooked;
      const sp = h.catch.species;
      h.fightAge += dt;
      const tired = Math.max(0.35, 1 - h.fightAge / 34);
      const strength = sp.strength * tired;
      h.surgeTimer -= dt;
      if (h.surgeTimer <= 0) {
        h.surging = !h.surging;
        h.surgeTimer = h.surging ? rand(0.8, 1.5) : rand(1.5, 3.1) * (1.25 - strength * 0.5);
        if (h.surging) {
          particles.splash(h.fishX, WATER_Y + 26, 10, 0.8);
          ripple(h.fishX, WATER_Y + 30, 52, 0.9);
          sfx.splash(false);
        }
      }
      const rodPower = 1 + s.gear.rod * 0.34;
      if (s.reeling) {
        h.dist -= (52 * rodPower) * (h.surging ? 0.16 : 1) * dt;
        s.tension += dt * (13 + strength * 34) * (h.surging ? 2.15 : 1) / rodPower;
        s.reelTickTimer -= dt;
        if (s.reelTickTimer <= 0) {
          s.reelTickTimer = h.surging ? 0.05 : 0.09;
          sfx.reelTick(h.surging);
        }
      } else {
        s.tension -= 40 * dt;
        h.dist += (h.surging ? 30 * (0.4 + strength) : 3.5) * dt;
      }
      s.tension = Math.max(4, s.tension);
      h.dist = Math.min(830, h.dist);
      // Fish position: deep and far, shallow and leaping near the dock.
      h.fishX = 356 + h.dist;
      const nearT = Math.max(0, 1 - h.dist / 300);
      h.leapTimer -= dt;
      if (!h.leap && nearT > 0.25 && h.leapTimer <= 0) {
        h.leap = { t: 0, dur: rand(0.55, 0.8) };
        particles.splash(h.fishX, WATER_Y + 24, 16, 1);
        sfx.splash(true);
      }
      if (h.leap) {
        h.leap.t += dt / h.leap.dur;
        const t = Math.min(1, h.leap.t);
        h.fishY = WATER_Y + 30 - Math.sin(t * Math.PI) * (66 + nearT * 46);
        h.angle = Math.PI + (t - 0.5) * 1.7; // nose up, then nose down
        if (h.leap.t >= 1) {
          h.leap = null;
          h.leapTimer = rand(1.1, 2.6);
          particles.splash(h.fishX, WATER_Y + 26, 18, 1);
          ripple(h.fishX, WATER_Y + 30, 62, 1);
          sfx.splash(true);
        }
      } else {
        h.fishY = WATER_Y + 118 - nearT * 72 + Math.sin(s.time * 2.6) * 9;
        h.angle = Math.PI + Math.sin(s.time * 3.1) * 0.16 + (h.surging ? 0.22 : 0);
      }
      if (rng() < dt * (h.surging ? 9 : 2.5)) {
        ripple(h.fishX + rand(-16, 16), WATER_Y + 28, rand(24, 48), 0.85);
      }
      if (s.tension >= s.tensionCap) snapLine();
      else if (h.dist <= 56) landFish();
      break;
    }
    case 'landed': {
      s.catchCardAge += dt;
      if (s.catchCardAge > 3.1) s.phase = 'idle';
      break;
    }
  }

  // The prompt always names the next useful action.
  s.prompt = s.shopOpen ? ''
    : s.phase === 'idle' ? 'Hold SPACE to cast  ·  B for the tackle shop'
    : s.phase === 'waiting' ? 'Wait for the plunge…'
    : s.phase === 'bite' ? 'STRIKE!  (SPACE)'
    : s.phase === 'landed' ? 'SPACE to cast again'
    : '';
}

// ---- draw -------------------------------------------------------------------

function draw() {
  drawSky(g, s);
  drawShore(g, s);
  drawWater(g, s);
  for (const f of s.shadows) {
    if (s.phase === 'fighting' && f.biter) continue;
    drawShadowFish(g, s, f);
  }
  drawRipples(g, s.ripples);

  // The hooked fish, under the surface or in the air.
  if (s.phase === 'fighting' && s.hooked) {
    const h = s.hooked;
    const len = 74 + h.catch.sizeT * 74 + h.catch.species.strength * 34;
    if (h.fishY > WATER_Y + 34) { // underwater: dimmed by the lake
      g.save();
      g.globalAlpha = 0.82;
      drawFish(g, h.catch.species, h.fishX, h.fishY, len, h.angle, s.time, h.surging ? 0.8 : 0.35);
      g.restore();
      g.fillStyle = 'rgba(24,64,96,0.3)';
      g.beginPath();
      g.ellipse(h.fishX, h.fishY, len * 0.55, len * 0.3, 0, 0, Math.PI * 2);
      g.fill();
    } else {
      drawFish(g, h.catch.species, h.fishX, h.fishY, len, h.angle, s.time, 0.9);
    }
  }
  // Just-landed fish, held up beside the angler.
  if (s.phase === 'landed' && s.lastCatch) {
    const len = 88 + s.lastCatch.sizeT * 66;
    drawFish(g, s.lastCatch.species, 398, 348, len,
      -0.5 + Math.sin(s.time * 6) * 0.1, s.time, 0.85);
  }

  const tip = drawDockAndAngler(g, s);

  // Line and bobber, in whatever state they are.
  if (s.phase === 'fighting' && s.hooked) {
    const h = s.hooked;
    const mouthX = h.fishX - Math.cos(h.angle) * 30;
    const mouthY = h.fishY - Math.sin(h.angle) * 30;
    drawLine(g, tip, mouthX, mouthY, Math.min(1, s.tension / s.tensionCap + 0.25), s.time);
  } else if (s.bobber && ['casting', 'waiting', 'bite'].includes(s.phase)) {
    const yy = s.phase === 'casting' ? s.bobber.y
      : drawBobber(g, s.bobber.x, s.bobber.y, s.bobberDip, s.time);
    if (s.phase === 'casting') drawBobber(g, s.bobber.x, s.bobber.y, 0, s.time);
    drawLine(g, tip, s.bobber.x, yy - 8, s.phase === 'bite' ? 0.85 : 0.12, s.time);
  } else if (['idle', 'charging', 'title'].includes(s.phase)) {
    // Bobber dangling from the rod tip, ready.
    const sway = Math.sin(s.time * 1.8) * (s.phase === 'charging' ? 13 : 5);
    const bx = tip.tipX + sway * 0.4;
    const by = tip.tipY + 40 + Math.cos(s.time * 1.8) * 3;
    drawLine(g, tip, bx, by - 8, 0.3, s.time);
    drawBobber(g, bx, by, 0, s.time);
  }

  particles.draw(g);
  drawBiteTell(g, s);
  drawFloaters(g, s);

  if (s.phase !== 'title') {
    drawTopBar(g, s);
    drawCatchLog(g, s);
    drawPromptAndMeters(g, s);
    drawMessage(g, s);
  }
  if (s.phase === 'landed') drawCatchCard(g, s);
  if (s.shopOpen) s.shopButtons = drawShop(g, s);
  if (s.phase === 'title') drawTitle(g, s);
  if (s.phase === 'dayend') drawDayEnd(g, s);
  if (s.paused) drawPaused(g);
}

// ---- input ------------------------------------------------------------------

function press() {
  initAudio();
  if (s.paused) return;
  if (s.shopOpen) return; // shop clicks handled separately
  switch (s.phase) {
    case 'title': s.phase = 'idle'; break;
    case 'idle': startCharging(); break;
    case 'waiting': reelInEmpty('early'); break;
    case 'bite': hookFish(); s.reeling = true; break;
    case 'fighting': s.reeling = true; break;
    case 'landed': s.phase = 'idle'; startCharging(); break;
    case 'dayend': restart(); break;
  }
}
function release() {
  if (s.phase === 'charging') releaseCast();
  if (s.phase === 'fighting') s.reeling = false;
}

function restart() {
  s.elapsed = 0;
  s.dusk01 = 0;
  s.coins = 20;
  s.dayTotal = 0;
  s.catches = [];
  s.best = null;
  s.lastCatch = null;
  s.escaped = 0;
  s.snapped = 0;
  s.coffees = 0;
  s.gear = { rod: 0, bait: 0, line: false, lantern: false };
  s.phase = 'idle';
  s.bobber = null;
  s.hooked = null;
  s.frenzy = 0;
  s.frenzyTimer = rand(38, 58);
  makeShadows();
  say('Another evening. The lake resets its secrets.');
}

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') {
    e.preventDefault();
    if (!e.repeat) press();
    return;
  }
  const key = e.key.toLowerCase();
  if (key === 'b' || key === 'escape') {
    if (s.phase === 'idle' || s.shopOpen) {
      s.shopOpen = !s.shopOpen && s.phase === 'idle';
      initAudio();
    }
  } else if (key === 'm') {
    initAudio();
    setMuted(!isMuted());
    say(isMuted() ? 'Sound off.' : 'Sound on.');
  } else if (key === 'p') {
    if (!['title', 'dayend'].includes(s.phase)) s.paused = !s.paused;
  } else if (key === 'r' && s.phase === 'dayend') {
    restart();
  } else if (s.shopOpen && key >= '1' && key <= '7') {
    buy(SHOP[Number(key) - 1]);
  }
});
window.addEventListener('keyup', (e) => {
  if (e.code === 'Space') release();
});

function canvasPos(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) / rect.width * W,
    y: (e.clientY - rect.top) / rect.height * H,
  };
}
canvas.addEventListener('pointerdown', (e) => {
  const p = canvasPos(e);
  s.mouse = p;
  initAudio();
  if (s.shopOpen) {
    const hit = s.shopButtons.find(b =>
      p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
    if (hit) buy(hit.item);
    return;
  }
  press();
});
canvas.addEventListener('pointerup', () => release());
canvas.addEventListener('pointermove', (e) => { s.mouse = canvasPos(e); });

function fitCanvas() {
  // Screenshot staging fills the frame exactly; normal play keeps a margin.
  const margin = params.has('shot') ? 1 : 0.985;
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H) * margin;
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
  if (params.has('shot')) canvas.style.borderRadius = '0';
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

// ---- screenshot staging -------------------------------------------------------
// ?shot=cover|cast|shop|catch freezes a real moment of the game (seeded), so the
// entry's screenshots are renders of the game's own state, never mockups.
function stageCatch(speciesId, weightKg, value, isBest = false) {
  const species = SPECIES.find(sp => sp.id === speciesId);
  const [lo, hi] = species.weightKg;
  return { species, weightKg, value, sizeT: (weightKg - lo) / (hi - lo), isBest };
}
function stageLog(entries) {
  s.catches = entries;
  s.dayTotal = entries.reduce((sum, c) => sum + c.value, 0);
  s.best = entries.reduce((a, c) => (!a || c.value > a.value ? c : a), null);
}
function stageShot(name) {
  s.frozen = true;
  s.time = 42.7;
  if (name === 'cover') {
    s.phase = 'fighting';
    s.elapsed = 149; s.dusk01 = 0.62;
    s.coins = 486;
    stageLog([
      stageCatch('perch', 0.62, 24), stageCatch('minnow', 0.21, 8),
      stageCatch('pike', 1.9, 118), stageCatch('dace', 0.44, 21),
      stageCatch('trout', 1.12, 86),
    ]);
    const c = stageCatch('trout', 1.84, 168);
    s.hooked = {
      catch: c, dist: 168, fishX: 524, fishY: WATER_Y - 64,
      angle: Math.PI + 0.62, surging: true, surgeTimer: 1, fightAge: 9,
      leap: { t: 0.42, dur: 0.7 }, leapTimer: 2,
    };
    s.tension = 71; s.tensionCap = 118;
    s.gear = { rod: 1, bait: 1, line: false, lantern: false };
    s.reeling = true;
    s.rodAngle = -0.34;
    particles.splash(524, WATER_Y + 26, 30, 1.25);
    ripple(524, WATER_Y + 30, 86, 1.4);
    ripple(524, WATER_Y + 30, 48, 1.1);
    say('Hooked — a Moonfin Trout!');
    s.messageAge = 0.4;
  } else if (name === 'cast') {
    s.phase = 'waiting';
    s.elapsed = 72; s.dusk01 = 0.3;
    s.coins = 214;
    stageLog([
      stageCatch('perch', 0.55, 20), stageCatch('minnow', 0.18, 7),
      stageCatch('pike', 1.4, 84),
    ]);
    s.bobber = { x: 1012, y: WATER_Y + 38 };
    s.bobberDip = 6;
    s.nibbleFlash = 0.5;
    s.wait = { species: SPECIES.find(sp => sp.id === 'catfish'), zone: zoneAt(1012),
      stage: 'nibble', timer: 1, nibblesLeft: 1 };
    const biter = s.shadows[0];
    biter.biter = true; biter.x = 972; biter.y = WATER_Y + 84; biter.size = 82; biter.dir = 1;
    s.rodAngle = -0.46;
    ripple(1012, WATER_Y + 42, 44, 1.2);
    ripple(1012, WATER_Y + 42, 24, 0.9);
    s.prompt = 'Wait for the plunge…';
    say('Deep Hole — catfish, eels, Old Lantern');
    s.messageAge = 0.6;
  } else if (name === 'shop') {
    s.phase = 'idle';
    s.shopOpen = true;
    s.elapsed = 132; s.dusk01 = 0.55;
    s.coins = 642;
    s.gear = { rod: 1, bait: 1, line: false, lantern: false };
    stageLog([
      stageCatch('perch', 0.62, 24), stageCatch('pike', 1.9, 118),
      stageCatch('trout', 1.12, 86), stageCatch('dace', 0.44, 21),
      stageCatch('catfish', 3.4, 196), stageCatch('eel', 0.9, 104),
    ]);
    s.rodAngle = -0.52;
  } else if (name === 'catch') {
    s.phase = 'landed';
    s.elapsed = 187; s.dusk01 = 0.78;
    s.coins = 904;
    const koi = stageCatch('koi', 3.12, 412, true);
    stageLog([
      stageCatch('perch', 0.62, 24), stageCatch('pike', 1.9, 118),
      stageCatch('trout', 1.84, 168), stageCatch('catfish', 3.4, 196),
      stageCatch('eel', 0.9, 104), koi,
    ]);
    s.lastCatch = koi;
    s.catchCardAge = 0.6;
    s.gear = { rod: 1, bait: 2, line: true, lantern: false };
    s.rodAngle = -0.78;
    particles.sparkle(398, 348, 26);
    floater(430, 300, '+412 coins', '#ffd97a', 27);
    s.prompt = 'SPACE to cast again';
  }
}
if (params.has('shot')) stageShot(params.get('shot'));

// ---- main loop ----------------------------------------------------------------

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A small handle for scripted verification (and curious anglers in devtools).
window.__duskwater = { state: s, press, release, buy, restart, update };
