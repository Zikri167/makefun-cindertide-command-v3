// Battle engine: initiative queue, terrain-cost movement, combat forecast,
// skills/status, banner aura, flanking, and the Cinder Court AI.
import { HEROES, FOES, TERRAIN, TRIANGLE } from "./data.js";
import { MAPS, W, H } from "./maps.js";
import { makeRng, clamp, dist, key } from "./rng.js";

let uid = 1;
export function newCampaign(seed = 20261214, difficulty = "normal", permadeath = false) {
  return { seed, difficulty, permadeath, mapIndex: 0, roster: HEROES.map(h => ({ id: h.id, level: 1, xp: 0, alive: true })),
    wins: 0, kills: 0, roundsTotal: 0, recruitsTaken: [] };
}

export function startBattle(campaign, mapIndex) {
  const map = MAPS[mapIndex];
  const rng = makeRng(campaign.seed + mapIndex * 7919);
  const diffMul = campaign.difficulty === "hard" ? 1.18 : campaign.difficulty === "easy" ? 0.85 : 1;
  const units = [];
  const living = campaign.roster.filter(r => r.alive);
  map.heroes.forEach((pos, i) => {
    const r = living[i % living.length]; if (!r) return;
    const base = HEROES.find(h => h.id === r.id);
    const lv = r.level;
    units.push(mkUnit(base, "hero", pos[0], pos[1], lv, {
      hp: base.hp + (lv - 1) * 4, atk: base.atk + (lv - 1), def: base.def + Math.floor((lv - 1) / 2),
    }));
  });
  map.foes.forEach(([kind, x, y]) => {
    const base = FOES[kind];
    units.push(mkUnit(base, "foe", x, y, mapIndex + 2, {
      hp: Math.round(base.hp * diffMul), atk: Math.round(base.atk * diffMul), def: base.def,
    }, kind));
  });
  const st = { campaign, map, mapIndex, units, rng, round: 1, queue: [], active: null,
    banner: null, log: [], floaters: [], over: null, reinforced: false, shake: 0, time: 0 };
  const captain = units.find(u => u.id === "maren") || units.find(u => u.side === "hero");
  if (captain) st.banner = { x: captain.x, y: captain.y, owner: captain.uid };
  buildQueue(st);
  log(st, `${map.name} — ${map.objective}.`);
  return st;
}

function mkUnit(base, side, x, y, level, over, kind) {
  return { uid: uid++, id: base.id || kind, kind: kind || base.id, name: base.name, cls: base.cls,
    glyph: base.glyph, color: base.color, trim: base.trim, shape: base.shape, side, x, y,
    level, maxHp: over.hp, hp: over.hp, atk: over.atk, def: over.def, spd: base.spd,
    move: base.move, range: base.range, crit: base.crit, weapon: base.weapon,
    skill: base.skill || null, healer: !!base.healer, boss: !!base.boss,
    cd: 0, potions: side === "hero" ? 3 : 0, status: {}, acted: false, moved: false,
    px: x, py: y, lunge: 0, flash: 0, phase: 1 };
}

