// Isometric canvas renderer: dusk sky, ember sea, elevated island tiles with
// cliff faces, textured terrain, big silhouette units, glowing range overlays.
import { W, H } from "./maps.js";
import { tileAt, elevAt, unitAt } from "./engine.js";
import { key } from "./rng.js";

export const TW = 84, TH = 42, OX = 442, OY = 80, ELEV = 15;
export const ZOOM = 1.17, ZCX = 470, ZCY = 292;
export function iso(x, y, e = 0) {
  return { sx: OX + (x - y) * (TW / 2), sy: OY + (x + y) * (TH / 2) - e * ELEV };
}
export function pickTile(st, mx0, my0) {
  const mx = ZCX + (mx0 - ZCX) / ZOOM, my = ZCY + (my0 - ZCY) / ZOOM;
  let best = null, bestD = 1e9;
  for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) {
    if (tileAt(st, x, y) === "~") continue;
    const { sx, sy } = iso(x, y, elevAt(st, x, y));
    const d = Math.abs(mx - sx) / (TW / 2) + Math.abs(my - sy) / (TH / 2);
    if (d < 1.15 && d < bestD) { bestD = d; best = { x, y }; }
  }
  return best;
}
const hash = (x, y, n) => { let h = (x * 374761393 + y * 668265263 + n * 2246822519) >>> 0;
  h = (h ^ (h >> 13)) >>> 0; return (h % 1000) / 1000; };

const TILE_COLORS = {
  ".": ["#58b368", "#4da75e", "#63bd72"], g: ["#3fae8a", "#35a17e", "#48b995"],
  f: ["#2e7d52", "#276e47", "#348a5a"], s: ["#f2d492", "#ecca7e", "#f7dd9f"],
  r: ["#8a7f96", "#7d7290", "#978ca3"], u: ["#c9b18c", "#bda37e", "#d4bd97"],
  h: ["#7fd4c1", "#6fc7b2", "#8fe0cd"], l: ["#4a2430", "#542a36", "#40202b"],
  b: ["#b07a45", "#a36f3d", "#bd854f"],
};

function diamond(ctx, sx, sy, inset = 0) {
  const w = TW / 2 - inset, h = TH / 2 - inset / 2;
  ctx.beginPath();
  ctx.moveTo(sx, sy - h); ctx.lineTo(sx + w, sy); ctx.lineTo(sx, sy + h); ctx.lineTo(sx - w, sy);
  ctx.closePath();
}

function drawBackdrop(ctx, t, shot) {
  const sky = ctx.createLinearGradient(0, 0, 0, 548);
  sky.addColorStop(0, "#2b1a52"); sky.addColorStop(0.42, "#7a2a63");
  sky.addColorStop(0.68, "#e05a3a"); sky.addColorStop(1, "#f59a4a");
  ctx.fillStyle = sky; ctx.fillRect(0, 0, 940, 548);
  // Low sun with halo.
  const sun = ctx.createRadialGradient(790, 120, 8, 790, 120, 150);
  sun.addColorStop(0, "rgba(255,230,160,.95)"); sun.addColorStop(0.25, "rgba(255,170,80,.75)");
  sun.addColorStop(1, "rgba(255,120,60,0)");
  ctx.fillStyle = sun; ctx.fillRect(600, 0, 340, 300);
  ctx.fillStyle = "#ffe9a8"; ctx.beginPath(); ctx.arc(790, 120, 34, 0, 7); ctx.fill();
  // Distant isles.
  ctx.fillStyle = "rgba(43,26,82,.55)";
  for (const [x, y, s] of [[90, 150, 1], [180, 105, 0.7], [855, 215, 0.9], [60, 250, 0.8]]) {
    ctx.beginPath(); ctx.moveTo(x - 70 * s, y); ctx.lineTo(x + 70 * s, y);
    ctx.lineTo(x + 18 * s, y + 34 * s); ctx.lineTo(x - 22 * s, y + 34 * s); ctx.closePath(); ctx.fill();
    ctx.fillRect(x - 3 * s, y - 26 * s, 6 * s, 26 * s);
  }
  // Clouds.
  ctx.fillStyle = "rgba(255,205,190,.5)";
  for (let i = 0; i < 9; i++) {
    const cx = ((i * 173 + (shot ? 0 : t * 6)) % 1040) - 50, cy = 34 + (i % 4) * 34;
    for (const [dx, r] of [[0, 26], [30, 20], [-30, 18], [12, 16]]) {
      ctx.beginPath(); ctx.ellipse(cx + dx, cy, r * 1.7, r * 0.55, 0, 0, 7); ctx.fill();
    }
  }
  // Ember sea.
  const sea = ctx.createLinearGradient(0, 300, 0, 548);
  sea.addColorStop(0, "#274b8f"); sea.addColorStop(1, "#122a5e");
  ctx.fillStyle = sea; ctx.fillRect(0, 318, 940, 230);
  ctx.strokeStyle = "rgba(255,190,120,.55)"; ctx.lineWidth = 2;
  for (let i = 0; i < 46; i++) {
    const wx = hash(i, 7, 1) * 920 + 10, wy = 330 + hash(i, 7, 2) * 205;
    const len = 12 + hash(i, 7, 3) * 30;
    ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + len, wy); ctx.stroke();
  }
  ctx.fillStyle = "rgba(140,220,255,.35)";
  for (let i = 0; i < 30; i++) {
    const wx = hash(i, 11, 1) * 920 + 10, wy = 335 + hash(i, 11, 2) * 200;
    ctx.fillRect(wx, wy, 14 + hash(i, 11, 3) * 22, 2);
  }
}

