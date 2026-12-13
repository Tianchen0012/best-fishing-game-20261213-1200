// hud.js — everything the angler reads: the clock and coin purse up top,
// the catch log that keeps the day's worth in sight, cast and tension meters,
// the tackle shop, the catch card, and the title / day-end overlays.

import { W, H, drawFish } from './render.js';
import { RARITY, formatWeight } from './fish.js';

export const SHOP = [
  { id: 'rod1', kind: 'rod', tier: 1, name: 'Carbon Rod', price: 120,
    desc: 'Reels faster, holds more tension.' },
  { id: 'rod2', kind: 'rod', tier: 2, name: 'Moonwood Rod', price: 340,
    desc: 'A legend’s rod. Serious fish, serious control.' },
  { id: 'bait1', kind: 'bait', tier: 1, name: 'Glow Grubs', price: 80,
    desc: 'Bites come sooner; rarer fish take notice.' },
  { id: 'bait2', kind: 'bait', tier: 2, name: 'Moon Moths', price: 220,
    desc: 'The dusk shift’s favourite. Rarity loves these.' },
  { id: 'line', kind: 'line', name: 'Braided Line', price: 150,
    desc: 'Far harder to snap when a big one surges.' },
  { id: 'lantern', kind: 'lantern', name: 'Bright Lantern', price: 100,
    desc: 'Draws the night species in close.' },
  { id: 'coffee', kind: 'coffee', name: 'Thermos Coffee', price: 60,
    desc: 'Stay out 45 seconds longer. (max 3)' },
];

export function shopItemState(s, item) {
  if (item.kind === 'rod') {
    if (s.gear.rod >= item.tier) return 'owned';
    if (s.gear.rod < item.tier - 1) return 'locked';
  }
  if (item.kind === 'bait') {
    if (s.gear.bait >= item.tier) return 'owned';
    if (s.gear.bait < item.tier - 1) return 'locked';
  }
  if (item.kind === 'line' && s.gear.line) return 'owned';
  if (item.kind === 'lantern' && s.gear.lantern) return 'owned';
  if (item.kind === 'coffee' && s.coffees >= 3) return 'owned';
  return s.coins >= item.price ? 'buyable' : 'pricey';
}

function panel(g, x, y, w, h, alpha = 0.82) {
  g.fillStyle = `rgba(16,22,40,${alpha})`;
  g.strokeStyle = 'rgba(255,190,120,0.4)';
  g.lineWidth = 1.4;
  g.beginPath();
  g.roundRect(x, y, w, h, 12);
  g.fill(); g.stroke();
}

