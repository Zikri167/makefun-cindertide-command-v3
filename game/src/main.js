// Cindertide Command — app shell: screens, input, HUD, AI driver, staging.
import { HEROES, TERRAIN } from "./data.js";
import { MAPS } from "./maps.js";
import * as E from "./engine.js";
import { drawBoard, pickTile } from "./render.js";
import { sfx, toggleMute } from "./audio.js";
import { key, dist } from "./rng.js";

const $ = id => document.getElementById(id);
const canvas = $("board"), ctx = canvas.getContext("2d");
const params = new URLSearchParams(location.search);
const shot = params.get("shot");

let campaign = null, st = null;
let view = { time: 0, shot: !!shot, selected: null, reach: null, attackSet: null,
  skillSet: null, skillKind: null, path: null, hover: null, cursor: null, threat: null };
let mode = "title"; // title | battle | campaign | intermission | victory | defeat
let armedSkill = false, forecastTarget = null, undoState = null, aiBusy = false;
let difficulty = "normal", permadeath = false, seed = 20261214;

function saveGame() {
  try { localStorage.setItem("cindertide-save", JSON.stringify(campaign)); } catch {}
}
function loadGame() {
  try { return JSON.parse(localStorage.getItem("cindertide-save")); } catch { return null; }
}

function beginCampaign(fresh) {
  campaign = fresh ? E.newCampaign(seed, difficulty, permadeath) : (loadGame() || E.newCampaign(seed, difficulty, permadeath));
  showCampaign();
}
function showCampaign() {
  mode = "campaign";
  const idx = campaign.mapIndex;
  const isles = MAPS.map((m, i) => `
    <div class="isle ${i < idx ? "done" : i === idx ? "now" : "lock"}">
      <div class="glyph">${m.glyph}</div><b>${m.name}</b>
      <span>${i < idx ? "✓ cleared" : i === idx ? m.objective : "locked"}</span></div>`).join("");
  const roster = campaign.roster.map(r => {
    const h = HEROES.find(v => v.id === r.id);
    return `<div class="rcard" style="${r.alive ? "" : "opacity:.4"}">
      <div class="face" style="background:${h.color}">${h.glyph}</div>
      <b>${h.name} · Lv ${r.level}</b><span>${h.cls}<br>${h.skill.name}<br>${r.alive ? "XP " + r.xp + "/100" : "fallen"}</span></div>`;
  }).join("");
  showOverlay(`<h2>⚑ The Cindertide Campaign</h2>
    <p>Five dusk isles. Seven Tidewardens. One ember banner — allies inside its aura hit and guard
    harder, Cinder Court foes inside it lose their aim. Clear every isle and fell the Ember Tyrant.</p>
    <div class="isles">${isles}</div><div class="roster">${roster}</div>
    <div class="row">
      <button class="primary" id="ov-start" style="font-size:19px;padding:13px 30px">▶ Sail to ${MAPS[idx].name}</button>
      <button id="ov-diff">Difficulty: ${campaign.difficulty}</button>
      <button id="ov-perma">Permadeath: ${campaign.permadeath ? "ON" : "OFF"}</button>
      <button id="ov-seed">Seed: ${campaign.seed}</button>
    </div>`);
  $("ov-start").onclick = () => { hideOverlay(); startMap(idx); };
  $("ov-diff").onclick = () => {
    campaign.difficulty = campaign.difficulty === "normal" ? "hard" : campaign.difficulty === "hard" ? "easy" : "normal";
    saveGame(); showCampaign();
  };
  $("ov-perma").onclick = () => { campaign.permadeath = !campaign.permadeath; saveGame(); showCampaign(); };
  $("ov-seed").onclick = () => { campaign.seed = (campaign.seed * 1103515245 + 12345) % 100000000; saveGame(); showCampaign(); };
}

function startMap(idx) {
  mode = "battle";
  st = E.startBattle(campaign, idx);
  armedSkill = false; forecastTarget = null; undoState = null; aiBusy = false;
  banner(st.map.name, 1500);
  E.advance(st);
  refreshSelection();
  updateHud();
  maybeAi();
}
function banner(text, ms) {
  const b = $("board-banner"); b.textContent = text; b.hidden = false;
  setTimeout(() => { b.hidden = true; }, ms);
}
function showOverlay(html) {
  const o = $("overlay"); o.innerHTML = `<div class="sheet">${html}</div>`; o.hidden = false;
}
function hideOverlay() { $("overlay").hidden = true; }