function drawTile(ctx, st, x, y, view) {
  const terr = tileAt(st, x, y);
  if (terr === "~") return;
  const e = elevAt(st, x, y);
  const { sx, sy } = iso(x, y, e);
  const drop = 26 + e * ELEV;
  // Cliff faces (south-west and south-east) down to the sea line.
  ctx.fillStyle = "#5e3a4a";
  ctx.beginPath(); ctx.moveTo(sx - TW / 2, sy); ctx.lineTo(sx, sy + TH / 2);
  ctx.lineTo(sx, sy + TH / 2 + drop); ctx.lineTo(sx - TW / 2, sy + drop); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#7a4a42";
  ctx.beginPath(); ctx.moveTo(sx + TW / 2, sy); ctx.lineTo(sx, sy + TH / 2);
  ctx.lineTo(sx, sy + TH / 2 + drop); ctx.lineTo(sx + TW / 2, sy + drop); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(40,18,30,.35)"; ctx.lineWidth = 1;
  for (let i = 1; i <= 2; i++) {
    ctx.beginPath(); ctx.moveTo(sx - TW / 2 + 6, sy + drop * i / 3);
    ctx.lineTo(sx - 4, sy + TH / 2 + drop * i / 3 - 4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx + TW / 2 - 6, sy + drop * i / 3);
    ctx.lineTo(sx + 4, sy + TH / 2 + drop * i / 3 - 4); ctx.stroke();
  }
  // Top face with texture variation.
  const colors = TILE_COLORS[terr] || TILE_COLORS["."];
  ctx.fillStyle = colors[Math.floor(hash(x, y, 5) * 3)];
  diamond(ctx, sx, sy); ctx.fill();
  ctx.strokeStyle = "rgba(28,60,40,.4)"; ctx.lineWidth = 1.4; ctx.stroke();
  // Inner sheen + speckles.
  ctx.fillStyle = "rgba(255,255,255,.10)";
  diamond(ctx, sx, sy - 3, 12); ctx.fill();
  for (let i = 0; i < 7; i++) {
    const px = sx + (hash(x, y, i) - 0.5) * 56, py = sy + (hash(y, x, i) - 0.5) * 24;
    ctx.fillStyle = i % 3 ? "rgba(20,70,35,.35)" : "rgba(255,240,180,.5)";
    ctx.fillRect(px, py, 3, 2);
  }
  drawDecor(ctx, terr, sx, sy, x, y, view.time);
}

// Range overlays drawn in their own pass after every tile, so front cliffs
// never swallow the blue move / red attack diamonds.
function drawOverlays(ctx, st, view) {
  for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) {
    if (tileAt(st, x, y) === "~") continue;
    const k = key(x, y);
    let overlay = null;
    if (view.threat && view.threat.has(k)) overlay = "rgba(255,60,60,.26)";
    if (view.reach && view.reach.has(k)) overlay = "rgba(35,135,255,.5)";
    if (view.attackSet && view.attackSet.has(k)) overlay = "rgba(255,40,40,.66)";
    if (view.skillSet && view.skillSet.has(k)) overlay = view.skillKind === "heal" ? "rgba(50,230,115,.78)" : "rgba(255,115,15,.82)";
    const { sx, sy } = iso(x, y, elevAt(st, x, y));
    if (overlay) {
      const pulse = view.shot ? 0 : Math.sin(view.time * 5 + x + y) * 0.05;
      ctx.globalAlpha = 0.95 + pulse;
      ctx.fillStyle = overlay; diamond(ctx, sx, sy, 2); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2.6;
      diamond(ctx, sx, sy, 2); ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,.55)"; ctx.lineWidth = 1.6;
      diamond(ctx, sx, sy, 11); ctx.stroke();
    }
    if (view.hover && view.hover.x === x && view.hover.y === y) {
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3.4; diamond(ctx, sx, sy, 1); ctx.stroke();
    }
    if (view.cursor && view.cursor.x === x && view.cursor.y === y) {
      ctx.strokeStyle = "#ffd23f"; ctx.lineWidth = 3.4; diamond(ctx, sx, sy, 5); ctx.stroke();
    }
  }
}