export function buildQueue(st) {
  st.queue = st.units.filter(u => u.hp > 0)
    .sort((a, b) => (b.spd + (b.status.haste ? 4 : 0)) - (a.spd + (a.status.haste ? 4 : 0)) || a.uid - b.uid)
    .map(u => u.uid);
  st.units.forEach(u => { u.acted = false; u.moved = false; });
}
export const unitAt = (st, x, y) => st.units.find(u => u.hp > 0 && u.x === x && u.y === y);
export const tileAt = (st, x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? "~" : st.map.terrain[y][x];
export const elevAt = (st, x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? 0 : Number(st.map.elev[y][x]);
export function log(st, msg) { st.log.unshift(msg); st.log = st.log.slice(0, 7); }
export function floater(st, x, y, text, color, big) {
  st.floaters.push({ x, y, text, color, big: !!big, t: 0, life: big ? 2.6 : 1.9 });
}

export function inAura(st, u) {
  return st.banner && Math.abs(u.x - st.banner.x) + Math.abs(u.y - st.banner.y) <= 2;
}

// Dijkstra over terrain costs; occupied tiles block, allies can be passed.
export function reachable(st, u) {
  const budget = u.move + (u.status.haste ? 2 : 0);
  const cost = new Map([[key(u.x, u.y), 0]]), prev = new Map();
  const open = [[0, u.x, u.y]];
  while (open.length) {
    open.sort((a, b) => a[0] - b[0]);
    const [c, x, y] = open.shift();
    if (c > (cost.get(key(x, y)) ?? 1e9)) continue;
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const terr = TERRAIN[tileAt(st, nx, ny)];
      if (terr.cost >= 99) continue;
      if (Math.abs(elevAt(st, nx, ny) - elevAt(st, x, y)) > 1) continue;
      const occ = unitAt(st, nx, ny);
      if (occ && occ.side !== u.side) continue;
      const nc = c + terr.cost;
      if (nc <= budget && nc < (cost.get(key(nx, ny)) ?? 1e9)) {
        cost.set(key(nx, ny), nc); prev.set(key(nx, ny), key(x, y)); open.push([nc, nx, ny]);
      }
    }
  }
  const tiles = new Map();
  for (const [k, c] of cost) {
    const [x, y] = k.split(",").map(Number);
    if (unitAt(st, x, y) && !(x === u.x && y === u.y)) continue;
    tiles.set(k, { x, y, cost: c });
  }
  return { tiles, prev };
}
export function pathTo(reach, x, y) {
  const path = []; let k = key(x, y);
  while (k) { const [px, py] = k.split(",").map(Number); path.unshift({ x: px, y: py }); k = reach.prev.get(k); }
  return path;
}
export function attackTiles(st, u, fromX = u.x, fromY = u.y) {
  const out = [];
  for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) {
    const d = Math.abs(x - fromX) + Math.abs(y - fromY);
    if (d >= u.range[0] && d <= u.range[1] && tileAt(st, x, y) !== "~") out.push({ x, y });
  }
  return out;
}
export function targetsFrom(st, u, fromX = u.x, fromY = u.y) {
  return attackTiles(st, u, fromX, fromY)
    .map(t => unitAt(st, t.x, t.y)).filter(v => v && v.side !== u.side);
}

export function forecast(st, atk, def, fromX = atk.x, fromY = atk.y) {
  const terr = TERRAIN[tileAt(st, def.x, def.y)];
  let dmg = atk.atk - def.def - terr.def;
  const notes = [];
  if (TRIANGLE[atk.weapon] === def.weapon) { dmg += 3; notes.push("Weapon advantage +3"); }
  if (TRIANGLE[def.weapon] === atk.weapon) { dmg -= 3; notes.push("Weapon disadvantage −3"); }
  if (atk.side === "hero" && inAura(st, { x: fromX, y: fromY })) { dmg += 3; notes.push("Banner aura +3"); }
  if (def.side === "hero" && inAura(st, def)) { dmg -= 3; notes.push("Defender in banner aura +3 Def"); }
  const elevDiff = elevAt(st, fromX, fromY) - elevAt(st, def.x, def.y);
  if (elevDiff > 0) { dmg += 2 * elevDiff; notes.push("High ground +" + 2 * elevDiff); }
  if (def.status.mark) { dmg += 6; notes.push("Mark +6"); }
  const flankers = st.units.filter(v => v.hp > 0 && v.side === atk.side && v.uid !== atk.uid && dist(v, def) === 1).length;
  if (flankers) { dmg += 2 * flankers; notes.push("Flanking +" + 2 * flankers); }
  dmg = Math.max(1, dmg);
  let hit = 88 - terr.avoid + (atk.spd - def.spd);
  if (atk.side === "foe" && inAura(st, atk)) { hit -= 15; notes.push("Banner aura −15 aim"); }
  hit = clamp(hit, 35, 99);
  const d = Math.abs(def.x - fromX) + Math.abs(def.y - fromY);
  const canCounter = d >= def.range[0] && d <= def.range[1] && !def.status.root;
  let counter = null;
  if (canCounter) {
    let cd = Math.max(1, def.atk - atk.def - TERRAIN[tileAt(st, fromX, fromY)].def);
    counter = { dmg: cd, hit: clamp(85 - (def.spd - atk.spd) * -1, 35, 99) };
  }
  return { dmg, hit, crit: atk.crit + (flankers ? 8 : 0), counter, notes,
    lethal: dmg >= def.hp + (def.status.shield || 0) };
}

