// fish.js — the lake's species, casting zones, and what a catch is worth.
// Every name here is invented for Duskwater; rarity drives colour, value and fight.

export const RARITY = {
  common:    { label: 'Common',    color: '#b8c7d9', stars: 1 },
  uncommon:  { label: 'Uncommon',  color: '#7fd08c', stars: 2 },
  rare:      { label: 'Rare',      color: '#5fb8e8', stars: 3 },
  epic:      { label: 'Epic',      color: '#c792ea', stars: 4 },
  legendary: { label: 'Legendary', color: '#ffc857', stars: 5 },
};

// body: how render.js draws it. weightKg: [min, max]. base: coins at 1 kg.
// strength: how hard it pulls in the fight (0..1). biteWindow: seconds to hook it.
// zones: where it lives. dusk: extra weight as evening falls (0 = all day, 1 = only late).
export const SPECIES = [
  { id: 'minnow',  name: 'Sunstripe Minnow', rarity: 'common',    body: 'minnow',  weightKg: [0.05, 0.3],  base: 26,  strength: 0.12, biteWindow: 0.95, zones: ['reeds', 'open'],          dusk: 0.0,
    blurb: 'A thumb-sized flash of sunset. The lake pays you in pocket change.' },
  { id: 'perch',   name: 'Pebble Perch',     rarity: 'common',    body: 'perch',   weightKg: [0.2, 0.9],   base: 30,  strength: 0.22, biteWindow: 0.9,  zones: ['reeds', 'open', 'deep'],  dusk: 0.0,
    blurb: 'Striped like a river stone and twice as stubborn.' },
  { id: 'dace',    name: 'Copper Dace',      rarity: 'common',    body: 'dace',    weightKg: [0.15, 0.6],  base: 34,  strength: 0.2,  biteWindow: 0.85, zones: ['open'],                   dusk: 0.2,
    blurb: 'Scales the colour of a penny left in the sun.' },
  { id: 'pike',    name: 'Reed Pike',        rarity: 'uncommon',  body: 'pike',    weightKg: [0.8, 3.2],   base: 42,  strength: 0.45, biteWindow: 0.75, zones: ['reeds'],                  dusk: 0.1,
    blurb: 'An ambush with teeth, hiding in the shallows.' },
  { id: 'trout',   name: 'Moonfin Trout',    rarity: 'uncommon',  body: 'trout',   weightKg: [0.5, 2.4],   base: 55,  strength: 0.42, biteWindow: 0.8,  zones: ['open', 'deep'],           dusk: 0.5,
    blurb: 'Silver-blue, speckled like the first stars. Wakes as light fails.' },
  { id: 'catfish', name: 'Copper Catfish',   rarity: 'rare',      body: 'catfish', weightKg: [1.5, 6.0],   base: 48,  strength: 0.62, biteWindow: 0.85, zones: ['deep'],                   dusk: 0.4,
    blurb: 'Whiskers first, opinions later. Sits on the bottom like a dropped anchor.' },
  { id: 'eel',     name: 'Glass Eel',        rarity: 'rare',      body: 'eel',     weightKg: [0.4, 1.6],   base: 95,  strength: 0.5,  biteWindow: 0.65, zones: ['deep', 'reeds'],          dusk: 0.8,
    blurb: 'You can see the lake through it. It can see your bait just fine.' },
  { id: 'koi',     name: 'Ember Koi',        rarity: 'epic',      body: 'koi',     weightKg: [1.0, 4.5],   base: 110, strength: 0.58, biteWindow: 0.7,  zones: ['open'],                   dusk: 0.6,
    blurb: 'Orange as a coal that refused to go out. Nobody stocked it. It simply arrived.' },
  { id: 'lantern', name: 'Old Lantern',      rarity: 'legendary', body: 'lantern', weightKg: [4.0, 11.0],  base: 130, strength: 0.85, biteWindow: 0.6,  zones: ['deep'],                   dusk: 1.0,
    blurb: 'The lake’s oldest resident, lit from inside. Anglers swear it watches back.' },
];

export const ZONES = [
  { id: 'reeds', name: 'The Reeds',  x0: 430, x1: 640,  note: 'pike country' },
  { id: 'open',  name: 'Open Water', x0: 640, x1: 920,  note: 'trout & koi' },
  { id: 'deep',  name: 'Deep Hole',  x0: 920, x1: 1180, note: 'catfish, eels, Old Lantern' },
];

export function zoneAt(x) {
  for (const z of ZONES) if (x >= z.x0 && x < z.x1) return z;
  return x < ZONES[0].x0 ? ZONES[0] : ZONES[ZONES.length - 1];
}

const RARITY_WEIGHT = { common: 100, uncommon: 46, rare: 18, epic: 6, legendary: 1.6 };

// Pick the fish that will bite in this zone. `dusk01` is 0 at 17:00, 1 at nightfall;
// `baitTier` 0..2 shifts the table toward rarer fish; `lantern` boosts dusk species.
export function pickSpecies(rng, zoneId, dusk01, baitTier, lantern) {
  let total = 0;
  const weighted = [];
  for (const sp of SPECIES) {
    if (!sp.zones.includes(zoneId)) continue;
    let w = RARITY_WEIGHT[sp.rarity];
    // Dusk species are scarce early and common late; day fish fade a little.
    w *= 0.25 + 1.5 * (sp.dusk * dusk01 + (1 - sp.dusk) * (1 - 0.45 * dusk01));
    // Better bait mostly helps the fish you actually want.
    const rarityRank = RARITY[sp.rarity].stars;
    w *= 1 + baitTier * 0.55 * (rarityRank - 1);
    if (lantern && sp.dusk > 0.4) w *= 1.8;
    weighted.push([sp, w]);
    total += w;
  }
  let roll = rng() * total;
  for (const [sp, w] of weighted) {
    roll -= w;
    if (roll <= 0) return sp;
  }
  return weighted[weighted.length - 1][0];
}

// A caught fish: species, a weight skewed toward small, and its coin value.
export function rollCatch(rng, species) {
  const [lo, hi] = species.weightKg;
  const t = Math.pow(rng(), 1.6); // big ones are rare even within a species
  const weightKg = lo + (hi - lo) * t;
  const sizeBonus = 0.6 + 1.5 * t; // a specimen is worth more per kilo
  const value = Math.max(2, Math.round(species.base * weightKg * sizeBonus));
  return { species, weightKg, value, sizeT: t };
}

export function formatWeight(kg) {
  return kg < 1 ? `${Math.round(kg * 1000)} g` : `${kg.toFixed(2)} kg`;
}
