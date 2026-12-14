// Unit catalogue: seven Tidewarden heroes, nine Cinder Court troop types,
// and the Ember Tyrant boss. Every figure is drawn from these silhouettes.
export const HEROES = [
  { id: "maren", name: "Maren", cls: "Tide Captain", glyph: "M", color: "#0e7c86", trim: "#ffd23f", shape: "captain",
    hp: 46, atk: 18, def: 9, spd: 14, move: 5, range: [1, 1], crit: 10, weapon: "sword",
    skill: { name: "Ember Banner", desc: "Plant banner: aura +3 Atk/Def, foes −15 aim", cd: 3, kind: "banner" } },
  { id: "joss", name: "Joss", cls: "Gale Archer", glyph: "J", color: "#2e9e4f", trim: "#ffe9c4", shape: "archer",
    hp: 34, atk: 17, def: 6, spd: 17, move: 5, range: [2, 3], crit: 18, weapon: "bow",
    skill: { name: "Spark Volley", desc: "Diamond volley at range 2–4: 11 dmg", cd: 3, kind: "volley" } },
  { id: "pyra", name: "Pyra", cls: "Storm Mage", glyph: "P", color: "#7a3fd1", trim: "#ffb347", shape: "mage",
    hp: 30, atk: 20, def: 5, spd: 12, move: 4, range: [1, 2], crit: 12, weapon: "tome",
    skill: { name: "Cinder Nova", desc: "Cross blast at range 1–3: 13 dmg + burn", cd: 4, kind: "nova" } },
  { id: "sella", name: "Sella", cls: "Dawn Cleric", glyph: "S", color: "#e8a13a", trim: "#fff3dd", shape: "cleric",
    hp: 36, atk: 13, def: 7, spd: 13, move: 4, range: [1, 2], crit: 5, weapon: "tome",
    skill: { name: "Dawn Bloom", desc: "Heal diamond +16 HP, cleanse status", cd: 3, kind: "heal" } },
  { id: "brann", name: "Brann", cls: "Pike Lancer", glyph: "B", color: "#2456c8", trim: "#ffd23f", shape: "lancer",
    hp: 44, atk: 19, def: 8, spd: 15, move: 6, range: [1, 1], crit: 12, weapon: "lance",
    skill: { name: "Tide Charge", desc: "Line charge: 14 dmg + root", cd: 3, kind: "charge" } },
  { id: "nyx", name: "Nyx", cls: "Mist Rogue", glyph: "N", color: "#3a3f6e", trim: "#7ef0d4", shape: "rogue",
    hp: 33, atk: 18, def: 6, spd: 19, move: 6, range: [1, 1], crit: 25, weapon: "dagger",
    skill: { name: "Umbral Mark", desc: "Mark a foe: +6 dmg taken, 3 turns", cd: 2, kind: "mark" } },
  { id: "orla", name: "Orla", cls: "Reef Warden", glyph: "O", color: "#0f9b8e", trim: "#ffb3d9", shape: "warden",
    hp: 48, atk: 16, def: 11, spd: 11, move: 4, range: [1, 1], crit: 8, weapon: "axe",
    skill: { name: "Reef Bulwark", desc: "Shield self + adjacent allies 12", cd: 4, kind: "shield" } },
];