function drawDecor(ctx, terr, sx, sy, x, y, t) {
  if (terr === "f") {
    for (const [dx, dy, s] of [[-16, 2, 0.8], [13, -3, 0.68], [0, 7, 0.56]]) {
      ctx.fillStyle = "#5e3a22"; ctx.fillRect(sx + dx - 2, sy + dy - 8 * s, 4, 9 * s);
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = ["#14532d", "#1c6b3c", "#27854c"][i];
        const w = (17 - i * 4) * s, top = sy + dy - (16 + i * 11) * s;
        ctx.beginPath(); ctx.moveTo(sx + dx - w, top + 13 * s);
        ctx.lineTo(sx + dx + w, top + 13 * s); ctx.lineTo(sx + dx, top); ctx.closePath(); ctx.fill();
      }
    }
  } else if (terr === "r") {
    ctx.fillStyle = "#6e627e";
    ctx.beginPath(); ctx.moveTo(sx - 20, sy + 8); ctx.lineTo(sx - 6, sy - 16);
    ctx.lineTo(sx + 10, sy - 10); ctx.lineTo(sx + 20, sy + 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#9a8cae";
    ctx.beginPath(); ctx.moveTo(sx - 6, sy - 16); ctx.lineTo(sx + 10, sy - 10);
    ctx.lineTo(sx + 2, sy + 4); ctx.lineTo(sx - 12, sy + 2); ctx.closePath(); ctx.fill();
  } else if (terr === "u") {
    ctx.fillStyle = "#e6d3a8";
    for (const dx of [-16, 12]) { ctx.fillRect(sx + dx, sy - 26, 8, 30); ctx.fillRect(sx + dx - 2, sy - 30, 12, 6); }
    ctx.fillStyle = "rgba(120,90,50,.6)"; ctx.fillRect(sx - 8, sy + 2, 18, 5);
  } else if (terr === "h") {
    ctx.strokeStyle = "#c0392b"; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(sx - 18, sy + 8); ctx.lineTo(sx - 18, sy - 24);
    ctx.moveTo(sx + 18, sy + 8); ctx.lineTo(sx + 18, sy - 24); ctx.stroke();
    ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(sx - 26, sy - 28); ctx.lineTo(sx + 26, sy - 28); ctx.stroke();
    ctx.fillStyle = "#ffd23f"; ctx.beginPath(); ctx.arc(sx, sy - 12, 6, 0, 7); ctx.fill();
    ctx.fillStyle = "rgba(255,210,63,.35)"; ctx.beginPath(); ctx.arc(sx, sy - 12, 13, 0, 7); ctx.fill();
  } else if (terr === "l") {
    const glow = 0.75 + Math.sin(t * 3 + x * 2 + y) * 0.25;
    ctx.strokeStyle = `rgba(255,${Math.floor(110 * glow)},20,.95)`; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(sx - 24, sy + 4); ctx.lineTo(sx - 6, sy - 3);
    ctx.lineTo(sx + 8, sy + 5); ctx.lineTo(sx + 24, sy - 4); ctx.stroke();
    ctx.strokeStyle = "rgba(255,200,60,.9)"; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(sx - 24, sy + 4); ctx.lineTo(sx - 6, sy - 3);
    ctx.lineTo(sx + 8, sy + 5); ctx.lineTo(sx + 24, sy - 4); ctx.stroke();
  } else if (terr === "b") {
    ctx.strokeStyle = "rgba(90,55,25,.75)"; ctx.lineWidth = 2;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath(); ctx.moveTo(sx + i * 13 - 8, sy - 8 + Math.abs(i) * 2);
      ctx.lineTo(sx + i * 13 + 8, sy + 8 - Math.abs(i) * 2); ctx.stroke();
    }
  } else if (terr === "." || terr === "g") {
    ctx.strokeStyle = "rgba(20,90,45,.8)"; ctx.lineWidth = 1.6;
    for (let i = 0; i < 4; i++) {
      const gx = sx + (hash(x, y, 20 + i) - 0.5) * 48, gy = sy + (hash(y, x, 20 + i) - 0.5) * 20;
      ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx - 3, gy - 7);
      ctx.moveTo(gx, gy); ctx.lineTo(gx + 3, gy - 8); ctx.stroke();
    }
    if (hash(x, y, 31) > 0.55) {
      ctx.fillStyle = hash(x, y, 32) > 0.5 ? "#ff8fb3" : "#ffd23f";
      ctx.beginPath(); ctx.arc(sx + 14, sy + 3, 3, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(sx - 18, sy - 2, 2.6, 0, 7); ctx.fill();
    }
  }
}