export function strike(st, atk, def, opts = {}) {
  const f = forecast(st, atk, def);
  atk.lunge = 1;
  if (st.rng() * 100 > f.hit && !opts.sure) {
    floater(st, def.x, def.y, "MISS", "#cfe8ff"); log(st, `${atk.name} misses ${def.name}.`);
    return { hit: false };
  }
  const crit = st.rng() * 100 < f.crit;
  let dmg = crit ? Math.round(f.dmg * 1.7) : f.dmg;
  dmg = applyDamage(st, def, dmg);
  def.flash = 1;
  floater(st, def.x, def.y, (crit ? "CRIT " : "") + "−" + dmg, crit ? "#ffd23f" : "#ff5a4a", crit);
  if (crit) st.shake = Math.max(st.shake, 7);
  log(st, `${atk.name} ${crit ? "crits" : "hits"} ${def.name} for ${dmg}.`);
  if (def.hp <= 0) killUnit(st, def, atk);
  else if (f.counter && !opts.noCounter) {
    const cf = forecast(st, def, atk);
    if (st.rng() * 100 <= cf.hit) {
      const cd = applyDamage(st, atk, cf.dmg);
      atk.flash = 1; floater(st, atk.x, atk.y, "−" + cd, "#ffb347");
      log(st, `${def.name} counters for ${cd}.`);
      if (atk.hp <= 0) killUnit(st, atk, def);
    } else floater(st, atk.x, atk.y, "MISS", "#cfe8ff");
  }
  checkEnd(st);
  return { hit: true, crit, dmg };
}
export function applyDamage(st, u, dmg) {
  if (u.status.shield) { const absorbed = Math.min(u.status.shield, dmg); u.status.shield -= absorbed; dmg -= absorbed;
    if (!u.status.shield) delete u.status.shield; }
  u.hp = Math.max(0, u.hp - dmg);
  if (u.boss) u.phase = u.hp > u.maxHp * 0.66 ? 1 : u.hp > u.maxHp * 0.33 ? 2 : 3;
  return dmg;
}
export function killUnit(st, u, by) {
  floater(st, u.x, u.y, "DOWN!", "#ffffff", true);
  log(st, `${u.name} is down${by ? " — felled by " + by.name : ""}.`);
  if (u.side === "foe" && by && by.side === "hero") { st.campaign.kills++; gainXp(st, by, u.boss ? 60 : 22); }
  if (u.side === "hero") {
    const r = st.campaign.roster.find(r => r.id === u.id);
    if (r && st.campaign.permadeath) r.alive = false;
  }
}
export function gainXp(st, u, amount) {
  const r = st.campaign.roster.find(r => r.id === u.id); if (!r) return;
  r.xp += amount;
  while (r.xp >= 100) { r.xp -= 100; r.level++; u.level = r.level;
    u.maxHp += 4; u.hp += 4; u.atk += 1; floater(st, u.x, u.y, "LEVEL UP!", "#7ef0d4", true);
    log(st, `${u.name} reaches level ${r.level}!`); }
}