function activeHero() {
  return st && st.active && st.active.side === "hero" && !st.over ? st.active : null;
}
function refreshSelection() {
  const u = activeHero();
  view.selected = u;
  view.skillSet = null; view.path = null;
  if (u && !u.moved && !armedSkill) {
    const reach = E.reachable(st, u);
    view.reach = new Set(reach.tiles.keys());
    view.reachObj = reach;
  } else { view.reach = null; view.reachObj = null; }
  if (u && !armedSkill) {
    view.attackSet = new Set(E.attackTiles(st, u).map(t => key(t.x, t.y)));
  } else view.attackSet = null;
  if (u && armedSkill) {
    view.skillKind = u.skill.kind;
    const tiles = [];
    for (let x = 0; x < 12; x++) for (let y = 0; y < 9; y++)
      if (E.skillRangeOk(u, x, y)) tiles.push(key(x, y));
    view.skillSet = new Set(tiles);
  }
}

function updateHud() {
  if (!st) return;
  $("objective-text").textContent = st.map.objective;
  const foesLeft = st.units.filter(u => u.side === "foe" && u.hp > 0).length;
  $("objective-sub").textContent = `· Round ${st.round}` +
    (st.map.survive ? ` · hold ${Math.max(0, st.map.survive - st.round + 1)} more rounds` : ` · ${foesLeft} foes left`);
  // Turn strip: active first, then the queue.
  const order = [];
  if (st.active && st.active.hp > 0) order.push(st.active);
  for (const uid of st.queue) {
    const u = st.units.find(v => v.uid === uid);
    if (u && u.hp > 0 && order.length < 11) order.push(u);
  }
  $("turnstrip").innerHTML = `<div class="ts-label">TURN<br>ORDER<br>R${st.round}</div>` + order.map((u, i) => `
    <div class="chip ${u.side === "foe" ? "foe" : ""} ${i === 0 ? "active" : ""}">
      <div class="spd">${u.spd}</div>
      <div class="face" style="background:${u.color}">${u.glyph}</div>
      <div class="nm">${u.name}</div>
      <div class="hpmini"><i style="width:${Math.max(0, u.hp / u.maxHp * 100)}%"></i></div>
    </div>`).join("");
  const u = view.selected || st.active;
  if (u) {
    const aura = u.side === "hero" && E.inAura(st, u);
    $("unit-card").innerHTML = `<h2>${u.name}</h2>
      <div class="sub">${u.cls} · Lv ${u.level} · ${u.weapon}${aura ? " · ⚑ in banner aura" : ""}${u.status.burn ? " · 🔥 burn" : ""}${u.status.root ? " · rooted" : ""}${u.status.mark ? " · marked" : ""}</div>
      <div class="hpbar"><i style="width:${Math.max(0, u.hp / u.maxHp * 100)}%"></i><b>HP ${u.hp} / ${u.maxHp}${u.status.shield ? " · shield " + u.status.shield : ""}</b></div>
      <div class="statgrid">
        <div class="stat"><b>${u.atk}</b><span>ATK</span></div>
        <div class="stat"><b>${u.def}</b><span>DEF</span></div>
        <div class="stat"><b>${u.spd}</b><span>SPD</span></div>
        <div class="stat"><b>${u.move}</b><span>MOVE</span></div>
        <div class="stat"><b>${u.range[0]}–${u.range[1]}</b><span>RANGE</span></div>
        <div class="stat"><b>${u.crit}%</b><span>CRIT</span></div>
        <div class="stat"><b>${E.elevAt(st, u.x, u.y)}</b><span>HEIGHT</span></div>
        <div class="stat"><b>${u.potions}</b><span>POTIONS</span></div>
      </div>
      ${u.skill ? `<div class="skillrow">
        <button id="btn-skill" class="${armedSkill ? "armed" : ""}" ${u.cd > 0 || u.side !== "hero" ? "disabled" : ""}>
          ✦ ${u.skill.name}${u.cd > 0 ? " (" + u.cd + ")" : ""}<small>${u.skill.desc}</small></button>
        <button id="btn-potion" ${u.potions <= 0 || u.side !== "hero" ? "disabled" : ""}>🧪 Potion<small>+16 HP to self or ally</small></button>
      </div>` : ""}`;
    const bs = $("btn-skill"), bp = $("btn-potion");
    if (bs) bs.onclick = () => toggleSkill();
    if (bp) bp.onclick = () => usePotion();
  }
  updateForecast();
  $("log").innerHTML = st.log.map(m => `<div>${m}</div>`).join("");
}
function updateForecast() {
  const u = activeHero() || view.selected;
  const t = forecastTarget;
  if (!u || !t || t.hp <= 0) {
    $("forecast").innerHTML = `<h3>COMBAT FORECAST</h3>
      <div class="fc-note">${u && u.side === "hero"
        ? "Blue tiles: move. Red tiles: attack range. Hover a foe to preview damage, hit, crit and the counterattack."
        : "The Cinder Court is moving…"}</div>`;
    return;
  }
  const f = E.forecast(st, u, t);
  $("forecast").innerHTML = `<h3>COMBAT FORECAST</h3>
    <div class="fc-duel">
      <div class="who"><div class="face" style="background:${u.color}">${u.glyph}</div><b>${u.name}</b><span>HP ${u.hp}</span></div>
      <div class="fc-mid"><div class="dmg">−${f.dmg}</div><div class="hit">${f.hit}% hit · ${f.crit}% crit</div>
      <div class="fc-note">${f.lethal ? "☠ LETHAL" : `HP ${t.hp} → ${Math.max(0, t.hp - f.dmg)}`}</div></div>
      <div class="who"><div class="face" style="background:${t.color}">${t.glyph}</div><b>${t.name}</b><span>HP ${t.hp}</span></div>
    </div>
    <div class="fc-note">${f.counter ? `Counter: −${f.counter.dmg} at ${f.counter.hit}% hit.` : "No counterattack."}${f.notes.length ? " " + f.notes.join(" · ") : ""}</div>`;
}
function updateTerrain(x, y) {
  if (!st) return;
  const terr = TERRAIN[E.tileAt(st, x, y)];
  const occ = E.unitAt(st, x, y);
  $("terrain-card").innerHTML = `<h3>TERRAIN</h3><b>${terr.name} (${x},${y}) · height ${E.elevAt(st, x, y)}</b>
    <div>${terr.desc}${occ ? `<br><b>${occ.name}</b> — ${occ.cls}, HP ${occ.hp}/${occ.maxHp}` : ""}</div>`;
}