function drawBanner(ctx, st, view) {
  if (!st.banner) return;
  const { x, y } = st.banner;
  const c = iso(x, y, elevAt(st, x, y));
  // Aura diamond radius 2.
  ctx.beginPath();
  const pts = [[x, y - 2.6], [x + 2.6, y], [x, y + 2.6], [x - 2.6, y]];
  pts.forEach(([px, py], i) => {
    const p = iso(px, py, elevAt(st, Math.round(px), Math.round(py)));
    if (i === 0) ctx.moveTo(p.sx, p.sy); else ctx.lineTo(p.sx, p.sy);
  });
  ctx.closePath();
  ctx.fillStyle = "rgba(255,190,40,.16)"; ctx.fill();
  ctx.strokeStyle = "#ffd23f"; ctx.lineWidth = 3.5;
  ctx.setLineDash([10, 6]); ctx.stroke(); ctx.setLineDash([]);
  // Pole + waving flag (only if the captain is not standing on it).
  const occ = unitAt(st, x, y);
  if (!occ || occ.uid !== st.banner.owner) {
    ctx.strokeStyle = "#4a2c14"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(c.sx + 14, c.sy + 6); ctx.lineTo(c.sx + 14, c.sy - 52); ctx.stroke();
    ctx.fillStyle = "#ff8c42";
    ctx.beginPath(); ctx.moveTo(c.sx + 14, c.sy - 52); ctx.lineTo(c.sx + 44, c.sy - 44);
    ctx.lineTo(c.sx + 14, c.sy - 34); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ffd23f"; ctx.beginPath(); ctx.arc(c.sx + 24, c.sy - 43, 4, 0, 7); ctx.fill();
  }
}

function drawBannerLabel(ctx, st) {
  if (!st.banner) return;
  const { x, y } = st.banner;
  const c = iso(x, y, elevAt(st, x, y));
  ctx.font = "900 13px 'Segoe UI',sans-serif"; ctx.textAlign = "center";
  const label = "⚑ EMBER BANNER +3";
  const w = ctx.measureText(label).width + 16;
  const ly = c.sy + 86;
  ctx.fillStyle = "rgba(60,30,0,.88)";
  ctx.beginPath(); ctx.roundRect(c.sx - w / 2, ly - 14, w, 20, 9); ctx.fill();
  ctx.strokeStyle = "#ffd23f"; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = "#ffe9a8"; ctx.fillText(label, c.sx, ly + 1);
}

function drawPath(ctx, st, view) {
  if (!view.path || view.path.length < 2) return;
  ctx.fillStyle = "#ffffff";
  view.path.forEach((p, i) => {
    if (i === 0) return;
    const { sx, sy } = iso(p.x, p.y, elevAt(st, p.x, p.y));
    ctx.beginPath(); ctx.arc(sx, sy, i === view.path.length - 1 ? 7 : 5, 0, 7); ctx.fill();
    ctx.strokeStyle = "#1450b4"; ctx.lineWidth = 2.4; ctx.stroke();
  });
  const last = view.path[view.path.length - 1], prev = view.path[view.path.length - 2];
  const a = iso(prev.x, prev.y, elevAt(st, prev.x, prev.y));
  const b = iso(last.x, last.y, elevAt(st, last.x, last.y));
  const ang = Math.atan2(b.sy - a.sy, b.sx - a.sx);
  ctx.fillStyle = "#1450b4";
  ctx.beginPath();
  ctx.moveTo(b.sx + Math.cos(ang) * 16, b.sy + Math.sin(ang) * 16);
  ctx.lineTo(b.sx + Math.cos(ang + 2.5) * 12, b.sy + Math.sin(ang + 2.5) * 12);
  ctx.lineTo(b.sx + Math.cos(ang - 2.5) * 12, b.sy + Math.sin(ang - 2.5) * 12);
  ctx.closePath(); ctx.fill();
}