export const FOES = {
  ashblade: { name: "Ashblade", cls: "Cinder Duelist", glyph: "A", color: "#8e2434", trim: "#ffb347", shape: "duelist",
    hp: 36, atk: 17, def: 7, spd: 15, move: 5, range: [1, 1], crit: 14, weapon: "sword" },
  hexbow: { name: "Hexbow", cls: "Cinder Archer", glyph: "H", color: "#6e2a5e", trim: "#ff8fb3", shape: "archer",
    hp: 29, atk: 16, def: 5, spd: 14, move: 4, range: [2, 3], crit: 12, weapon: "bow" },
  cultist: { name: "Cultist", cls: "Ember Cultist", glyph: "C", color: "#5e1a6e", trim: "#ff6b1a", shape: "mage",
    hp: 28, atk: 18, def: 4, spd: 12, move: 4, range: [1, 2], crit: 10, weapon: "tome" },
  brute: { name: "Horn Brute", cls: "Basalt Brute", glyph: "H", color: "#7a3a1a", trim: "#ffd23f", shape: "brute",
    hp: 52, atk: 20, def: 8, spd: 9, move: 4, range: [1, 1], crit: 8, weapon: "axe" },
  imp: { name: "Cinder Imp", cls: "Spark Imp", glyph: "I", color: "#d94f1e", trim: "#ffe9c4", shape: "imp",
    hp: 24, atk: 15, def: 3, spd: 18, move: 6, range: [1, 1], crit: 16, weapon: "dagger" },
  lancer: { name: "Ash Lancer", cls: "Cinder Lancer", glyph: "L", color: "#4a2a7a", trim: "#c9a8e0", shape: "lancer",
    hp: 38, atk: 18, def: 7, spd: 14, move: 6, range: [1, 1], crit: 10, weapon: "lance" },
  acolyte: { name: "Acolyte", cls: "Ash Acolyte", glyph: "A", color: "#8e5a2a", trim: "#fff3dd", shape: "cleric",
    hp: 30, atk: 12, def: 5, spd: 13, move: 4, range: [1, 2], crit: 5, weapon: "tome", healer: true },
  golem: { name: "Basalt Golem", cls: "Living Basalt", glyph: "G", color: "#4a4a58", trim: "#ff8c42", shape: "golem",
    hp: 64, atk: 21, def: 12, spd: 7, move: 3, range: [1, 1], crit: 5, weapon: "axe" },
  stalker: { name: "Mist Stalker", cls: "Dusk Stalker", glyph: "S", color: "#2a2a3e", trim: "#ff4a6e", shape: "rogue",
    hp: 31, atk: 18, def: 5, spd: 18, move: 6, range: [1, 1], crit: 22, weapon: "dagger" },
  tyrant: { name: "Ember Tyrant", cls: "Lord of the Cinder Court", glyph: "♛", color: "#6e0f1e", trim: "#ffd23f", shape: "tyrant",
    hp: 118, atk: 24, def: 11, spd: 13, move: 4, range: [1, 2], crit: 15, weapon: "tome", boss: true },
};

// Weapon triangle: sword > axe > lance > sword; bow/tome/dagger neutral.
export const TRIANGLE = { sword: "axe", axe: "lance", lance: "sword" };

export const TERRAIN = {
  ".": { name: "Ember Grass", cost: 1, def: 0, avoid: 0, desc: "Open dusk grass." },
  "g": { name: "Teal Meadow", cost: 1, def: 0, avoid: 5, desc: "Soft meadow, slight cover." },
  "f": { name: "Pine Stand", cost: 2, def: 2, avoid: 20, desc: "Pines: +2 Def, +20 avoid." },
  "s": { name: "Warm Sand", cost: 1, def: 0, avoid: 0, desc: "Shore sand." },
  "r": { name: "Basalt Rock", cost: 2, def: 3, avoid: 10, desc: "High rock: +3 Def." },
  "u": { name: "Old Ruin", cost: 1, def: 2, avoid: 15, desc: "Broken walls: +2 Def." },
  "h": { name: "Tide Shrine", cost: 1, def: 1, avoid: 10, desc: "Heals 8 HP each round, charges skills." },
  "l": { name: "Lava Crack", cost: 3, def: 0, avoid: 0, desc: "Burns for 6 HP if you end here." },
  "b": { name: "Plank Bridge", cost: 1, def: 0, avoid: 0, desc: "Narrow bridge over the tide." },
  "~": { name: "Ember Tide", cost: 99, def: 0, avoid: 0, desc: "Open water — impassable." },
};