function toggleSkill() {
  const u = activeHero(); if (!u || !u.skill || u.cd > 0) return;
  if (u.skill.kind === "banner" || u.skill.kind === "shield") {
    E.useSkill(st, u, u.x, u.y);
    sfx.banner(); finishActivation(u); return;
  }
  armedSkill = !armedSkill; sfx.select();
  refreshSelection(); updateHud();
}
function usePotion() {
  const u = activeHero(); if (!u || u.potions <= 0) return;
  u.potions--;
  const healed = Math.min(16, u.maxHp - u.hp); u.hp += healed;
  E.floater(st, u.x, u.y, "+" + healed + " HP", "#5fe08a", true);
  E.log(st, `${u.name} drinks a potion (+${healed} HP).`);
  sfx.heal(); finishActivation(u);
}
function finishActivation(u) {
  armedSkill = false; forecastTarget = null; undoState = null;
  E.endActivation(st, u);
  afterTurn();
}
function afterTurn() {
  refreshSelection(); updateHud();
  if (st.over) { endBattle(); return; }
  maybeAi();
}
function endBattle() {
  if (st.over === "victory") {
    sfx.victory(); campaign.wins++;
    const idx = st.mapIndex;
    if (idx >= MAPS.length - 1) {
      mode = "victory"; saveGame();
      showOverlay(`<h2>🏆 The Tide Is Held!</h2>
        <p>The Ember Tyrant falls and the dusk isles breathe again. The banner still flies.</p>
        <p><b>${campaign.wins} isles cleared · ${campaign.kills} foes felled · ${campaign.roundsTotal} rounds fought</b></p>
        <div class="row"><button class="primary" id="ov-again">▶ New campaign</button></div>`);
      $("ov-again").onclick = () => { hideOverlay(); beginCampaign(true); };
      return;
    }
    mode = "intermission";
    campaign.mapIndex = idx + 1; saveGame();
    const recruits = HEROES.filter(h => !campaign.roster.some(r => r.id === h.id));
    showOverlay(`<h2>⚑ ${st.map.name} — Cleared!</h2>
      <p>The Tidewardens level up and mend their wounds before the next isle.</p>
      <div class="roster">${campaign.roster.map(r => {
        const h = HEROES.find(v => v.id === r.id);
        return `<div class="rcard"><div class="face" style="background:${h.color}">${h.glyph}</div>
          <b>${h.name} · Lv ${r.level}</b><span>${h.cls}<br>XP ${r.xp}/100</span></div>`;
      }).join("")}</div>
      <div class="row"><button class="primary" id="ov-next" style="font-size:18px;padding:12px 26px">▶ Sail on to ${MAPS[idx + 1].name}</button></div>`);
    $("ov-next").onclick = () => { hideOverlay(); showCampaign(); };
  } else {
    sfx.defeat(); mode = "defeat";
    showOverlay(`<h2>🌑 The Banner Falls…</h2>
      <p>The Cinder Court overruns ${st.map.name}. The tide will bring another dawn.</p>
      <div class="row"><button class="primary" id="ov-retry">↻ Retry this isle</button>
      <button id="ov-map">Campaign map</button></div>`);
    $("ov-retry").onclick = () => { hideOverlay(); startMap(st.mapIndex); };
    $("ov-map").onclick = () => { hideOverlay(); showCampaign(); };
  }
}