// Big silhouette figure, ~64px tall (boss/golem larger).
function drawUnit(ctx, st, u, view) {
  const e = elevAt(st, Math.round(u.px), Math.round(u.py));
  const { sx, sy } = iso(u.px, u.py, e);
  const scale = u.boss ? 1.5 : u.shape === "golem" ? 1.28 : u.shape === "brute" ? 1.18 : 1;
  const bob = view.shot ? 0 : Math.sin(view.time * 3 + u.uid * 1.7) * 1.6;
  const lungeX = u.lunge > 0 ? Math.sin(u.lunge * Math.PI) * 10 : 0;
  const cx = sx + lungeX, base = sy + 8 + bob * 0.3;
  // Shadow + side ring.
  ctx.fillStyle = "rgba(10,20,30,.4)";
  ctx.beginPath(); ctx.ellipse(sx, sy + 9, 24 * scale, 9 * scale, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = u.side === "hero" ? "#2ee6a8" : "#ff4a4a";
  ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.ellipse(sx, sy + 9, 25 * scale, 10 * scale, 0, 0, 7); ctx.stroke();
  if (view.selected && view.selected.uid === u.uid) {
    ctx.strokeStyle = "#ffd23f"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(sx, sy + 9, 31, 12.5, 0, 0, 7); ctx.stroke();
    ctx.fillStyle = "#ffd23f";
    const ay = base - 86 * scale + (view.shot ? 0 : Math.sin(view.time * 5) * 3);
    ctx.beginPath(); ctx.moveTo(cx - 9, ay); ctx.lineTo(cx + 9, ay); ctx.lineTo(cx, ay + 13);
    ctx.closePath(); ctx.fill();
  }
  ctx.save();
  ctx.translate(cx, base); ctx.scale(scale, scale);
  if (u.flash > 0.4) ctx.globalAlpha = 0.75;
  const C = u.color, T = u.trim;
  const skin = u.side === "hero" ? "#f2c49b" : "#c9a0b8";
  // Cape behind tyrant / rogue / mage.
  if (["tyrant", "rogue", "mage"].includes(u.shape)) {
    ctx.fillStyle = u.shape === "tyrant" ? "#3d0a18" : "#241a3e";
    ctx.beginPath(); ctx.moveTo(-13, -38); ctx.lineTo(13, -38); ctx.lineTo(19, 2); ctx.lineTo(-19, 2);
    ctx.closePath(); ctx.fill();
  }
  if (u.shape === "imp") { // wings
    ctx.fillStyle = "#7a1a3a";
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(s * 8, -34); ctx.lineTo(s * 30, -52);
      ctx.lineTo(s * 24, -30); ctx.lineTo(s * 30, -22); ctx.lineTo(s * 9, -24);
      ctx.closePath(); ctx.fill();
    }
  }
  // Robe / body.
  ctx.fillStyle = C;
  ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(-10, -36); ctx.quadraticCurveTo(0, -43, 10, -36);
  ctx.lineTo(14, 0); ctx.quadraticCurveTo(0, 5, -14, 0); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(20,10,30,.55)"; ctx.lineWidth = 2; ctx.stroke();
  // Belt + chest emblem.
  ctx.fillStyle = T; ctx.fillRect(-11, -20, 22, 5);
  ctx.beginPath(); ctx.arc(0, -30, 5, 0, 7); ctx.fill();
  ctx.strokeStyle = "rgba(20,10,30,.6)"; ctx.lineWidth = 1.4; ctx.stroke();
  // Arms.
  ctx.strokeStyle = C; ctx.lineWidth = 7; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-9, -34); ctx.lineTo(-17, -20); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(9, -34); ctx.lineTo(17, -22); ctx.stroke();
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(-17, -19, 4, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(17, -21, 4, 0, 7); ctx.fill();
  // Head.
  ctx.fillStyle = u.shape === "golem" ? "#5a5a6a" : skin;
  ctx.beginPath(); ctx.arc(0, -47, 11, 0, 7); ctx.fill();
  ctx.strokeStyle = "rgba(20,10,30,.5)"; ctx.lineWidth = 1.6; ctx.stroke();
  // Eyes.
  ctx.fillStyle = u.side === "hero" ? "#241a30" : "#ff3b30";
  ctx.beginPath(); ctx.arc(-4, -47, 1.8, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(4, -47, 1.8, 0, 7); ctx.fill();
  drawHeadgear(ctx, u, C, T);
  drawWeapon(ctx, u, T);
  if (u.flash > 0.4) { ctx.fillStyle = "rgba(255,255,255,.55)";
    ctx.beginPath(); ctx.arc(0, -30, 26, 0, 7); ctx.fill(); }
  ctx.restore();
  // HP bar (thick) + numbers + level badge + status pips.
  const bw = 56 * scale, bx = sx - bw / 2, by = base - 74 * scale;
  ctx.fillStyle = "rgba(20,8,24,.85)";
  ctx.beginPath(); ctx.roundRect(bx - 2, by - 2, bw + 4, 13, 6); ctx.fill();
  ctx.fillStyle = "#6e1f2e"; ctx.fillRect(bx, by, bw, 9);
  const frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = u.side === "hero" ? (frac > 0.35 ? "#2ee66b" : "#ffb02e") : "#ff5a4a";
  ctx.fillRect(bx, by, bw * frac, 9);
  if (u.status.shield) { ctx.fillStyle = "#7ec8ff";
    ctx.fillRect(bx, by, bw * Math.min(1, u.status.shield / u.maxHp), 4); }
  ctx.font = "900 10.5px 'Segoe UI',sans-serif"; ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.fillText(`${u.hp}/${u.maxHp}`, sx, by + 8.5);
  ctx.fillStyle = u.side === "hero" ? "#0e7c86" : "#8e2434";
  ctx.beginPath(); ctx.arc(bx + bw + 3, by + 2, 9, 0, 7); ctx.fill();
  ctx.strokeStyle = "#ffd23f"; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = "#fff"; ctx.font = "900 11px 'Segoe UI',sans-serif";
  ctx.fillText(String(u.level), bx + bw + 3, by + 6);
  const pips = [["burn", "#ff6b1a", "B"], ["root", "#2e9e4f", "R"], ["mark", "#ff8fb3", "M"],
    ["haste", "#7ef0d4", "H"], ["shield", "#7ec8ff", "S"]];
  let pi = 0;
  for (const [name, color, letter] of pips) {
    if (!u.status[name]) continue;
    const px = bx - 4 - pi * 15;
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(px, by + 2, 7.5, 0, 7); ctx.fill();
    ctx.strokeStyle = "#241a30"; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = "#241a30"; ctx.font = "900 9.5px 'Segoe UI',sans-serif";
    ctx.fillText(letter, px, by + 5.5); pi++;
  }
}

function drawHeadgear(ctx, u, C, T) {
  ctx.fillStyle = T;
  switch (u.shape) {
    case "captain": case "duelist": // plumed helm
      ctx.fillStyle = "#c8ccd8"; ctx.beginPath(); ctx.arc(0, -50, 11.5, Math.PI, 0); ctx.fill();
      ctx.fillRect(-11.5, -52, 23, 4);
      ctx.fillStyle = u.shape === "captain" ? "#ff8c42" : "#ff3b30";
      ctx.beginPath(); ctx.ellipse(0, -64, 4, 9, 0, 0, 7); ctx.fill(); break;
    case "archer": // hood
      ctx.fillStyle = C; ctx.beginPath(); ctx.arc(0, -48, 13, Math.PI * 0.95, Math.PI * 2.05);
      ctx.lineTo(12, -38); ctx.lineTo(-12, -38); ctx.closePath(); ctx.fill();
      ctx.fillStyle = T; ctx.beginPath(); ctx.moveTo(0, -62); ctx.lineTo(5, -54); ctx.lineTo(-5, -54);
      ctx.closePath(); ctx.fill(); break;
    case "mage": // tall pointed hat
      ctx.fillStyle = C; ctx.beginPath(); ctx.moveTo(-15, -54); ctx.lineTo(15, -54);
      ctx.lineTo(3, -84); ctx.quadraticCurveTo(-2, -70, -6, -54); ctx.closePath(); ctx.fill();
      ctx.fillStyle = T; ctx.fillRect(-15, -57, 30, 5);
      ctx.beginPath(); ctx.arc(3, -84, 4, 0, 7); ctx.fill(); break;
    case "cleric": // mitre with cross
      ctx.fillStyle = "#fff3dd"; ctx.beginPath(); ctx.moveTo(-10, -54);
      ctx.quadraticCurveTo(0, -76, 10, -54); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#c9a86a"; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.fillStyle = "#e8a13a"; ctx.fillRect(-1.6, -68, 3.2, 11); ctx.fillRect(-4.5, -64.5, 9, 3.2); break;
    case "lancer": // winged helm
      ctx.fillStyle = "#c8ccd8"; ctx.beginPath(); ctx.arc(0, -50, 11.5, Math.PI, 0); ctx.fill();
      ctx.fillStyle = T;
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 10, -54);
        ctx.lineTo(s * 22, -64); ctx.lineTo(s * 12, -46); ctx.closePath(); ctx.fill(); } break;
    case "rogue": // mask + hood
      ctx.fillStyle = "#241a3e"; ctx.beginPath(); ctx.arc(0, -48, 12.5, Math.PI, 0);
      ctx.lineTo(12, -40); ctx.lineTo(-12, -40); ctx.closePath(); ctx.fill();
      ctx.fillStyle = T; ctx.fillRect(-11, -51, 22, 4); break;
    case "warden": // coral circlet
      ctx.strokeStyle = "#ff8fb3"; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, -52, 11, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
      ctx.fillStyle = "#ffd23f"; ctx.beginPath(); ctx.arc(0, -63, 4, 0, 7); ctx.fill(); break;
    case "brute": // horns
      ctx.strokeStyle = "#f2e3c4"; ctx.lineWidth = 5; ctx.lineCap = "round";
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 9, -54);
        ctx.quadraticCurveTo(s * 20, -58, s * 21, -70); ctx.stroke(); } break;
    case "imp": // small horns + ears
      ctx.fillStyle = "#ffd23f";
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 6, -56);
        ctx.lineTo(s * 12, -68); ctx.lineTo(s * 13, -54); ctx.closePath(); ctx.fill(); } break;
    case "golem": // cracked stone brow, glowing core eyes
      ctx.fillStyle = "#3e3e4c"; ctx.fillRect(-12, -60, 24, 9);
      ctx.fillStyle = "#ff8c42"; ctx.beginPath(); ctx.arc(0, -32, 6, 0, 7); ctx.fill(); break;
    case "tyrant": // great crown
      ctx.fillStyle = "#ffd23f";
      ctx.beginPath(); ctx.moveTo(-13, -54); ctx.lineTo(-13, -70); ctx.lineTo(-6, -60);
      ctx.lineTo(0, -76); ctx.lineTo(6, -60); ctx.lineTo(13, -70); ctx.lineTo(13, -54);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#8a5a00"; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.fillStyle = "#ff3b30"; ctx.beginPath(); ctx.arc(0, -58, 3.4, 0, 7); ctx.fill(); break;
  }
}