function coinIcon(g, x, y, r = 8) {
  g.fillStyle = '#ffc857';
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#c98f1e';
  g.lineWidth = 1.6;
  g.beginPath(); g.arc(x, y, r - 2.4, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#a8740f';
  g.font = `bold ${r + 2}px Georgia, serif`;
  g.textAlign = 'center';
  g.fillText('¢', x, y + r * 0.42);
  g.textAlign = 'left';
}

export function clockText(s) {
  const totalMin = 17 * 60 + s.dusk01 * 255; // 17:00 -> 21:15
  const hh = Math.floor(totalMin / 60);
  const mm = Math.floor(totalMin % 60);
  return `${hh}:${String(mm).padStart(2, '0')}`;
}

export function drawTopBar(g, s) {
  panel(g, 14, 12, 520, 46, 0.72);
  g.fillStyle = '#ffe9c4';
  g.font = 'bold 21px Georgia, serif';
  g.fillText('Duskwater', 30, 42);
  g.font = '15px Georgia, serif';
  g.fillStyle = '#cdd8ee';
  g.fillText(clockText(s), 168, 41);
  // Sun-progress arc: how much evening is left.
  const arcX = 252, arcY = 40;
  g.strokeStyle = 'rgba(255,220,170,0.35)';
  g.lineWidth = 2;
  g.beginPath(); g.arc(arcX, arcY, 17, Math.PI, Math.PI * 2); g.stroke();
  const sunA = Math.PI + s.dusk01 * Math.PI;
  g.fillStyle = s.dusk01 > 0.85 ? '#dfe8ff' : '#ffc857';
  g.beginPath();
  g.arc(arcX + Math.cos(sunA) * 17, arcY + Math.sin(sunA) * 17, 4.6, 0, Math.PI * 2);
  g.fill();
  coinIcon(g, 306, 35);
  g.fillStyle = '#ffe9c4';
  g.font = 'bold 19px Georgia, serif';
  g.fillText(String(s.coins), 322, 42);
  g.font = '15px Georgia, serif';
  g.fillStyle = '#cdd8ee';
  g.fillText(`${s.catches.length} caught`, 392, 41);
  if (s.frenzy > 0) {
    g.fillStyle = '#ffd94e';
    g.font = 'italic bold 15px Georgia, serif';
    g.fillText('✦ feeding frenzy!', 168, 76);
  }
  // Controls hint, top-left under the bar.
  g.font = '13px Georgia, serif';
  g.fillStyle = 'rgba(230,238,255,0.66)';
  g.fillText('SPACE / click: cast · hook · reel    B: shop    M: mute    P: pause', 18, 78);
}

// The catch log: last catches and what the day is worth, always in sight.
export function drawCatchLog(g, s) {
  const x = W - 292, y = 12, w = 278;
  const rows = Math.min(6, Math.max(3, s.catches.length));
  const h = 64 + rows * 27 + 40 + (s.best ? 22 : 0);
  panel(g, x, y, w, h, 0.78);
  g.fillStyle = '#ffe9c4';
  g.font = 'bold 17px Georgia, serif';
  g.fillText('Catch Log', x + 16, y + 28);
  g.font = 'italic 13px Georgia, serif';
  g.fillStyle = '#aebdd8';
  g.fillText('what the evening has paid', x + 128, y + 28);
  g.strokeStyle = 'rgba(255,190,120,0.3)';
  g.beginPath(); g.moveTo(x + 14, y + 40); g.lineTo(x + w - 14, y + 40); g.stroke();

  if (s.catches.length === 0) {
    g.font = 'italic 14.5px Georgia, serif';
    g.fillStyle = '#93a5c4';
    g.fillText('Nothing yet. The lake is', x + 16, y + 68);
    g.fillText('keeping its secrets… for now.', x + 16, y + 90);
  }
  const recent = s.catches.slice(-6).reverse();
  recent.forEach((c, i) => {
    const ry = y + 66 + i * 27;
    const rar = RARITY[c.species.rarity];
    g.fillStyle = rar.color;
    g.beginPath(); g.arc(x + 22, ry - 5, 4.4, 0, Math.PI * 2); g.fill();
    g.font = '15px Georgia, serif';
    g.fillStyle = '#eef2fb';
    g.fillText(c.species.name, x + 36, ry);
    g.font = '13.5px Georgia, serif';
    g.fillStyle = '#aebdd8';
    g.textAlign = 'right';
    g.fillText(formatWeight(c.weightKg), x + w - 74, ry);
    g.fillStyle = '#ffd97a';
    g.font = 'bold 14.5px Georgia, serif';
    g.fillText(`+${c.value}`, x + w - 16, ry);
    g.textAlign = 'left';
  });

  const totalY = y + h - 16 - (s.best ? 22 : 0);
  g.strokeStyle = 'rgba(255,190,120,0.3)';
  g.beginPath(); g.moveTo(x + 14, totalY - 24); g.lineTo(x + w - 14, totalY - 24); g.stroke();
  g.font = 'bold 16px Georgia, serif';
  g.fillStyle = '#ffe9c4';
  g.fillText('Day’s worth', x + 16, totalY);
  coinIcon(g, x + w - 96, totalY - 6, 8);
  g.fillStyle = '#ffd97a';
  g.font = 'bold 19px Georgia, serif';
  g.textAlign = 'right';
  g.fillText(String(s.dayTotal), x + w - 16, totalY);
  g.textAlign = 'left';
  if (s.best) {
    g.font = 'italic 12.5px Georgia, serif';
    g.fillStyle = '#93a5c4';
    g.fillText(`best of the evening: ${s.best.species.name} · ${formatWeight(s.best.weightKg)}`,
      x + 16, y + h - 8);
  }
}

// Bottom-centre context: what to do next, plus the active meter.
export function drawPromptAndMeters(g, s) {
  const cx = W / 2;
  if (s.prompt) {
    g.font = 'bold 21px Georgia, serif';
    const w = g.measureText(s.prompt).width + 44;
    panel(g, cx - w / 2, H - 58, w, 42, 0.78);
    g.fillStyle = '#ffe9c4';
    g.textAlign = 'center';
    g.fillText(s.prompt, cx, H - 30);
    g.textAlign = 'left';
  }
  if (s.phase === 'charging') {
    const w = 460, x = cx - w / 2, y = H - 112;
    panel(g, x - 14, y - 30, w + 28, 58, 0.8);
    g.font = 'bold 14px Georgia, serif';
    g.fillStyle = '#cdd8ee';
    g.fillText('CAST POWER', x, y - 10);
    g.textAlign = 'right';
    g.fillStyle = '#ffd97a';
    g.fillText(s.castZoneName || '', x + w, y - 10);
    g.textAlign = 'left';
    // Zone bands under the power bar.
    const bands = [[0, 0.34, '#5d8a5a', 'reeds'], [0.34, 0.72, '#4a7ba6', 'open'], [0.72, 1, '#3a4a8a', 'deep']];
    for (const [a, b, color] of bands) {
      g.fillStyle = color;
      g.globalAlpha = 0.55;
      g.fillRect(x + a * w, y, (b - a) * w, 16);
      g.globalAlpha = 1;
    }
    const grad = g.createLinearGradient(x, 0, x + w, 0);
    grad.addColorStop(0, '#ffe9a8');
    grad.addColorStop(0.7, '#ffb26b');
    grad.addColorStop(1, '#ff7e5f');
    g.fillStyle = grad;
    g.fillRect(x, y, w * s.power, 16);
    g.strokeStyle = 'rgba(255,240,220,0.7)';
    g.strokeRect(x + 0.5, y + 0.5, w - 1, 15);
    g.fillStyle = '#fff';
    g.fillRect(x + w * s.power - 2, y - 4, 4, 24);
  }
  if (s.phase === 'fighting' && s.hooked) {
    const w = 460, x = cx - w / 2, y = H - 112;
    panel(g, x - 14, y - 56, w + 28, 84, 0.82);
    const c = s.hooked.catch;
    g.font = 'bold 16px Georgia, serif';
    g.fillStyle = RARITY[c.species.rarity].color;
    g.fillText(`${c.species.name} · ${formatWeight(c.weightKg)}`, x, y - 34);
    g.textAlign = 'right';
    g.font = 'italic 14px Georgia, serif';
    g.fillStyle = s.hooked.surging ? '#ff9d7a' : '#aebdd8';
    g.fillText(s.hooked.surging ? 'it surges — ease off!' : 'hold to reel · release to rest', x + w, y - 34);
    g.textAlign = 'left';
    g.font = 'bold 13px Georgia, serif';
    g.fillStyle = '#cdd8ee';
    g.fillText('LINE TENSION', x, y - 12);
    // Tension bar with a danger zone at the right end.
    g.fillStyle = 'rgba(255,255,255,0.12)';
    g.fillRect(x, y - 6, w, 15);
    g.fillStyle = 'rgba(255,80,60,0.4)';
    g.fillRect(x + w * 0.8, y - 6, w * 0.2, 15);
    const t = Math.min(1, s.tension / s.tensionCap);
    const grad = g.createLinearGradient(x, 0, x + w, 0);
    grad.addColorStop(0, '#7fd08c');
    grad.addColorStop(0.62, '#ffd94e');
    grad.addColorStop(0.85, '#ff8a5c');
    grad.addColorStop(1, '#ff5040');
    g.fillStyle = grad;
    g.fillRect(x, y - 6, w * t, 15);
    if (t > 0.82) { // the line is about to go
      g.strokeStyle = `rgba(255,90,70,${0.5 + 0.5 * Math.sin(s.time * 18)})`;
      g.lineWidth = 2.4;
      g.strokeRect(x - 1, y - 7, w + 2, 17);
    }
    // Distance-to-dock bar.
    const distT = 1 - Math.min(1, Math.max(0, (s.hooked.dist - 60) / 760));
    g.font = 'bold 13px Georgia, serif';
    g.fillStyle = '#cdd8ee';
    g.fillText('TO THE DOCK', x, y + 24);
    g.fillStyle = 'rgba(255,255,255,0.12)';
    g.fillRect(x + 104, y + 13, w - 104, 10);
    g.fillStyle = '#5fb8e8';
    g.fillRect(x + 104, y + 13, (w - 104) * distT, 10);
  }
}

// The big "!" when a fish commits, and smaller tells for nibbles.
export function drawBiteTell(g, s) {
  if (!s.bobber) return;
  if (s.phase === 'bite') {
    const { x, y } = s.bobber;
    const pop = 1 + Math.sin(s.time * 26) * 0.12;
    g.save();
    g.translate(x, y - 58);
    g.scale(pop, pop);
    g.fillStyle = '#ff5040';
    g.beginPath(); g.arc(0, 0, 21, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#ffe9c4';
    g.lineWidth = 3;
    g.stroke();
    g.fillStyle = '#fff';
    g.font = 'bold 30px Georgia, serif';
    g.textAlign = 'center';
    g.fillText('!', 0, 11);
    g.restore();
    g.textAlign = 'left';
  } else if (s.phase === 'waiting' && s.nibbleFlash > 0) {
    const { x, y } = s.bobber;
    g.fillStyle = `rgba(255,233,196,${Math.min(1, s.nibbleFlash * 2)})`;
    g.font = 'italic bold 19px Georgia, serif';
    g.textAlign = 'center';
    g.fillText('…', x, y - 34);
    g.textAlign = 'left';
  }
}

export function drawFloaters(g, s) {
  for (const f of s.floaters) {
    const a = Math.max(0, 1 - f.age / f.life);
    g.globalAlpha = a;
    g.font = `bold ${f.size}px Georgia, serif`;
    g.textAlign = 'center';
    g.strokeStyle = 'rgba(10,16,32,0.75)';
    g.lineWidth = 4;
    g.strokeText(f.text, f.x, f.y);
    g.fillStyle = f.color;
    g.fillText(f.text, f.x, f.y);
    g.globalAlpha = 1;
  }
  g.textAlign = 'left';
}

export function drawMessage(g, s) {
  if (!s.message || s.messageAge > 3.4) return;
  const a = s.messageAge < 0.25 ? s.messageAge / 0.25
    : s.messageAge > 2.8 ? Math.max(0, (3.4 - s.messageAge) / 0.6) : 1;
  g.globalAlpha = a;
  g.font = 'italic bold 25px Georgia, serif';
  g.textAlign = 'center';
  g.strokeStyle = 'rgba(10,16,32,0.8)';
  g.lineWidth = 5;
  g.strokeText(s.message, W / 2, 128);
  g.fillStyle = '#ffe9c4';
  g.fillText(s.message, W / 2, 128);
  g.globalAlpha = 1;
  g.textAlign = 'left';
}

// Returns clickable button rects so main.js can route mouse clicks.
export function drawShop(g, s) {
  g.fillStyle = 'rgba(8,12,26,0.55)';
  g.fillRect(0, 0, W, H);
  const w = 640, h = 512, x = (W - w) / 2, y = (H - h) / 2 - 8;
  panel(g, x, y, w, h, 0.94);
  g.fillStyle = '#ffe9c4';
  g.font = 'bold 27px Georgia, serif';
  g.fillText('Tackle Shop', x + 28, y + 44);
  coinIcon(g, x + w - 128, y + 36, 10);
  g.fillStyle = '#ffd97a';
  g.font = 'bold 22px Georgia, serif';
  g.textAlign = 'right';
  g.fillText(String(s.coins), x + w - 28, y + 44);
  g.textAlign = 'left';
  g.font = 'italic 14.5px Georgia, serif';
  g.fillStyle = '#aebdd8';
  g.fillText('Gear changes the cast, the bite, and the fight. Keys 1–7 or click.', x + 28, y + 70);

  const buttons = [];
  SHOP.forEach((item, i) => {
    const ry = y + 88 + i * 56;
    const state = shopItemState(s, item);
    const hover = s.mouse && s.mouse.x > x + 20 && s.mouse.x < x + w - 20
      && s.mouse.y > ry && s.mouse.y < ry + 48;
    g.fillStyle = state === 'owned' ? 'rgba(90,140,100,0.16)'
      : hover && state === 'buyable' ? 'rgba(255,190,110,0.2)' : 'rgba(255,255,255,0.05)';
    g.beginPath(); g.roundRect(x + 20, ry, w - 40, 48, 9); g.fill();
    g.strokeStyle = hover && state === 'buyable' ? 'rgba(255,200,120,0.8)' : 'rgba(255,255,255,0.1)';
    g.lineWidth = 1.2;
    g.stroke();
    g.font = 'bold 15px Georgia, serif';
    g.fillStyle = '#8fa3c4';
    g.fillText(String(i + 1), x + 36, ry + 30);
    g.font = 'bold 18px Georgia, serif';
    g.fillStyle = state === 'owned' ? '#9fd0a8' : '#eef2fb';
    g.fillText(item.name, x + 62, ry + 22);
    g.font = '13.5px Georgia, serif';
    g.fillStyle = '#aebdd8';
    g.fillText(item.desc, x + 62, ry + 40);
    g.textAlign = 'right';
    if (state === 'owned') {
      g.fillStyle = '#9fd0a8';
      g.font = 'bold 16px Georgia, serif';
      g.fillText(item.kind === 'coffee' && s.coffees > 0 ? `drunk ×${s.coffees}` : '✓ owned', x + w - 40, ry + 30);
    } else if (state === 'locked') {
      g.fillStyle = '#7286a8';
      g.font = 'italic 14.5px Georgia, serif';
      g.fillText('buy the earlier tier first', x + w - 40, ry + 30);
    } else {
      coinIcon(g, x + w - 108, ry + 24, 8);
      g.fillStyle = state === 'buyable' ? '#ffd97a' : '#8a7a5c';
      g.font = 'bold 18px Georgia, serif';
      g.fillText(String(item.price), x + w - 40, ry + 30);
    }
    g.textAlign = 'left';
    buttons.push({ item, x: x + 20, y: ry, w: w - 40, h: 48 });
  });

  g.font = '14px Georgia, serif';
  g.fillStyle = '#93a5c4';
  g.textAlign = 'center';
  g.fillText('B or Esc to close — the evening is ticking', W / 2, y + h - 16);
  g.textAlign = 'left';
  return buttons;
}

// The card that lands with every catch: species, weight, worth, and a line of lore.
export function drawCatchCard(g, s) {
  const c = s.lastCatch;
  if (!c) return;
  const t = Math.min(1, s.catchCardAge / 0.32);
  const ease = 1 - Math.pow(1 - t, 3);
  const w = 520, h = 196;
  const x = W / 2 - w / 2, y = 150 - (1 - ease) * 26;
  g.save();
  g.globalAlpha = ease;
  panel(g, x, y, w, h, 0.93);
  const rar = RARITY[c.species.rarity];
  g.strokeStyle = rar.color;
  g.lineWidth = 2.4;
  g.beginPath(); g.roundRect(x, y, w, h, 12); g.stroke();
  drawFish(g, c.species, x + 132, y + 92, 164, -0.06, s.time, 0.55);
  g.font = 'bold 13px Georgia, serif';
  g.fillStyle = rar.color;
  g.fillText(`${'★'.repeat(rar.stars)} ${rar.label.toUpperCase()}${c.isBest ? '  ·  NEW BEST!' : ''}`, x + 248, y + 40);
  g.font = 'bold 27px Georgia, serif';
  g.fillStyle = '#ffe9c4';
  g.fillText(c.species.name, x + 248, y + 72);
  g.font = '17px Georgia, serif';
  g.fillStyle = '#cdd8ee';
  g.fillText(`${formatWeight(c.weightKg)}  ·  catch #${s.catches.length}`, x + 248, y + 100);
  coinIcon(g, x + 260, y + 128, 10);
  g.font = 'bold 25px Georgia, serif';
  g.fillStyle = '#ffd97a';
  g.fillText(`+${c.value}`, x + 280, y + 137);
  g.font = 'italic 13.5px Georgia, serif';
  g.fillStyle = '#aebdd8';
  wrapText(g, c.species.blurb, x + 248, y + 162, w - 272, 17);
  g.restore();
}

function wrapText(g, text, x, y, maxW, lineH) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (g.measureText(test).width > maxW && line) {
      g.fillText(line, x, yy);
      line = word;
      yy += lineH;
    } else line = test;
  }
  if (line) g.fillText(line, x, yy);
}