function maybeAi() {
  if (!st || st.over || aiBusy) return;
  const u = st.active;
  if (!u || u.side !== "foe") return;
  aiBusy = true;
  setTimeout(() => {
    if (!st || st.over) { aiBusy = false; return; }
    const plan = E.aiPlan(st, u);
    if (plan.type === "heal") {
      const healed = Math.min(14, plan.target.maxHp - plan.target.hp);
      plan.target.hp += healed;
      E.floater(st, plan.target.x, plan.target.y, "+" + healed + " HP", "#5fe08a", true);
      E.log(st, `${u.name} mends ${plan.target.name} (+${healed}).`);
      sfx.heal();
    } else if (plan.moveTo) {
      u.x = plan.moveTo.x; u.y = plan.moveTo.y; u.moved = true;
      if (plan.type === "attack" && plan.target.hp > 0) {
        setTimeout(() => {
          const r = E.strike(st, u, plan.target);
          if (r.hit) (r.crit ? sfx.crit : sfx.hit)(); else sfx.miss();
          aiBusy = false; finishActivation(u);
        }, 420);
        updateHud(); return;
      }
    }
    aiBusy = false;
    finishActivation(u);
  }, 480);
}

function onTileClick(x, y) {
  if (mode !== "battle" || !st || st.over || aiBusy) return;
  const u = activeHero(); if (!u) return;
  const occ = E.unitAt(st, x, y);
  if (armedSkill) {
    if (E.skillRangeOk(u, x, y)) {
      E.useSkill(st, u, x, y);
      (u.skill.kind === "heal" ? sfx.heal : sfx.nova)();
      finishActivation(u);
    } else { armedSkill = false; refreshSelection(); updateHud(); }
    return;
  }
  if (occ && occ.side === "foe" && dist(u, occ) >= u.range[0] && dist(u, occ) <= u.range[1]) {
    const r = E.strike(st, u, occ);
    if (r.hit) (r.crit ? sfx.crit : sfx.hit)(); else sfx.miss();
    finishActivation(u);
    return;
  }
  if (!u.moved && view.reachObj && view.reachObj.tiles.has(key(x, y)) && !(x === u.x && y === u.y)) {
    undoState = { x: u.x, y: u.y };
    u.x = x; u.y = y; u.moved = true;
    sfx.step();
    refreshSelection(); updateHud(); updateTerrain(x, y);
    return;
  }
  if (occ) { view.selected = occ; updateHud(); }
}
function onHover(x, y) {
  if (!st) return;
  view.hover = { x, y };
  updateTerrain(x, y);
  const u = activeHero();
  const occ = E.unitAt(st, x, y);
  if (u && occ && occ.side === "foe") { forecastTarget = occ; updateForecast(); }
  if (u && !u.moved && view.reachObj && view.reachObj.tiles.has(key(x, y))) {
    view.path = E.pathTo(view.reachObj, x, y);
  } else view.path = null;
  if (armedSkill && u) {
    view.skillSet = new Set(E.skillTiles(st, u, x, y).map(t => key(t.x, t.y)));
    view.skillKind = u.skill.kind;
  }
}