function drawWeapon(ctx, u, T) {
  ctx.lineCap = "round";
  const steel = "#e8ecf4", wood = "#7a4a22";
  switch (u.weapon) {
    case "sword":
      ctx.strokeStyle = steel; ctx.lineWidth = 4.4;
      ctx.beginPath(); ctx.moveTo(17, -21); ctx.lineTo(31, -46); ctx.stroke();
      ctx.strokeStyle = T; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(13, -27); ctx.lineTo(21, -19); ctx.stroke();
      if (u.shape === "captain" || u.shape === "duelist") { // shield
        ctx.fillStyle = u.color; ctx.strokeStyle = T; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(-26, -36); ctx.lineTo(-12, -36); ctx.lineTo(-12, -16);
        ctx.quadraticCurveTo(-19, -8, -26, -16); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = T; ctx.beginPath(); ctx.arc(-19, -26, 4, 0, 7); ctx.fill();
      } break;
    case "bow":
      ctx.strokeStyle = wood; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(20, -30, 17, -1.25, 1.25); ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = 1.4;
      const bx = 20 + Math.cos(1.25) * 17, by = -30 + Math.sin(1.25) * 17;
      ctx.beginPath(); ctx.moveTo(bx, -60 + 30 - Math.sin(1.25) * 17 + 0); ctx.lineTo(bx, by); ctx.stroke();
      ctx.strokeStyle = steel; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(8, -30); ctx.lineTo(30, -30); ctx.stroke(); break;
    case "tome": // staff with glowing orb
      ctx.strokeStyle = wood; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(18, -4); ctx.lineTo(21, -56); ctx.stroke();
      ctx.fillStyle = u.side === "hero" ? "#7ef0d4" : "#ff6b1a";
      ctx.beginPath(); ctx.arc(21, -61, 7, 0, 7); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,.75)"; ctx.beginPath(); ctx.arc(19, -63, 2.6, 0, 7); ctx.fill(); break;
    case "lance":
      ctx.strokeStyle = wood; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(14, -6); ctx.lineTo(26, -66); ctx.stroke();
      ctx.fillStyle = steel; ctx.beginPath(); ctx.moveTo(26, -78); ctx.lineTo(31, -62);
      ctx.lineTo(22, -62); ctx.closePath(); ctx.fill();
      ctx.fillStyle = T; ctx.beginPath(); ctx.moveTo(24, -58); ctx.lineTo(38, -52);
      ctx.lineTo(23, -46); ctx.closePath(); ctx.fill(); break;
    case "dagger":
      ctx.strokeStyle = steel; ctx.lineWidth = 3.6;
      ctx.beginPath(); ctx.moveTo(17, -21); ctx.lineTo(27, -34); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-17, -19); ctx.lineTo(-26, -30); ctx.stroke(); break;
    case "axe":
      ctx.strokeStyle = wood; ctx.lineWidth = 4.4;
      ctx.beginPath(); ctx.moveTo(16, -8); ctx.lineTo(22, -48); ctx.stroke();
      ctx.fillStyle = steel; ctx.beginPath(); ctx.moveTo(22, -52);
      ctx.quadraticCurveTo(38, -46, 34, -30); ctx.quadraticCurveTo(27, -38, 21, -36);
      ctx.closePath(); ctx.fill(); break;
  }
}