export function drawTitle(g, s) {
  g.fillStyle = 'rgba(8,12,26,0.42)';
  g.fillRect(0, 0, W, H);
  const w = 660, h = 452, x = (W - w) / 2, y = 104;
  panel(g, x, y, w, h, 0.9);
  g.textAlign = 'center';
  g.font = 'bold 58px Georgia, serif';
  g.fillStyle = '#ffe9c4';
  g.fillText('Duskwater', W / 2, y + 78);
  g.font = 'italic 18px Georgia, serif';
  g.fillStyle = '#ffb98a';
  g.fillText('one evening on the lake — 17:00 until dark', W / 2, y + 110);
  g.font = '16.5px Georgia, serif';
  g.fillStyle = '#dbe4f4';
  const lines = [
    'Hold SPACE (or mouse) to charge your cast, release to throw.',
    'Where the bobber lands matters: reeds, open water, or the deep hole.',
    'Watch the bobber. Nibbles are gossip — the plunge is the bite.',
    'Strike fast, then work the fish: hold to reel, ease off when it surges,',
    'or the line will snap and the lake keeps its fish.',
    'Sell every catch on the spot, buy better gear, and mind the clock:',
    'the rarest fish only wake as the light dies.',
  ];
  lines.forEach((line, i) => g.fillText(line, W / 2, y + 152 + i * 27));
  const pulse = 0.72 + 0.28 * Math.sin(s.time * 3.4);
  g.globalAlpha = pulse;
  g.font = 'bold 23px Georgia, serif';
  g.fillStyle = '#ffd97a';
  g.fillText('— press SPACE or click to cast off —', W / 2, y + h - 34);
  g.globalAlpha = 1;
  g.textAlign = 'left';
}