canvas.addEventListener("mousemove", ev => {
  const r = canvas.getBoundingClientRect();
  const t = st && pickTile(st, ev.clientX - r.left, ev.clientY - r.top);
  if (t) onHover(t.x, t.y);
});
canvas.addEventListener("click", ev => {
  const r = canvas.getBoundingClientRect();
  const t = st && pickTile(st, ev.clientX - r.left, ev.clientY - r.top);
  if (t) onTileClick(t.x, t.y);
});
document.addEventListener("keydown", ev => {
  if (ev.key === "m" || ev.key === "M") { $("btn-mute").textContent = toggleMute() ? "♪ Off" : "♪ On"; return; }
  if (ev.key === "h" || ev.key === "H" || ev.key === "Escape") { toggleHelp(); return; }
  if (mode !== "battle" || !st) return;
  const u = activeHero();
  view.cursor = view.cursor || (u ? { x: u.x, y: u.y } : { x: 5, y: 4 });
  const c = view.cursor;
  const moves = { ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0],
    ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1] };
  if (moves[ev.key]) {
    c.x = Math.max(0, Math.min(11, c.x + moves[ev.key][0]));
    c.y = Math.max(0, Math.min(8, c.y + moves[ev.key][1]));
    onHover(c.x, c.y); ev.preventDefault();
  } else if (ev.key === "Enter") onTileClick(c.x, c.y);
  else if (ev.key === " ") { if (u) finishActivation(u); ev.preventDefault(); }
  else if (ev.key === "1") toggleSkill();
  else if (ev.key === "t" || ev.key === "T") toggleThreat();
  else if (ev.key === "u" || ev.key === "U") undoMove();
  else if (ev.key === "Tab") {
    ev.preventDefault();
    const heroes = st.units.filter(v => v.side === "hero" && v.hp > 0);
    const i = heroes.findIndex(v => view.selected && v.uid === view.selected.uid);
    view.selected = heroes[(i + 1) % heroes.length];
    view.cursor = { x: view.selected.x, y: view.selected.y };
    updateHud();
  }
});
function toggleThreat() {
  view.threat = view.threat ? null : E.threatTiles(st);
  sfx.select();
}
function undoMove() {
  const u = activeHero();
  if (u && undoState && u.moved) {
    u.x = undoState.x; u.y = undoState.y; u.moved = false; undoState = null;
    refreshSelection(); updateHud();
  }
}
let helpOpen = false;
function toggleHelp() {
  if (helpOpen) { hideOverlay(); helpOpen = false; return; }
  helpOpen = true;
  showOverlay(`<h2>How to Command</h2>
    <p>Units act in <b>speed order</b> (top strip). On a hero's turn: click a <b style="color:#1450b4">blue tile</b> to move,
    then click a foe in the <b style="color:#d92b2b">red range</b> to attack — the forecast shows damage, hit, crit and counter first.</p>
    <p>⚑ The <b>ember banner aura</b> (gold ring) gives allies +3 Atk/Def and foes −15 aim. Maren can replant it.
    High ground, pines, ruins and flanking all shift the forecast. Skills hit shapes: diamond, cross, line.</p>
    <p><kbd>Arrows/WASD</kbd> cursor · <kbd>Enter</kbd> confirm · <kbd>Tab</kbd> cycle heroes · <kbd>Space</kbd> wait ·
    <kbd>1</kbd> skill · <kbd>T</kbd> threat · <kbd>U</kbd> undo move · <kbd>M</kbd> mute · <kbd>H</kbd> help</p>
    <div class="row"><button class="primary" id="ov-close">Back to battle</button></div>`);
  $("ov-close").onclick = () => toggleHelp();
}
$("btn-wait").onclick = () => { const u = activeHero(); if (u) finishActivation(u); };
$("btn-threat").onclick = () => st && toggleThreat();
$("btn-undo").onclick = () => undoMove();
$("btn-mute").onclick = () => { $("btn-mute").textContent = toggleMute() ? "♪ Off" : "♪ On"; };
$("btn-help").onclick = () => toggleHelp();