export function skillTiles(st, u, cx, cy) {
  const kind = u.skill.kind, out = [];
  const add = (x, y) => { if (x >= 0 && y >= 0 && x < W && y < H && tileAt(st, x, y) !== "~") out.push({ x, y }); };
  if (kind === "volley" || kind === "heal") {
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++)
      if (Math.abs(dx) + Math.abs(dy) <= 1) add(cx + dx, cy + dy);
  } else if (kind === "nova") {
    add(cx, cy); add(cx + 1, cy); add(cx - 1, cy); add(cx, cy + 1); add(cx, cy - 1);
  } else if (kind === "charge") {
    const dx = Math.sign(cx - u.x), dy = Math.sign(cy - u.y);
    for (let i = 1; i <= 3; i++) add(u.x + dx * i, u.y + dy * i);
  } else add(cx, cy);
  return out;
}
export function skillRangeOk(u, x, y) {
  const d = Math.abs(x - u.x) + Math.abs(y - u.y);
  switch (u.skill.kind) {
    case "volley": return d >= 2 && d <= 4;
    case "nova": return d >= 1 && d <= 3;
    case "heal": return d <= 3;
    case "charge": return (x === u.x || y === u.y) && d >= 1 && d <= 3;
    case "mark": return d >= 1 && d <= 3;
    default: return d === 0;
  }
}
export function useSkill(st, u, cx, cy) {
  const kind = u.skill.kind;
  u.cd = u.skill.cd;
  if (kind === "banner") {
    st.banner = { x: u.x, y: u.y, owner: u.uid };
    floater(st, u.x, u.y, "BANNER PLANTED", "#ffd23f", true);
    log(st, `${u.name} plants the ember banner — aura +3 Atk/Def.`);
  } else if (kind === "shield") {
    for (const v of st.units.filter(v => v.hp > 0 && v.side === u.side && dist(v, u) <= 1)) {
      v.status.shield = (v.status.shield || 0) + 12;
      floater(st, v.x, v.y, "SHIELD 12", "#7ec8ff");
    }
    log(st, `${u.name} raises the reef bulwark.`);
  } else if (kind === "heal") {
    for (const t of skillTiles(st, u, cx, cy)) {
      const v = unitAt(st, t.x, t.y);
      if (v && v.side === u.side) {
        const healed = Math.min(16, v.maxHp - v.hp); v.hp += healed;
        delete v.status.burn; delete v.status.root;
        floater(st, v.x, v.y, "+" + healed + " HP", "#5fe08a", true);
      }
    }
    log(st, `${u.name}'s Dawn Bloom mends the line.`);
  } else if (kind === "mark") {
    const v = unitAt(st, cx, cy);
    if (v) { v.status.mark = 3; floater(st, v.x, v.y, "MARKED", "#ff8fb3", true);
      log(st, `${u.name} marks ${v.name} — +6 damage taken.`); }
  } else {
    const dmg = kind === "volley" ? 11 : kind === "nova" ? 13 : 14;
    for (const t of skillTiles(st, u, cx, cy)) {
      const v = unitAt(st, t.x, t.y);
      if (v && v.side !== u.side) {
        const dealt = applyDamage(st, v, Math.max(1, dmg - Math.floor(v.def / 2)));
        v.flash = 1;
        if (kind === "nova") v.status.burn = 2;
        if (kind === "charge") v.status.root = 1;
        floater(st, v.x, v.y, "−" + dealt, "#ff9a3d", true);
        if (v.hp <= 0) killUnit(st, v, u);
      }
    }
    log(st, `${u.name} unleashes ${u.skill.name}!`);
    st.shake = Math.max(st.shake, 5);
  }
  checkEnd(st);
}