export function drawBoard(ctx, st, view) {
  ctx.save();
  if (st.shake > 0 && !view.shot) {
    ctx.translate((Math.random() - 0.5) * st.shake, (Math.random() - 0.5) * st.shake);
  }
  drawBackdrop(ctx, view.time, view.shot);
  // Island drop shadow on the sea.
  ctx.fillStyle = "rgba(8,16,44,.45)";
  ctx.beginPath(); ctx.ellipse(470, 522, 430, 40, 0, 0, 7); ctx.fill();
  ctx.translate(ZCX, ZCY); ctx.scale(ZOOM, ZOOM); ctx.translate(-ZCX, -ZCY);
  const tiles = [];
  for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) tiles.push([x + y, x, y]);
  tiles.sort((a, b) => a[0] - b[0]);
  for (const [, x, y] of tiles) drawTile(ctx, st, x, y, view);
  drawOverlays(ctx, st, view);
  drawBanner(ctx, st, view);
  drawPath(ctx, st, view);
  const units = st.units.filter(u => u.hp > 0)
    .sort((a, b) => (a.px + a.py) - (b.px + b.py));
  for (const u of units) drawUnit(ctx, st, u, view);
  drawBannerLabel(ctx, st);
  // Floating combat text.
  ctx.textAlign = "center";
  for (const f of st.floaters) {
    const e = elevAt(st, f.x, f.y);
    const { sx, sy } = iso(f.x, f.y, e);
    const rise = view.shot ? 26 : Math.min(46, f.t * 34);
    ctx.font = `900 ${f.big ? 30 : 21}px 'Segoe UI',sans-serif`;
    ctx.lineWidth = 5; ctx.strokeStyle = "rgba(24,8,36,.9)";
    const fy = sy - 78 - rise;
    ctx.strokeText(f.text, sx, fy);
    ctx.fillStyle = f.color; ctx.fillText(f.text, sx, fy);
  }
  // Boss phase bar (screen space, outside the island zoom).
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const boss = st.units.find(u => u.boss && u.hp > 0);
  if (boss) {
    const bw = 460, bx = (940 - bw) / 2, by = 14;
    ctx.fillStyle = "rgba(24,8,36,.88)";
    ctx.beginPath(); ctx.roundRect(bx - 8, by - 6, bw + 16, 46, 12); ctx.fill();
    ctx.strokeStyle = "#ffd23f"; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.font = "900 16px 'Segoe UI',sans-serif"; ctx.textAlign = "center";
    ctx.fillStyle = "#ffe9a8";
    ctx.fillText(`♛ EMBER TYRANT · PHASE ${boss.phase} · HP ${boss.hp}/${boss.maxHp}`, 470, by + 13);
    ctx.fillStyle = "#5e1020"; ctx.fillRect(bx, by + 20, bw, 13);
    ctx.fillStyle = "#ff4a3a"; ctx.fillRect(bx, by + 20, bw * boss.hp / boss.maxHp, 13);
    ctx.fillStyle = "rgba(255,255,255,.8)";
    ctx.fillRect(bx + bw / 3, by + 20, 2.4, 13); ctx.fillRect(bx + bw * 2 / 3, by + 20, 2.4, 13);
  }
  ctx.restore();
}