// --- Screenshot staging: real battle states built through the engine. ---
function stageShot(n) {
  campaign = E.newCampaign(seed, "normal", false);
  campaign.roster.forEach(r => { r.level = 3; });
  if (n === "2") {
    campaign.mapIndex = 2; campaign.wins = 2;
    st = E.startBattle(campaign, 2); E.advance(st);
    refreshSelection(); updateHud(); updateTerrain(5, 4);
    showCampaign();
    return;
  }
  const mapIdx = n === "1" ? 2 : n === "3" ? 4 : 3;
  st = E.startBattle(campaign, mapIdx);
  mode = "battle";
  const hero = id => st.units.find(u => u.id === id);
  const foe = kind => st.units.filter(u => u.kind === kind);
  const place = (u, x, y, hp) => { if (!u) return; u.x = u.px = x; u.y = u.py = y; if (hp) u.hp = hp; };
  if (n === "1") {
    st.round = 4;
    place(hero("maren"), 4, 5, 38); place(hero("joss"), 4, 3, 32);
    place(hero("pyra"), 3, 5, 27); place(hero("sella"), 5, 6, 33);
    place(hero("brann"), 5, 4, 40); place(hero("nyx"), 6, 5, 21);
    place(hero("orla"), 3, 6, 44);
    const foes = st.units.filter(u => u.side === "foe");
    const spots = [[7,3,18],[8,4,23],[7,5,26],[9,3,14],[8,2,20],[6,3,9],[9,5,27],[10,4,24]];
    foes.forEach((f, i) => { const s = spots[i % spots.length]; place(f, s[0], s[1], s[2]); });
    st.banner = { x: 4, y: 5, owner: hero("maren").uid };
    foes[0].status.mark = 2; foes[2].status.burn = 2;
    hero("brann").status.shield = 9; hero("nyx").status.haste = 2;
    st.active = hero("joss");
    st.queue = st.units.filter(u => u.uid !== st.active.uid && u.hp > 0)
      .sort((a, b) => b.spd - a.spd).map(u => u.uid);
    E.floater(st, 8, 3, "CRIT −16", "#ffd23f", true);
    E.floater(st, 4, 7, "+6 HP", "#5fe08a", true);
    E.log(st, "Nyx backstabs the Ashblade — CRIT −16!");
    E.log(st, "Sella's shrine light mends Brann.");
    refreshSelection();
    const reach = E.reachable(st, st.active);
    view.reach = new Set(reach.tiles.keys()); view.reachObj = reach;
    view.path = E.pathTo(reach, 6, 2);
    forecastTarget = foes[0];
    updateHud(); updateTerrain(7, 3);
  } else if (n === "3") {
    st.round = 5;
    place(hero("maren"), 4, 6, 34); place(hero("joss"), 3, 6, 29);
    place(hero("pyra"), 5, 4, 26); place(hero("sella"), 6, 7, 31);
    place(hero("brann"), 4, 5, 37); place(hero("nyx"), 7, 6, 24);
    place(hero("orla"), 5, 7, 42);
    const tyrant = foe("tyrant")[0];
    place(tyrant, 5, 2, 74); tyrant.phase = 2;
    const others = st.units.filter(u => u.side === "foe" && !u.boss);
    const spots = [[4,3,48],[7,3,51],[4,2,19],[6,2,22],[4,4,25],[7,4,28],[6,1,24]];
    others.forEach((f, i) => { const s = spots[i % spots.length]; place(f, s[0], s[1], s[2]); });
    st.banner = { x: 4, y: 6, owner: hero("maren").uid };
    st.active = hero("pyra");
    st.queue = st.units.filter(u => u.uid !== st.active.uid && u.hp > 0)
      .sort((a, b) => b.spd - a.spd).map(u => u.uid);
    armedSkill = true;
    refreshSelection();
    view.skillSet = new Set(E.skillTiles(st, st.active, 5, 3).map(t => key(t.x, t.y)));
    view.skillKind = "nova";
    E.floater(st, 5, 2, "PHASE 2!", "#ff8fb3", true);
    E.log(st, "The Ember Tyrant cracks — phase 2!");
    E.log(st, "Pyra arms Cinder Nova over the dais.");
    forecastTarget = tyrant;
    updateHud(); updateTerrain(5, 2);
  } else if (n === "4") {
    st.round = 4;
    place(hero("maren"), 5, 3, 29); place(hero("joss"), 4, 4, 18);
    place(hero("pyra"), 6, 4, 15); place(hero("sella"), 5, 5, 30);
    place(hero("brann"), 4, 3, 26); place(hero("nyx"), 6, 3, 20);
    place(hero("orla"), 5, 4, 39);
    const foes = st.units.filter(u => u.side === "foe");
    const spots = [[2,2,24],[2,6,16],[9,3,27],[9,6,20],[5,8,19],[3,4,38],[8,1,22],[10,5,25]];
    foes.forEach((f, i) => { const s = spots[i % spots.length]; place(f, s[0], s[1], s[2]); });
    st.banner = { x: 5, y: 3, owner: hero("maren").uid };
    hero("joss").status.burn = 2; hero("pyra").status.root = 1;
    hero("orla").status.shield = 12; foes[0].status.mark = 2;
    st.active = hero("sella");
    st.queue = st.units.filter(u => u.uid !== st.active.uid && u.hp > 0)
      .sort((a, b) => b.spd - a.spd).map(u => u.uid);
    armedSkill = true;
    refreshSelection();
    view.skillSet = new Set(E.skillTiles(st, st.active, 5, 4).map(t => key(t.x, t.y)));
    view.skillKind = "heal";
    E.floater(st, 4, 4, "+16 HP", "#5fe08a", true);
    E.floater(st, 6, 4, "+16 HP", "#5fe08a", true);
    E.log(st, "Sella's Dawn Bloom mends the shrine line.");
    E.log(st, "Hold 3 more rounds — the tide is turning.");
    updateHud(); updateTerrain(5, 3);
  }
}

