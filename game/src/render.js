// render.js — painting Duskwater: sunset sky, layered hills, shimmering water,
// the dock and angler, a rod that bends under load, and fish drawn true to species.
// Everything is canvas paths; there are no image files.

export const W = 1280;
export const H = 720;
export const WATER_Y = 302;
export const DOCK_Y = 434;
export const ANGLER_X = 258;

function lerp(a, b, t) { return a + (b - a) * t; }
function mix(c1, c2, t) {
  return `rgb(${Math.round(lerp(c1[0], c2[0], t))},${Math.round(lerp(c1[1], c2[1], t))},${Math.round(lerp(c1[2], c2[2], t))})`;
}
// Three-stop sunset ramp: golden hour -> ember dusk -> blue night.
function ramp(stops, t) {
  if (t < 0.55) return mix(stops[0], stops[1], t / 0.55);
  return mix(stops[1], stops[2], (t - 0.55) / 0.45);
}

// Deterministic pseudo-random for scenery so the shore never reshuffles.
function seeded(n) {
  let x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

const STARS = Array.from({ length: 130 }, (_, i) => ({
  x: seeded(i + 1) * W, y: seeded(i + 200) * 240, r: 0.6 + seeded(i + 400) * 1.5,
  tw: seeded(i + 600) * Math.PI * 2,
}));
const PINES_FAR = Array.from({ length: 46 }, (_, i) => ({ x: i * 29 + seeded(i + 11) * 16, h: 26 + seeded(i + 31) * 34 }));
const PINES_NEAR = Array.from({ length: 30 }, (_, i) => ({ x: i * 45 + seeded(i + 71) * 22, h: 40 + seeded(i + 91) * 46 }));
const REEDS = Array.from({ length: 42 }, (_, i) => ({
  x: 428 + seeded(i + 131) * 215, h: 44 + seeded(i + 151) * 58, lean: (seeded(i + 171) - 0.5) * 14,
  head: seeded(i + 191) > 0.55,
}));
const LILIES = Array.from({ length: 9 }, (_, i) => ({
  x: 452 + seeded(i + 211) * 190, y: WATER_Y + 16 + seeded(i + 231) * 74, r: 13 + seeded(i + 251) * 15,
  flower: seeded(i + 271) > 0.6,
}));
const CLOUDS = Array.from({ length: 7 }, (_, i) => ({
  x: seeded(i + 311) * W, y: 34 + seeded(i + 331) * 130, s: 0.7 + seeded(i + 351) * 1.3,
  drift: 2.2 + seeded(i + 371) * 3.4,
}));

export function drawSky(g, s) {
  const d = s.dusk01;
  const grad = g.createLinearGradient(0, 0, 0, WATER_Y + 30);
  grad.addColorStop(0, ramp([[74, 116, 178], [52, 62, 120], [13, 18, 44]], d));
  grad.addColorStop(0.55, ramp([[238, 166, 110], [196, 96, 96], [38, 40, 84]], d));
  grad.addColorStop(1, ramp([[255, 196, 120], [255, 126, 92], [74, 58, 104]], d));
  g.fillStyle = grad;
  g.fillRect(0, 0, W, WATER_Y + 2);

  // Stars fade in as the light goes.
  if (d > 0.35) {
    for (const star of STARS) {
      const a = (d - 0.35) / 0.65 * (0.45 + 0.55 * Math.abs(Math.sin(s.time * 0.7 + star.tw)));
      g.fillStyle = `rgba(255,246,220,${a.toFixed(3)})`;
      g.beginPath(); g.arc(star.x, star.y, star.r, 0, Math.PI * 2); g.fill();
    }
  }

  // The sun sinks toward the far shore; its glow lingers after it sets.
  const sunX = 872;
  const sunY = lerp(196, WATER_Y + 46, Math.pow(d, 0.9));
  const glow = g.createRadialGradient(sunX, sunY, 8, sunX, sunY, 340);
  const glowA = lerp(0.55, 0.16, d);
  glow.addColorStop(0, `rgba(255,190,110,${glowA})`);
  glow.addColorStop(1, 'rgba(255,150,90,0)');
  g.fillStyle = glow;
  g.fillRect(sunX - 360, sunY - 360, 720, 720);
  if (sunY < WATER_Y + 24) {
    g.fillStyle = ramp([[255, 226, 160], [255, 176, 102], [255, 140, 90]], d);
    g.beginPath(); g.arc(sunX, sunY, 34, 0, Math.PI * 2); g.fill();
  }

  // Moon rises opposite, late in the evening.
  if (d > 0.45) {
    const mx = 150, my = lerp(150, 74, (d - 0.45) / 0.55);
    const a = Math.min(1, (d - 0.45) / 0.3);
    g.save();
    g.globalAlpha = a;
    g.fillStyle = '#f4ecd8';
    g.beginPath();
    g.arc(mx, my, 21, Math.PI * 0.32, Math.PI * 1.68);
    g.quadraticCurveTo(mx + 16, my, mx + Math.cos(Math.PI * 0.32) * 21, my + Math.sin(Math.PI * 0.32) * 21);
    g.closePath(); g.fill();
    g.restore();
  }

  // Clouds, lit from below by whatever light is left.
  for (const c of CLOUDS) {
    const x = ((c.x + s.time * c.drift) % (W + 320)) - 160;
    g.fillStyle = ramp([[255, 214, 178], [232, 150, 140], [52, 56, 96]], d);
    g.globalAlpha = 0.42;
    for (const [dx, dy, r] of [[0, 0, 34], [36, 6, 26], [-38, 8, 24], [12, -12, 24]]) {
      g.beginPath();
      g.ellipse(x + dx * c.s, c.y + dy * c.s, r * c.s * 1.7, r * c.s * 0.52, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
  }
}

function pine(g, x, baseY, h, color) {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(x, baseY - h);
  g.lineTo(x + h * 0.24, baseY - h * 0.34);
  g.lineTo(x + h * 0.1, baseY - h * 0.34);
  g.lineTo(x + h * 0.3, baseY);
  g.lineTo(x - h * 0.3, baseY);
  g.lineTo(x - h * 0.1, baseY - h * 0.34);
  g.lineTo(x - h * 0.24, baseY - h * 0.34);
  g.closePath();
  g.fill();
}

export function drawShore(g, s) {
  const d = s.dusk01;
  // Far ridge
  g.fillStyle = ramp([[96, 110, 150], [74, 70, 118], [26, 32, 64]], d);
  g.beginPath();
  g.moveTo(0, WATER_Y);
  for (let x = 0; x <= W; x += 64) {
    g.lineTo(x, WATER_Y - 66 - Math.sin(x * 0.004 + 1.7) * 30 - seeded(x) * 12);
  }
  g.lineTo(W, WATER_Y);
  g.closePath(); g.fill();
  for (const p of PINES_FAR) {
    const baseY = WATER_Y - 52 - Math.sin(p.x * 0.004 + 1.7) * 30;
    pine(g, p.x, baseY, p.h, ramp([[70, 92, 128], [54, 56, 100], [20, 26, 54]], d));
  }
  // Near shore, darker, with a gap where the sun sets.
  g.fillStyle = ramp([[52, 78, 92], [44, 52, 88], [16, 22, 46]], d);
  g.beginPath();
  g.moveTo(0, WATER_Y);
  for (let x = 0; x <= W; x += 64) {
    const dip = Math.exp(-Math.pow((x - 872) / 190, 2)) * 44;
    g.lineTo(x, WATER_Y - 30 - Math.sin(x * 0.006 + 0.4) * 13 + dip);
  }
  g.lineTo(W, WATER_Y);
  g.closePath(); g.fill();
  for (const p of PINES_NEAR) {
    if (Math.abs(p.x - 872) < 120) continue;
    const baseY = WATER_Y - 20 - Math.sin(p.x * 0.006 + 0.4) * 13;
    pine(g, p.x, baseY, p.h, ramp([[36, 62, 70], [32, 42, 74], [12, 18, 40]], d));
  }
}

export function drawWater(g, s) {
  const d = s.dusk01;
  const grad = g.createLinearGradient(0, WATER_Y, 0, H);
  grad.addColorStop(0, ramp([[240, 166, 104], [214, 118, 96], [64, 62, 110]], d));
  grad.addColorStop(0.16, ramp([[92, 138, 158], [74, 96, 138], [30, 44, 86]], d));
  grad.addColorStop(0.55, ramp([[38, 88, 116], [34, 66, 108], [18, 34, 70]], d));
  grad.addColorStop(1, ramp([[18, 52, 82], [16, 44, 80], [10, 24, 52]], d));
  g.fillStyle = grad;
  g.fillRect(0, WATER_Y, W, H - WATER_Y);

  // Sun glitter path.
  const sunX = 872;
  const glitterA = Math.max(0, 1 - d * 1.25);
  if (glitterA > 0.02) {
    for (let i = 0; i < 90; i++) {
      const y = WATER_Y + 4 + seeded(i + 501) * 300;
      const spread = 26 + (y - WATER_Y) * 0.55;
      const x = sunX + (seeded(i + 601) - 0.5) * 2 * spread
        + Math.sin(s.time * 1.7 + i * 2.3) * 7;
      const wdt = 8 + seeded(i + 701) * 30 * (0.4 + (y - WATER_Y) / 300);
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(s.time * 2.2 + i * 1.71));
      g.fillStyle = `rgba(255,${Math.round(lerp(205, 150, d))},110,${(glitterA * tw * 0.5).toFixed(3)})`;
      g.fillRect(x - wdt / 2, y, wdt, 2);
    }
  }
  // Moon glitter, late.
  if (d > 0.6) {
    const a = (d - 0.6) / 0.4;
    for (let i = 0; i < 40; i++) {
      const y = WATER_Y + 4 + seeded(i + 801) * 260;
      const spread = 18 + (y - WATER_Y) * 0.4;
      const x = 150 + (seeded(i + 901) - 0.5) * 2 * spread + Math.sin(s.time * 1.4 + i) * 5;
      g.fillStyle = `rgba(220,232,255,${(a * 0.28 * Math.abs(Math.sin(s.time * 1.8 + i * 2.1))).toFixed(3)})`;
      g.fillRect(x - 9, y, 18, 2);
    }
  }

  // Drifting surface wavelets.
  g.strokeStyle = `rgba(255,235,210,${lerp(0.16, 0.05, d).toFixed(3)})`;
  g.lineWidth = 1.4;
  for (let i = 0; i < 46; i++) {
    const y = WATER_Y + 8 + seeded(i + 1001) * 390;
    const speed = 6 + seeded(i + 1101) * 10;
    const x = ((seeded(i + 1201) * W + s.time * speed) % (W + 120)) - 60;
    const len = 16 + seeded(i + 1301) * 44;
    const wob = Math.sin(s.time * 1.3 + i * 1.9) * 1.6;
    g.beginPath();
    g.moveTo(x, y + wob);
    g.quadraticCurveTo(x + len / 2, y - 2.4 + wob, x + len, y + wob);
    g.stroke();
  }

  // Deep hole: a darker pool with rising bubbles, and the sunken log.
  const hole = g.createRadialGradient(1046, WATER_Y + 130, 10, 1046, WATER_Y + 130, 190);
  hole.addColorStop(0, 'rgba(6,20,44,0.5)');
  hole.addColorStop(1, 'rgba(6,20,44,0)');
  g.fillStyle = hole;
  g.fillRect(830, WATER_Y, 450, 420);
  for (let i = 0; i < 14; i++) {
    const cycle = (s.time * (0.05 + seeded(i + 1401) * 0.05) + seeded(i + 1501)) % 1;
    const bx = 1006 + seeded(i + 1601) * 90 + Math.sin(s.time * 2 + i) * 3;
    const by = WATER_Y + 210 - cycle * 196;
    g.strokeStyle = `rgba(200,230,255,${(0.4 * (1 - cycle)).toFixed(3)})`;
    g.lineWidth = 1;
    g.beginPath(); g.arc(bx, by, 1.6 + cycle * 2.6, 0, Math.PI * 2); g.stroke();
  }
  // Sunken log, half awash.
  g.save();
  g.translate(1096, WATER_Y + 12);
  g.rotate(-0.045);
  g.fillStyle = ramp([[92, 70, 54], [74, 56, 52], [34, 32, 46]], d);
  g.beginPath(); g.ellipse(0, 0, 86, 13, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = ramp([[120, 94, 70], [96, 74, 66], [44, 42, 58]], d);
  g.beginPath(); g.ellipse(-6, -5, 78, 8, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(40,26,18,0.5)';
  g.lineWidth = 2;
  g.beginPath(); g.moveTo(-70, -2); g.quadraticCurveTo(0, -8, 66, -3); g.stroke();
  g.restore();

  // Lily pads and reed bed in the shallows.
  for (const pad of LILIES) {
    g.fillStyle = ramp([[64, 128, 84], [50, 104, 78], [24, 58, 58]], d);
    g.beginPath();
    g.ellipse(pad.x, pad.y + Math.sin(s.time * 1.1 + pad.x) * 1.4, pad.r, pad.r * 0.36, 0, 0.35, Math.PI * 2 - 0.35);
    g.lineTo(pad.x, pad.y);
    g.closePath(); g.fill();
    if (pad.flower) {
      g.fillStyle = '#f6c9d8';
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2 + 0.4;
        g.beginPath();
        g.ellipse(pad.x + Math.cos(a) * 4, pad.y - 3 + Math.sin(a) * 2, 4.4, 2.6, a, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = '#ffd97a';
      g.beginPath(); g.arc(pad.x, pad.y - 3, 2.4, 0, Math.PI * 2); g.fill();
    }
  }
  for (const reed of REEDS) {
    const sway = Math.sin(s.time * 0.9 + reed.x * 0.05) * 3;
    g.strokeStyle = ramp([[58, 110, 72], [46, 92, 70], [22, 52, 52]], d);
    g.lineWidth = 2.6;
    g.beginPath();
    g.moveTo(reed.x, WATER_Y + 26);
    g.quadraticCurveTo(reed.x + reed.lean * 0.4, WATER_Y + 26 - reed.h * 0.6,
      reed.x + reed.lean + sway, WATER_Y + 26 - reed.h);
    g.stroke();
    if (reed.head) {
      g.fillStyle = ramp([[110, 76, 48], [92, 62, 48], [44, 36, 44]], d);
      g.beginPath();
      g.ellipse(reed.x + reed.lean + sway, WATER_Y + 20 - reed.h, 3.4, 11, reed.lean * 0.02, 0, Math.PI * 2);
      g.fill();
    }
  }

  // Zone labels resting on the water.
  g.font = 'italic 15px Georgia, serif';
  g.textAlign = 'center';
  g.fillStyle = `rgba(255,240,218,${lerp(0.5, 0.34, d).toFixed(3)})`;
  g.fillText('· the reeds ·', 536, WATER_Y + 96);
  g.fillText('· open water ·', 780, WATER_Y + 96);
  g.fillText('· deep hole ·', 1046, WATER_Y + 96);
  g.textAlign = 'left';
}

// A fish silhouette swimming under the surface (before it ever bites).
export function drawShadowFish(g, s, f) {
  const depth = Math.min(1, (f.y - WATER_Y) / 260);
  g.save();
  g.translate(f.x, f.y);
  g.scale(f.dir, 1);
  g.fillStyle = `rgba(10,30,52,${(0.42 - depth * 0.2).toFixed(3)})`;
  const len = f.size;
  const wag = Math.sin(s.time * 6 + f.phase) * len * 0.08;
  g.beginPath();
  g.moveTo(len * 0.5, 0);
  g.quadraticCurveTo(len * 0.1, -len * 0.2, -len * 0.32, -len * 0.05);
  g.lineTo(-len * 0.52, -len * 0.2 + wag);
  g.lineTo(-len * 0.44, wag * 0.4);
  g.lineTo(-len * 0.52, len * 0.2 + wag);
  g.lineTo(-len * 0.32, len * 0.05);
  g.quadraticCurveTo(len * 0.1, len * 0.2, len * 0.5, 0);
  g.fill();
  g.restore();
}

// The full-colour fish: hooked, leaping, or held up for the catch card.
// `len` is nose-to-tail pixels; drawn facing +x, rotated by `angle`.
export function drawFish(g, species, x, y, len, angle, time, flop = 0) {
  const body = species.body;
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  const wag = Math.sin(time * 10 + flop * 9) * (0.12 + flop * 0.3);
  const L = len;
  const depthRatio = { minnow: 0.3, perch: 0.42, dace: 0.34, pike: 0.24, trout: 0.36,
    catfish: 0.4, eel: 0.16, koi: 0.4, lantern: 0.62 }[body] || 0.36;
  const D = L * depthRatio;

  // Tail fin (behind body), wagging.
  const tailColors = { minnow: '#e8a24e', perch: '#c96f3b', dace: '#b87333', pike: '#5d7d4a',
    trout: '#7fa8c9', catfish: '#6e5a4e', eel: '#bfe3dd', koi: '#f2e3ce', lantern: '#3d5a80' };
  g.save();
  g.translate(-L * 0.34, 0);
  g.rotate(wag);
  g.fillStyle = tailColors[body];
  g.globalAlpha = body === 'eel' ? 0.75 : 0.92;
  g.beginPath();
  if (body === 'eel') {
    g.moveTo(0, -D * 0.4);
    g.quadraticCurveTo(-L * 0.34, -D * 0.2, -L * 0.42, 0);
    g.quadraticCurveTo(-L * 0.34, D * 0.2, 0, D * 0.4);
  } else if (body === 'koi' || body === 'lantern') {
    g.moveTo(0, 0);
    g.quadraticCurveTo(-L * 0.3, -D * 0.75, -L * 0.38, -D * 0.5);
    g.quadraticCurveTo(-L * 0.26, 0, -L * 0.38, D * 0.5);
    g.quadraticCurveTo(-L * 0.3, D * 0.75, 0, 0);
  } else {
    g.moveTo(0, 0);
    g.lineTo(-L * 0.26, -D * 0.62);
    g.lineTo(-L * 0.2, 0);
    g.lineTo(-L * 0.26, D * 0.62);
  }
  g.closePath(); g.fill();
  g.restore();
  g.globalAlpha = 1;

  // Body silhouette path, reused for fill and clipped patterns.
  const bodyPath = () => {
    g.beginPath();
    if (body === 'eel') {
      g.moveTo(L * 0.5, 0);
      g.bezierCurveTo(L * 0.2, -D * 0.62, -L * 0.2, -D * 0.5, -L * 0.38, -D * 0.18);
      g.lineTo(-L * 0.38, D * 0.18);
      g.bezierCurveTo(-L * 0.2, D * 0.5, L * 0.2, D * 0.62, L * 0.5, 0);
    } else if (body === 'lantern') {
      g.moveTo(L * 0.42, 0);
      g.bezierCurveTo(L * 0.4, -D * 0.62, -L * 0.05, -D * 0.66, -L * 0.34, -D * 0.3);
      g.bezierCurveTo(-L * 0.44, 0, -L * 0.34, D * 0.34, -L * 0.05, D * 0.6);
      g.bezierCurveTo(L * 0.28, D * 0.6, L * 0.42, D * 0.34, L * 0.42, 0);
    } else if (body === 'pike') {
      g.moveTo(L * 0.54, D * 0.04);
      g.bezierCurveTo(L * 0.34, -D * 0.42, -L * 0.1, -D * 0.5, -L * 0.36, -D * 0.16);
      g.lineTo(-L * 0.36, D * 0.16);
      g.bezierCurveTo(-L * 0.1, D * 0.5, L * 0.3, D * 0.44, L * 0.5, D * 0.2);
      g.quadraticCurveTo(L * 0.56, D * 0.12, L * 0.54, D * 0.04);
    } else {
      g.moveTo(L * 0.5, 0);
      g.bezierCurveTo(L * 0.28, -D * 0.58, -L * 0.12, -D * 0.56, -L * 0.36, -D * 0.14);
      g.lineTo(-L * 0.36, D * 0.14);
      g.bezierCurveTo(-L * 0.12, D * 0.56, L * 0.28, D * 0.58, L * 0.5, 0);
    }
    g.closePath();
  };

  const bodyGrad = g.createLinearGradient(0, -D / 2, 0, D / 2);
  const palettes = {
    minnow: ['#f4c46a', '#e8e3c8', '#f7f0d8'],
    perch: ['#7d9b4e', '#a9bd6d', '#e9e4bd'],
    dace: ['#c97e3f', '#e0a05c', '#f3ddba'],
    pike: ['#4e6e3e', '#74955a', '#cfd6a4'],
    trout: ['#5f87ad', '#93b4cc', '#e8eef2'],
    catfish: ['#6b5546', '#8a6f5a', '#cbb49a'],
    eel: ['#cfeee8', '#e6f6f2', '#f4fbf8'],
    koi: ['#f6ead6', '#fbf3e2', '#fffaf0'],
    lantern: ['#2c4a72', '#40648f', '#7d9dbd'],
  };
  const pal = palettes[body];
  bodyGrad.addColorStop(0, pal[0]);
  bodyGrad.addColorStop(0.55, pal[1]);
  bodyGrad.addColorStop(1, pal[2]);
  bodyPath();
  g.globalAlpha = body === 'eel' ? 0.88 : 1;
  g.fillStyle = bodyGrad;
  g.fill();
  g.globalAlpha = 1;

  // Patterns, clipped to the body.
  g.save();
  bodyPath();
  g.clip();
  if (body === 'minnow') {
    g.fillStyle = '#e2703a';
    g.fillRect(-L * 0.36, -D * 0.1, L * 0.86, D * 0.2);
  } else if (body === 'perch') {
    g.fillStyle = 'rgba(46,66,34,0.55)';
    for (let i = 0; i < 5; i++) {
      const bx = L * 0.3 - i * L * 0.15;
      g.beginPath();
      g.moveTo(bx, -D * 0.55); g.lineTo(bx - L * 0.05, D * 0.55);
      g.lineTo(bx - L * 0.1, D * 0.55); g.lineTo(bx - L * 0.05, -D * 0.55);
      g.fill();
    }
  } else if (body === 'dace') {
    g.strokeStyle = 'rgba(120,64,24,0.4)';
    g.lineWidth = 1.4;
    for (let i = 0; i < 6; i++) {
      g.beginPath();
      g.arc(L * 0.32 - i * L * 0.12, 0, D * 0.34, -1.1, 1.1);
      g.stroke();
    }
  } else if (body === 'pike') {
    g.fillStyle = 'rgba(232,238,196,0.75)';
    for (let i = 0; i < 16; i++) {
      const px = L * 0.36 - seeded(i + 7) * L * 0.68;
      const py = (seeded(i + 17) - 0.5) * D * 0.7;
      g.beginPath(); g.ellipse(px, py, L * 0.035, D * 0.09, 0.4, 0, Math.PI * 2); g.fill();
    }
  } else if (body === 'trout') {
    g.fillStyle = 'rgba(232,140,160,0.5)';
    g.fillRect(-L * 0.36, -D * 0.12, L * 0.86, D * 0.24);
    g.fillStyle = 'rgba(30,48,72,0.65)';
    for (let i = 0; i < 26; i++) {
      const px = L * 0.42 - seeded(i + 27) * L * 0.76;
      const py = (seeded(i + 37) - 0.5) * D * 0.84;
      g.beginPath(); g.arc(px, py, 1.6 + seeded(i + 47) * 1.8, 0, Math.PI * 2); g.fill();
    }
  } else if (body === 'koi') {
    g.fillStyle = '#e2703a';
    for (const [px, py, pr] of [[0.26, -0.18, 0.2], [-0.02, 0.14, 0.24], [-0.24, -0.2, 0.17], [0.38, 0.16, 0.13]]) {
      g.beginPath();
      g.ellipse(L * px, D * py, L * pr * 0.62, D * pr, 0.5, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = 'rgba(60,44,36,0.8)';
    g.beginPath(); g.ellipse(-L * 0.12, -D * 0.28, L * 0.07, D * 0.14, 0.4, 0, Math.PI * 2); g.fill();
  } else if (body === 'catfish') {
    g.fillStyle = 'rgba(52,38,28,0.35)';
    for (let i = 0; i < 10; i++) {
      const px = L * 0.3 - seeded(i + 57) * L * 0.62;
      const py = (seeded(i + 67) - 0.5) * D * 0.7;
      g.beginPath(); g.ellipse(px, py, L * 0.06, D * 0.12, 0.2, 0, Math.PI * 2); g.fill();
    }
  } else if (body === 'lantern') {
    g.fillStyle = 'rgba(140,220,255,0.8)';
    for (let i = 0; i < 9; i++) {
      const px = L * 0.3 - i * L * 0.075;
      const py = Math.sin(i * 1.2) * D * 0.3;
      g.beginPath(); g.arc(px, py, 2.2, 0, Math.PI * 2); g.fill();
    }
  }
  // Wet sheen along the back.
  const sheen = g.createLinearGradient(0, -D / 2, 0, D * 0.1);
  sheen.addColorStop(0, 'rgba(255,255,255,0.4)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = sheen;
  g.fillRect(-L * 0.4, -D / 2, L * 0.95, D * 0.6);
  g.restore();

  // Dorsal + pectoral fins.
  g.fillStyle = tailColors[body];
  g.globalAlpha = 0.9;
  g.beginPath();
  if (body === 'perch') { // spiny sail
    g.moveTo(L * 0.16, -D * 0.42);
    for (let i = 0; i < 6; i++) {
      const fx = L * 0.16 - i * L * 0.055;
      g.lineTo(fx - L * 0.026, -D * (0.72 - i * 0.045));
      g.lineTo(fx - L * 0.055, -D * 0.44);
    }
  } else if (body !== 'eel') {
    g.moveTo(L * 0.14, -D * 0.44);
    g.quadraticCurveTo(-L * 0.05, -D * 0.78, -L * 0.24, -D * 0.4);
    g.quadraticCurveTo(-L * 0.05, -D * 0.34, L * 0.14, -D * 0.44);
  }
  g.closePath(); g.fill();
  g.beginPath(); // pectoral fin, paddling
  const paddle = Math.sin(time * 7 + flop * 6) * 0.35;
  g.save();
  g.translate(L * 0.16, D * 0.22);
  g.rotate(0.7 + paddle);
  g.ellipse(-L * 0.07, 0, L * 0.09, D * 0.16, 0, 0, Math.PI * 2);
  g.fill();
  g.restore();
  g.globalAlpha = 1;

  // Gill curve and eye.
  g.strokeStyle = 'rgba(30,40,50,0.35)';
  g.lineWidth = Math.max(1.2, L * 0.012);
  g.beginPath();
  g.arc(L * 0.3, 0, D * 0.36, -1.15, 1.15);
  g.stroke();
  const eyeR = body === 'lantern' ? L * 0.055 : L * 0.032;
  g.fillStyle = '#fdf6e3';
  g.beginPath(); g.arc(L * 0.36, -D * 0.14, eyeR * 1.35, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#1c2430';
  g.beginPath(); g.arc(L * 0.375, -D * 0.14, eyeR, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.9)';
  g.beginPath(); g.arc(L * 0.385, -D * 0.18, eyeR * 0.36, 0, Math.PI * 2); g.fill();

  // Species signatures.
  if (body === 'catfish') {
    g.strokeStyle = 'rgba(240,228,205,0.9)';
    g.lineWidth = Math.max(1.4, L * 0.014);
    for (const sgn of [-1, 1]) {
      g.beginPath();
      g.moveTo(L * 0.46, D * 0.08 * sgn);
      g.quadraticCurveTo(L * 0.62, D * 0.3 * sgn, L * 0.58, D * 0.52 * sgn);
      g.stroke();
      g.beginPath();
      g.moveTo(L * 0.44, D * 0.16 * sgn);
      g.quadraticCurveTo(L * 0.56, D * 0.42 * sgn, L * 0.5, D * 0.62 * sgn);
      g.stroke();
    }
  }
  if (body === 'pike') { // toothy grin
    g.strokeStyle = 'rgba(30,40,26,0.6)';
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(L * 0.54, D * 0.1);
    g.quadraticCurveTo(L * 0.4, D * 0.2, L * 0.3, D * 0.16);
    g.stroke();
  }
  if (body === 'lantern') { // the glowing lure it is named for
    const lx = L * 0.52, ly = -D * 0.78;
    g.strokeStyle = '#2c4a72';
    g.lineWidth = Math.max(2, L * 0.02);
    g.beginPath();
    g.moveTo(L * 0.3, -D * 0.5);
    g.quadraticCurveTo(L * 0.44, -D * 0.86, lx, ly);
    g.stroke();
    const pulse = 0.75 + 0.25 * Math.sin(time * 3.2);
    const glow = g.createRadialGradient(lx, ly, 1, lx, ly, L * 0.3);
    glow.addColorStop(0, `rgba(255,224,150,${0.85 * pulse})`);
    glow.addColorStop(1, 'rgba(255,200,110,0)');
    g.fillStyle = glow;
    g.beginPath(); g.arc(lx, ly, L * 0.3, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffe9a8';
    g.beginPath(); g.arc(lx, ly, L * 0.045, 0, Math.PI * 2); g.fill();
  }
  g.restore();
}

// The dock, tackle, lantern, and the angler. Returns the rod tip so main.js
// can draw the line from exactly where the rod ends.
export function drawDockAndAngler(g, s) {
  const d = s.dusk01;
  const wood = ramp([[122, 90, 62], [104, 74, 58], [52, 44, 58]], d);
  const woodDark = ramp([[92, 66, 46], [78, 56, 46], [38, 34, 48]], d);

  // Posts going into the water, with ripple rings.
  for (const px of [36, 150, 264, 336]) {
    g.fillStyle = woodDark;
    g.fillRect(px, DOCK_Y - 4, 13, 168);
    g.strokeStyle = 'rgba(220,240,255,0.28)';
    g.lineWidth = 1.4;
    for (let i = 0; i < 2; i++) {
      const rr = ((s.time * 14 + px + i * 22) % 44);
      g.globalAlpha = 0.3 * (1 - rr / 44);
      g.beginPath();
      g.ellipse(px + 6, WATER_Y + 128, 8 + rr, 2.4 + rr * 0.24, 0, 0, Math.PI * 2);
      g.stroke();
    }
    g.globalAlpha = 1;
  }
  // Deck planks.
  g.fillStyle = wood;
  g.fillRect(-6, DOCK_Y, 362, 15);
  g.fillStyle = woodDark;
  g.fillRect(-6, DOCK_Y + 15, 362, 7);
  g.strokeStyle = 'rgba(50,34,22,0.45)';
  g.lineWidth = 1.4;
  for (let x = 14; x < 356; x += 34) {
    g.beginPath(); g.moveTo(x, DOCK_Y + 1); g.lineTo(x, DOCK_Y + 14); g.stroke();
  }
  g.strokeStyle = 'rgba(70,48,30,0.35)';
  for (let i = 0; i < 8; i++) {
    const y = DOCK_Y + 3 + seeded(i + 2001) * 9;
    g.beginPath();
    g.moveTo(seeded(i + 2101) * 200, y);
    g.lineTo(160 + seeded(i + 2201) * 190, y + (seeded(i + 2301) - 0.5) * 3);
    g.stroke();
  }

  // Tackle box and bucket of the day's catch.
  g.fillStyle = ramp([[70, 110, 92], [58, 92, 80], [30, 52, 54]], d);
  g.fillRect(96, DOCK_Y - 26, 52, 26);
  g.fillStyle = ramp([[52, 86, 72], [44, 72, 62], [24, 42, 44]], d);
  g.fillRect(96, DOCK_Y - 32, 52, 8);
  g.strokeStyle = 'rgba(20,30,26,0.6)';
  g.strokeRect(96.5, DOCK_Y - 31.5, 51, 31);
  g.fillStyle = '#d8c58a';
  g.fillRect(116, DOCK_Y - 20, 12, 6);
  // Bucket
  g.fillStyle = ramp([[150, 158, 168], [128, 134, 150], [70, 76, 96]], d);
  g.beginPath();
  g.moveTo(168, DOCK_Y - 34); g.lineTo(202, DOCK_Y - 34);
  g.lineTo(197, DOCK_Y); g.lineTo(173, DOCK_Y);
  g.closePath(); g.fill();
  g.fillStyle = ramp([[96, 150, 176], [80, 126, 156], [44, 76, 110]], d);
  g.beginPath(); g.ellipse(185, DOCK_Y - 33, 16, 4, 0, 0, Math.PI * 2); g.fill();
  if (s.catches.length > 0) { // a tail sticking out of the bucket
    const last = s.catches[s.catches.length - 1];
    drawFish(g, last.species, 188, DOCK_Y - 40, 44, -2.25 + Math.sin(s.time * 3) * 0.08, s.time, 0.4);
  }

  // Lantern on the end post — brighter as night falls, brighter still if bought.
  const lx = 342, ly = DOCK_Y - 58;
  g.fillStyle = woodDark;
  g.fillRect(338, DOCK_Y - 52, 8, 52);
  const lampGlow = 0.25 + d * 0.75 + (s.gear.lantern ? 0.5 : 0);
  const glow = g.createRadialGradient(lx, ly, 2, lx, ly, 130 + lampGlow * 90);
  glow.addColorStop(0, `rgba(255,196,110,${(0.34 * lampGlow).toFixed(3)})`);
  glow.addColorStop(1, 'rgba(255,180,100,0)');
  g.fillStyle = glow;
  g.fillRect(lx - 240, ly - 240, 480, 480);
  g.fillStyle = '#2e2a33';
  g.fillRect(lx - 9, ly - 15, 18, 26);
  g.fillStyle = `rgba(255,${Math.round(lerp(214, 190, d))},120,${(0.55 + lampGlow * 0.45).toFixed(3)})`;
  g.fillRect(lx - 6, ly - 11, 12, 18);
  g.fillStyle = '#2e2a33';
  g.beginPath();
  g.moveTo(lx - 12, ly - 15); g.lineTo(lx, ly - 24); g.lineTo(lx + 12, ly - 15);
  g.closePath(); g.fill();

  // ---- the angler -----------------------------------------------------------
  const ax = ANGLER_X, feetY = DOCK_Y;
  const lean = s.anglerLean || 0; // -1 casting back .. 1 hauling
  const bob = Math.sin(s.time * 1.6) * 1.2;
  const hipX = ax + lean * 7, hipY = feetY - 52 + bob;
  const shoulderX = ax + 4 + lean * 13, shoulderY = feetY - 98 + bob;
  const headX = shoulderX + 3, headY = shoulderY - 17;

  // Legs (waders) and boots.
  g.strokeStyle = ramp([[64, 76, 66], [54, 64, 62], [30, 38, 46]], d);
  g.lineWidth = 11;
  g.lineCap = 'round';
  g.beginPath(); g.moveTo(hipX - 3, hipY); g.lineTo(ax - 13, feetY - 4); g.stroke();
  g.beginPath(); g.moveTo(hipX + 4, hipY); g.lineTo(ax + 17, feetY - 4); g.stroke();
  g.fillStyle = '#33302e';
  g.fillRect(ax - 21, feetY - 6, 19, 6);
  g.fillRect(ax + 11, feetY - 6, 20, 6);
  // Jacket torso.
  g.strokeStyle = ramp([[196, 110, 62], [178, 96, 66], [104, 64, 66]], d);
  g.lineWidth = 21;
  g.beginPath(); g.moveTo(hipX, hipY + 4); g.lineTo(shoulderX, shoulderY + 6); g.stroke();
  // Vest pocket stripe.
  g.strokeStyle = 'rgba(90,52,30,0.55)';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(hipX + 6, hipY - 12); g.lineTo(shoulderX + 7, shoulderY + 16);
  g.stroke();
  // Head, hat, scarf.
  g.fillStyle = '#e8b48c';
  g.beginPath(); g.arc(headX, headY, 12.5, 0, Math.PI * 2); g.fill();
  g.fillStyle = ramp([[222, 190, 110], [204, 168, 104], [122, 104, 84]], d);
  g.beginPath(); g.ellipse(headX + 1, headY - 8, 21, 5.4, -0.08, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(headX, headY - 13, 12, 8.6, 0, Math.PI, Math.PI * 2); g.fill();
  g.fillStyle = '#a8433c';
  g.fillRect(headX - 9, headY + 9, 19, 6);
  g.beginPath();
  g.moveTo(headX - 8, headY + 14);
  g.quadraticCurveTo(headX - 20 - Math.sin(s.time * 2.2) * 3, headY + 26, headX - 13, headY + 38);
  g.lineTo(headX - 4, headY + 36);
  g.quadraticCurveTo(headX - 9, headY + 24, headX - 1, headY + 15);
  g.closePath(); g.fill();

  // Rod: butt at the hands, tip swings with the cast and bends under tension.
  const handX = shoulderX + 17, handY = shoulderY + 26;
  const rodLen = 196 + s.gear.rod * 22;
  const rodAngle = s.rodAngle; // radians, 0 = pointing right, negative = up
  const bend = (s.tension || 0) / 100 * 0.55 + (s.rodBend || 0);
  const tipX = handX + Math.cos(rodAngle + bend * 0.55) * rodLen * (1 - bend * 0.16);
  const tipY = handY + Math.sin(rodAngle + bend * 0.55) * rodLen * (1 - bend * 0.16);
  const ctrlX = handX + Math.cos(rodAngle) * rodLen * 0.62;
  const ctrlY = handY + Math.sin(rodAngle) * rodLen * 0.62;
  // Arms to the grip.
  g.strokeStyle = ramp([[196, 110, 62], [178, 96, 66], [104, 64, 66]], d);
  g.lineWidth = 9.5;
  g.beginPath(); g.moveTo(shoulderX, shoulderY + 8); g.lineTo(handX, handY); g.stroke();
  g.beginPath(); g.moveTo(shoulderX - 2, shoulderY + 12); g.lineTo(handX - 9, handY + 9); g.stroke();
  g.fillStyle = '#e8b48c';
  g.beginPath(); g.arc(handX, handY, 5.6, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(handX - 9, handY + 9, 5.2, 0, Math.PI * 2); g.fill();
  // Rod blank with guide rings.
  const rodColors = ['#8a6a4a', '#5d7d8a', '#3e5a78'];
  g.strokeStyle = rodColors[s.gear.rod] || rodColors[0];
  g.lineWidth = 3.6;
  g.beginPath();
  g.moveTo(handX - Math.cos(rodAngle) * 26, handY - Math.sin(rodAngle) * 26);
  g.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
  g.stroke();
  g.strokeStyle = 'rgba(230,230,235,0.75)';
  g.lineWidth = 1.3;
  for (const t of [0.45, 0.68, 0.86, 1]) {
    const qx = (1 - t) * (1 - t) * handX + 2 * (1 - t) * t * ctrlX + t * t * tipX;
    const qy = (1 - t) * (1 - t) * handY + 2 * (1 - t) * t * ctrlY + t * t * tipY;
    g.beginPath(); g.arc(qx, qy + 3, 3.2 - t, 0, Math.PI * 2); g.stroke();
  }
  // Reel.
  g.fillStyle = '#c8ccd4';
  g.beginPath(); g.arc(handX - 4, handY + 11, 7, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#5a6068';
  g.beginPath(); g.arc(handX - 4, handY + 11, 3, 0, Math.PI * 2); g.fill();
  if (s.reeling) {
    const a = s.time * 22;
    g.strokeStyle = '#e8ecf2';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(handX - 4, handY + 11);
    g.lineTo(handX - 4 + Math.cos(a) * 9, handY + 11 + Math.sin(a) * 9);
    g.stroke();
  }
  return { tipX, tipY, handX, handY };
}

// Fishing line from rod tip to a point: sagging when slack, straight and
// humming when taut.
export function drawLine(g, tip, x, y, taut, time) {
  g.strokeStyle = taut > 0.5 ? 'rgba(255,246,225,0.92)' : 'rgba(255,246,225,0.55)';
  g.lineWidth = taut > 0.5 ? 1.7 : 1.2;
  const sag = (1 - taut) * Math.min(90, Math.hypot(x - tip.tipX, y - tip.tipY) * 0.22);
  const hum = taut > 0.5 ? Math.sin(time * 46) * 1.1 * taut : 0;
  g.beginPath();
  g.moveTo(tip.tipX, tip.tipY);
  g.quadraticCurveTo((tip.tipX + x) / 2, (tip.tipY + y) / 2 + sag + hum, x, y);
  g.stroke();
}

export function drawBobber(g, x, y, dip, time) {
  const yy = y + dip + Math.sin(time * 2.1 + x * 0.05) * 1.6;
  g.save();
  g.translate(x, yy);
  g.rotate(Math.sin(time * 1.7 + x) * 0.12 + dip * 0.02);
  g.fillStyle = '#f4f1e8';
  g.beginPath(); g.arc(0, 0, 7, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#d84a3a';
  g.beginPath(); g.arc(0, 0, 7, Math.PI, Math.PI * 2); g.fill();
  g.fillRect(-1.4, -17, 2.8, 11);
  g.fillStyle = '#ffd94e';
  g.beginPath(); g.arc(0, -18, 3.2, 0, Math.PI * 2); g.fill();
  g.restore();
  return yy;
}

// Expanding ripple rings where something touched the water.
export function drawRipples(g, ripples) {
  for (const r of ripples) {
    const t = r.age / r.life;
    g.strokeStyle = `rgba(235,248,255,${(0.55 * (1 - t)).toFixed(3)})`;
    g.lineWidth = 1.8;
    g.beginPath();
    g.ellipse(r.x, r.y, 6 + t * r.maxR, (6 + t * r.maxR) * 0.3, 0, 0, Math.PI * 2);
    g.stroke();
    if (t > 0.25) {
      g.globalAlpha = 0.6;
      g.beginPath();
      g.ellipse(r.x, r.y, 3 + (t - 0.25) * r.maxR, (3 + (t - 0.25) * r.maxR) * 0.3, 0, 0, Math.PI * 2);
      g.stroke();
      g.globalAlpha = 1;
    }
  }
}

// Splash droplets, sparkles and drifting motes.
export class Particles {
  constructor() { this.list = []; }
  splash(x, y, n = 16, power = 1) {
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.5;
      const v = (90 + Math.random() * 190) * power;
      this.list.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        g: 620, life: 0.55 + Math.random() * 0.4, age: 0,
        r: 1.4 + Math.random() * 2.6, color: 'rgba(225,244,255,', kind: 'drop' });
    }
  }
  sparkle(x, y, n = 14, color = 'rgba(255,216,120,') {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 24 + Math.random() * 90;
      this.list.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 34,
        g: -26, life: 0.7 + Math.random() * 0.7, age: 0,
        r: 1.6 + Math.random() * 2.4, color, kind: 'spark' });
    }
  }
  update(dt) {
    for (const p of this.list) {
      p.age += dt;
      p.vy += p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.list = this.list.filter(p => p.age < p.life);
  }
  draw(g) {
    for (const p of this.list) {
      const a = 1 - p.age / p.life;
      g.fillStyle = `${p.color}${(a * 0.9).toFixed(3)})`;
      if (p.kind === 'spark') {
        g.save();
        g.translate(p.x, p.y);
        g.rotate(p.age * 5);
        g.fillRect(-p.r, -p.r * 0.32, p.r * 2, p.r * 0.64);
        g.fillRect(-p.r * 0.32, -p.r, p.r * 0.64, p.r * 2);
        g.restore();
      } else {
        g.beginPath(); g.arc(p.x, p.y, p.r, 0, Math.PI * 2); g.fill();
      }
    }
  }
}