export function drawDayEnd(g, s) {
  g.fillStyle = 'rgba(6,9,22,0.6)';
  g.fillRect(0, 0, W, H);
  const w = 620, h = 500, x = (W - w) / 2, y = (H - h) / 2;
  panel(g, x, y, w, h, 0.95);
  g.textAlign = 'center';
  g.font = 'bold 36px Georgia, serif';
  g.fillStyle = '#ffe9c4';
  g.fillText('Night falls on Duskwater', W / 2, y + 56);
  const speciesCount = new Set(s.catches.map(c => c.species.id)).size;
  const grade = s.dayTotal >= 1400 ? 'S — a legend of the dock'
    : s.dayTotal >= 900 ? 'A — the lake respects you'
    : s.dayTotal >= 550 ? 'B — a fine evening'
    : s.dayTotal >= 280 ? 'C — supper, at least'
    : 'D — the fish send their regards';
  g.font = 'italic bold 21px Georgia, serif';
  g.fillStyle = '#ffd97a';
  g.fillText(grade, W / 2, y + 94);

  const rows = [
    ['Fish caught', String(s.catches.length)],
    ['Species found', `${speciesCount} of 9`],
    ['Best fish', s.best ? `${s.best.species.name} · ${formatWeight(s.best.weightKg)}` : '—'],
    ['Escaped / snapped', `${s.escaped} / ${s.snapped}`],
    ['Coins in pocket', String(s.coins)],
  ];
  g.font = '18px Georgia, serif';
  rows.forEach(([label, value], i) => {
    const ry = y + 142 + i * 36;
    g.textAlign = 'left';
    g.fillStyle = '#aebdd8';
    g.fillText(label, x + 90, ry);
    g.textAlign = 'right';
    g.fillStyle = '#eef2fb';
    g.fillText(value, x + w - 90, ry);
  });
  g.strokeStyle = 'rgba(255,190,120,0.35)';
  g.beginPath(); g.moveTo(x + 80, y + 142 + 5 * 36 - 22); g.lineTo(x + w - 80, y + 142 + 5 * 36 - 22); g.stroke();
  g.textAlign = 'left';
  g.font = 'bold 21px Georgia, serif';
  g.fillStyle = '#ffe9c4';
  g.fillText('What the day was worth', x + 90, y + 142 + 5 * 36 + 14);
  coinIcon(g, x + w - 196, y + 142 + 5 * 36 + 7, 11);
  g.textAlign = 'right';
  g.font = 'bold 30px Georgia, serif';
  g.fillStyle = '#ffd97a';
  g.fillText(String(s.dayTotal), x + w - 90, y + 142 + 5 * 36 + 16);
  g.textAlign = 'center';
  if (s.best) drawFish(g, s.best.species, W / 2, y + h - 86, 170, -0.05, s.time, 0.3);
  const pulse = 0.72 + 0.28 * Math.sin(s.time * 3.4);
  g.globalAlpha = pulse;
  g.font = 'bold 20px Georgia, serif';
  g.fillStyle = '#ffd97a';
  g.fillText('press R or click for another evening', W / 2, y + h - 24);
  g.globalAlpha = 1;
  g.textAlign = 'left';
}

export function drawPaused(g) {
  g.fillStyle = 'rgba(8,12,26,0.5)';
  g.fillRect(0, 0, W, H);
  g.font = 'bold 34px Georgia, serif';
  g.fillStyle = '#ffe9c4';
  g.textAlign = 'center';
  g.fillText('Paused — the lake waits', W / 2, H / 2);
  g.font = '16px Georgia, serif';
  g.fillStyle = '#cdd8ee';
  g.fillText('P to resume', W / 2, H / 2 + 34);
  g.textAlign = 'left';
}