export function endActivation(st, u) {
  u.acted = true;
  const terr = tileAt(st, u.x, u.y);
  if (terr === "l" && u.hp > 0) { applyDamage(st, u, 6); floater(st, u.x, u.y, "BURN −6", "#ff6b1a");
    if (u.hp <= 0) killUnit(st, u, null); }
  if (u.status.burn && u.hp > 0) { applyDamage(st, u, 5); floater(st, u.x, u.y, "BURN −5", "#ff6b1a");
    u.status.burn--; if (!u.status.burn) delete u.status.burn;
    if (u.hp <= 0) killUnit(st, u, null); }
  checkEnd(st);
  advance(st);
}
export function advance(st) {
  if (st.over) return;
  while (st.queue.length) {
    const uidNext = st.queue.shift();
    const u = st.units.find(v => v.uid === uidNext);
    if (u && u.hp > 0 && !u.acted) { st.active = u; return; }
  }
  // New round: shrine healing, cooldowns, reinforcements, survive check.
  st.round++; st.campaign.roundsTotal++;
  for (const u of st.units) {
    if (u.hp <= 0) continue;
    if (u.cd > 0) u.cd--;
    for (const s of ["root", "haste", "mark"]) if (u.status[s]) { u.status[s]--; if (!u.status[s]) delete u.status[s]; }
    if (tileAt(st, u.x, u.y) === "h") {
      const healed = Math.min(8, u.maxHp - u.hp);
      if (healed > 0) { u.hp += healed; floater(st, u.x, u.y, "+" + healed + " HP", "#5fe08a"); }
      if (u.cd > 0) u.cd--;
    }
  }
  const re = st.map.reinforce;
  if (re && !st.reinforced && st.round >= re.round) {
    st.reinforced = true;
    for (const [kind, x, y] of re.list) {
      if (!unitAt(st, x, y)) {
        const nu = mkUnit(FOES[kind], "foe", x, y, st.mapIndex + 2,
          { hp: FOES[kind].hp, atk: FOES[kind].atk, def: FOES[kind].def }, kind);
        st.units.push(nu); floater(st, x, y, "REINFORCEMENT!", "#ff8fb3", true);
      }
    }
    log(st, "Cinder Court reinforcements arrive!");
  }
  if (st.map.survive && st.round > st.map.survive) { st.over = "victory"; return; }
  buildQueue(st);
  log(st, `— Round ${st.round} —`);
  advance(st);
}
export function checkEnd(st) {
  if (st.over) return;
  const heroes = st.units.some(u => u.side === "hero" && u.hp > 0);
  const foes = st.units.some(u => u.side === "foe" && u.hp > 0);
  const boss = st.units.find(u => u.boss);
  if (!heroes) st.over = "defeat";
  else if (st.map.boss && boss && boss.hp <= 0) st.over = "victory";
  else if (!foes && !st.map.survive) st.over = "victory";
}

// --- Cinder Court AI: heal the wounded, hunt the weakest hero it can reach,
// prefer high ground and cover, avoid ending inside the banner aura. ---
export function aiPlan(st, u) {
  if (u.healer) {
    const hurt = st.units.filter(v => v.side === "foe" && v.hp > 0 && v.hp < v.maxHp * 0.6)
      .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    if (hurt && dist(u, hurt) <= u.move + 2) return { type: "heal", target: hurt };
  }
  const reach = reachable(st, u);
  let best = null;
  for (const t of reach.tiles.values()) {
    for (const target of targetsFrom(st, u, t.x, t.y)) {
      const f = forecast(st, u, target, t.x, t.y);
      let score = f.dmg * (f.hit / 100) + (f.lethal ? 60 : 0) + (target.maxHp - target.hp) * 0.35
        + elevAt(st, t.x, t.y) * 2 + TERRAIN[tileAt(st, t.x, t.y)].def * 1.5
        - (f.counter ? f.counter.dmg * 0.45 : 0) - (inAura(st, { x: t.x, y: t.y }) ? 7 : 0);
      if (st.banner && target.uid === st.banner.owner) score += 9; // hunt the banner
      if (!best || score > best.score) best = { type: "attack", moveTo: t, target, score };
    }
  }
  if (best) return best;
  // No attack in reach: advance toward the nearest hero.
  const heroes = st.units.filter(v => v.side === "hero" && v.hp > 0);
  let moveBest = null;
  for (const t of reach.tiles.values()) {
    const nearest = Math.min(...heroes.map(h => Math.abs(h.x - t.x) + Math.abs(h.y - t.y)));
    const score = -nearest * 3 + elevAt(st, t.x, t.y) * 2 - (inAura(st, t) ? 6 : 0);
    if (!moveBest || score > moveBest.score) moveBest = { type: "move", moveTo: t, score };
  }
  return moveBest || { type: "wait" };
}
export function threatTiles(st) {
  const set = new Set();
  for (const u of st.units.filter(v => v.side === "foe" && v.hp > 0)) {
    const reach = reachable(st, u);
    for (const t of reach.tiles.values())
      for (const a of attackTiles(st, u, t.x, t.y)) set.add(key(a.x, a.y));
  }
  return set;
}