// --- Render loop with unit tweening and floater decay. ---
let lastTs = 0;
function frame(ts) {
  const dt = Math.min(0.05, (ts - lastTs) / 1000 || 0.016);
  lastTs = ts;
  if (!shot) view.time += dt;
  if (st) {
    for (const u of st.units) {
      u.px += (u.x - u.px) * Math.min(1, dt * 9);
      u.py += (u.y - u.py) * Math.min(1, dt * 9);
      if (u.lunge > 0) u.lunge = Math.max(0, u.lunge - dt * 3.2);
      if (u.flash > 0) u.flash = Math.max(0, u.flash - dt * 2.6);
    }
    if (!shot) {
      for (const f of st.floaters) f.t += dt;
      st.floaters = st.floaters.filter(f => f.t < f.life);
      if (st.shake > 0) st.shake = Math.max(0, st.shake - dt * 26);
    }
    drawBoard(ctx, st, view);
  }
  requestAnimationFrame(frame);
}

if (shot) {
  stageShot(shot);
} else {
  campaign = E.newCampaign(seed, difficulty, permadeath);
  st = E.startBattle(campaign, 2);
  E.advance(st); refreshSelection(); updateHud(); updateTerrain(5, 4);
  showOverlay(`<h2>◆ Cindertide Command</h2>
    <p>Turn-based tactics on five dusk isles. Seven Tidewardens, one ember banner,
    and the Cinder Court closing in. Speed decides the turn order — terrain, aura and
    flanking decide the fight.</p>
    <div class="row">
      <button class="primary" id="ov-new" style="font-size:19px;padding:13px 30px">▶ New campaign</button>
      <button id="ov-continue">Continue saved campaign</button>
      <button id="ov-how">How to play</button>
    </div>`);
  $("ov-new").onclick = () => { hideOverlay(); beginCampaign(true); };
  $("ov-continue").onclick = () => { hideOverlay(); beginCampaign(false); };
  $("ov-how").onclick = () => toggleHelp();
}
requestAnimationFrame(frame);
