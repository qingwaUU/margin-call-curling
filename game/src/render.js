// render.js — BROOM & BOARD, championship curling as a TV broadcast.
// Deep-navy arena, bright ice, classic blue-white-red house, and the full
// broadcast furniture: LIVE score bug with shot clock, lower-third call bar,
// HOUSE CAM picture-in-picture with a measure caliper, shot-log ticker,
// tournament ladder / puzzle card, and an end-by-end scorecard graphic.

import { VIEW, SHEET, TEAMS } from "./config.js";
import { distToButton, inHouse } from "./physics.js";
import { SKIPS } from "./skips.js";
import { TOURNAMENT_ROUNDS, PUZZLES } from "./modes.js";

const SANS = '"Arial Narrow", Arial, Helvetica, sans-serif';
const NAVY = "#0a1633", NAVY2 = "#12245c", PANEL = "#0e1d47";
const GOLD = "#ffc61a", RED = "#e23b2e", CYAN = "#35c4ff", WHITE = "#ffffff";
const CM_PER_PX = 182.9 / SHEET.rings[0]; // 12ft ring radius = 182.9cm

const SPECKS = (() => {
  let seed = 20261231;
  const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  // Sparse, fixed-alpha speckle: enough ice texture to read, few enough
  // stray pixels that the screenshot PNGs stay under the dossier size cap.
  const pts = [];
  for (let i = 0; i < 130; i++) pts.push({
    x: SHEET.left + 4 + rnd() * (SHEET.right - SHEET.left - 8),
    y: SHEET.top + 4 + rnd() * (SHEET.bottom - SHEET.top - 8),
    r: rnd() < 0.8 ? 1 : 2, a: 0.32, blue: rnd() < 0.4,
  });
  const crowd = [];
  for (let i = 0; i < 64; i++) crowd.push({ x: rnd() * VIEW.w, y: rnd() * 14, c: ["#27407e", "#3b5aa8", "#7d94c9", "#c8d4f2"][i % 4] });
  return { pts, crowd };
})();

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function line(ctx, x1, y1, x2, y2) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
function text(ctx, str, x, y, font, color, align = "left") {
  ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = "middle";
  ctx.fillText(str, x, y);
}
// Shrink-to-fit: "Arial Narrow" is absent on some renderers and the fallback
// sans is far wider, so any label with a hard slot is measured and scaled
// down until it fits maxW instead of trusting the nominal size.
function fitText(ctx, str, x, y, weight, size, maxW, color, align = "left") {
  let s = size;
  ctx.font = `${weight} ${s}px ${SANS}`;
  while (s > 9 && ctx.measureText(str).width > maxW) {
    s -= 0.5; ctx.font = `${weight} ${s}px ${SANS}`;
  }
  text(ctx, str, x, y, ctx.font, color, align);
}
// Word-wrap into lines that fit maxW at the given font.
function wrapLines(ctx, str, font, maxW) {
  ctx.font = font;
  const lines = []; let cur = "";
  for (const word of str.split(" ")) {
    if (cur && ctx.measureText(`${cur} ${word}`).width > maxW) { lines.push(cur); cur = word; }
    else cur = cur ? `${cur} ${word}` : word;
  }
  if (cur) lines.push(cur);
  return lines;
}
function polyline(ctx, pts) {
  if (!pts || pts.length < 2) return;
  ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.stroke();
}
export function measureCm(stone) { return Math.round(distToButton(stone) * CM_PER_PX); }

// ---- top broadcast bar: title, LIVE, score bug, shot clock -------------------
function drawTopBar(ctx, state) {
  ctx.fillStyle = NAVY; ctx.fillRect(0, 0, VIEW.w, 112);
  for (const c of SPECKS.crowd) { ctx.fillStyle = c.c; ctx.fillRect(c.x, c.y, 3, 3); }
  ctx.fillStyle = GOLD; ctx.fillRect(0, 108, VIEW.w, 4);

  text(ctx, "BROOM & BOARD", 36, 38, `900 42px ${SANS}`, WHITE);
  text(ctx, "CHAMPIONSHIP CURLING", 38, 74, `700 17px ${SANS}`, CYAN);
  rr(ctx, 38, 86, 64, 20, 4); ctx.fillStyle = RED; ctx.fill();
  text(ctx, "● LIVE", 70, 97, `900 14px ${SANS}`, WHITE, "center");
  const modeLabel = state.mode === "tournament" ? `TOURNAMENT · ${TOURNAMENT_ROUNDS[state.tournament.round].stage}`
    : state.mode === "challenge" ? `CHALLENGE ${state.puzzleIndex + 1}/6 · ${PUZZLES[state.puzzleIndex].name}`
    : "MATCH PLAY";
  text(ctx, modeLabel, 112, 97, `700 15px ${SANS}`, "#bcd0ff");

  // Score bug: team blocks, big score, end, hammer, shot clock.
  const bx = 560, by = 16, bw = 684, bh = 84;
  rr(ctx, bx, by, bw, bh, 8); ctx.fillStyle = "#ffffff"; ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 3; ctx.stroke();
  for (let t = 0; t < 2; t++) {
    const x = bx + 14 + t * 250;
    ctx.fillStyle = TEAMS[t].stone; ctx.fillRect(x, by + 12, 14, 60);
    text(ctx, TEAMS[t].name, x + 24, by + 28, `900 21px ${SANS}`, NAVY);
    text(ctx, t === 1 ? SKIPS[state.skipIndex].name : "YOU · SKIP", x + 24, by + 54, `700 13px ${SANS}`, "#5a6b94");
    text(ctx, String(state.score[t]), x + 196, by + 44, `900 52px ${SANS}`, NAVY, "center");
    if (state.hammer === t) text(ctx, "⚒", x + 228, by + 24, `900 22px ${SANS}`, RED, "center");
    // stones remaining pips under the name
    for (let i = 0; i < 8; i++) {
      ctx.beginPath(); ctx.arc(x + 30 + i * 17, by + 72, 6, 0, Math.PI * 2);
      if (i < (state.thrown[t] || 0)) { ctx.fillStyle = "#c3cbdd"; ctx.fill(); }
      else { ctx.fillStyle = "#fff"; ctx.fill(); ctx.strokeStyle = TEAMS[t].stone; ctx.lineWidth = 2.5; ctx.stroke(); }
    }
  }
  text(ctx, "—", bx + 250, by + 44, `900 34px ${SANS}`, "#8fa0c4", "center");
  const endLabel = state.mode === "challenge" ? `PUZZLE ${state.puzzleIndex + 1}/6` : `END ${Math.min(state.end, state.matchEnds)}/${state.matchEnds}`;
  rr(ctx, bx + 516, by + 10, 156, 30, 5); ctx.fillStyle = NAVY; ctx.fill();
  text(ctx, endLabel, bx + 594, by + 26, `900 18px ${SANS}`, WHITE, "center");
  const clock = Math.max(0, Math.ceil(state.shotClock ?? 30));
  rr(ctx, bx + 516, by + 46, 156, 30, 5);
  ctx.fillStyle = clock <= 10 && state.phase === "aim" ? RED : "#e8edf8"; ctx.fill();
  text(ctx, `⏱ SHOT 0:${String(clock).padStart(2, "0")}`,
    bx + 594, by + 62, `900 18px ${SANS}`, clock <= 10 && state.phase === "aim" ? WHITE : NAVY, "center");
}

// ---- the sheet ----------------------------------------------------------------
function drawSheet(ctx, state) {
  const { left, right, top, bottom, hackX, hogX, teeX, teeY, backX, rings } = SHEET;
  // Arena boards with broadcast hoardings.
  ctx.fillStyle = NAVY2; ctx.fillRect(left - 18, top - 18, right - left + 36, bottom - top + 36);
  text(ctx, "BROOM & BOARD  ·  CHAMPIONSHIP CURLING  ·  BROOM & BOARD", (left + right) / 2, top - 9,
    `900 13px ${SANS}`, "#9fb6e8", "center");
  text(ctx, "SWEEP HARD  ·  HOUSE CAM LIVE  ·  SHOT CLOCK 30s", (left + right) / 2, bottom + 9,
    `900 13px ${SANS}`, "#9fb6e8", "center");

  ctx.fillStyle = "#e9f5fd"; ctx.fillRect(left, top, right - left, bottom - top);
  ctx.save(); ctx.beginPath(); ctx.rect(left, top, right - left, bottom - top); ctx.clip();
  for (const p of SPECKS.pts) {
    ctx.fillStyle = p.blue ? `rgba(140,190,225,${p.a})` : `rgba(255,255,255,${p.a})`;
    ctx.fillRect(p.x, p.y, p.r, p.r);
  }
  ctx.fillStyle = "rgba(47,111,178,0.10)";
  ctx.fillRect(hogX, teeY - rings[0], (teeX - rings[0]) - hogX, rings[0] * 2);
  ctx.restore();

  const ringColors = ["#2456c8", "#ffffff", "#d23b2e", "#ffffff"];
  for (let i = 0; i < rings.length; i++) {
    ctx.beginPath(); ctx.arc(teeX, teeY, rings[i], 0, Math.PI * 2);
    ctx.fillStyle = ringColors[i]; ctx.fill();
    ctx.strokeStyle = NAVY; ctx.lineWidth = i === 0 ? 3.5 : 2; ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(teeX, teeY, 5, 0, Math.PI * 2); ctx.fillStyle = "#d23b2e"; ctx.fill();

  ctx.strokeStyle = "rgba(36,60,90,0.35)"; ctx.lineWidth = 2;
  ctx.setLineDash([14, 10]); line(ctx, left + 6, teeY, right - 6, teeY);
  ctx.setLineDash([]); line(ctx, teeX, top + 6, teeX, bottom - 6);
  // Label sits left of centre so a sweeping stone's brushes and SWEEP!
  // bubble in front of the house never paint over it.
  text(ctx, "FREE GUARD ZONE", (hogX + teeX - rings[0]) / 2 - 52, teeY - rings[0] + 20,
    `900 14px ${SANS}`, "#2f5d8a", "center");

  ctx.strokeStyle = RED; ctx.lineWidth = 5;
  line(ctx, hogX, top, hogX, bottom); line(ctx, backX, top, backX, bottom);
  for (const [label, x] of [["HOG LINE", hogX - 12], ["BACK LINE", backX + 13]]) {
    ctx.save(); ctx.translate(x, teeY); ctx.rotate(-Math.PI / 2);
    text(ctx, label, 0, 0, `900 15px ${SANS}`, RED, "center"); ctx.restore();
  }
  ctx.strokeStyle = NAVY; ctx.lineWidth = 5; ctx.lineCap = "round";
  line(ctx, hackX - 16, teeY - 20, hackX + 16, teeY - 20);
  line(ctx, hackX - 16, teeY + 20, hackX + 16, teeY + 20);
  text(ctx, "HACK", hackX, teeY + 44, `900 13px ${SANS}`, "rgba(30,50,75,0.8)", "center");
  ctx.strokeStyle = NAVY; ctx.lineWidth = 3; ctx.strokeRect(left, top, right - left, bottom - top);
}

function drawGhostTrail(ctx, state) {
  if (!state.ghostTrail || state.ghostTrail.length < 2) return;
  ctx.save(); ctx.globalAlpha = 0.4; ctx.strokeStyle = CYAN; ctx.lineWidth = 3;
  ctx.setLineDash([8, 7]); ctx.lineJoin = "round"; ctx.lineCap = "round";
  polyline(ctx, state.ghostTrail); ctx.restore();
}

function drawTrail(ctx, state) {
  const pts = state.trail;
  if (!pts || pts.length < 2) return;
  ctx.save(); ctx.lineJoin = "round"; ctx.lineCap = "round";
  ctx.strokeStyle = "rgba(255,255,255,0.55)"; ctx.lineWidth = 26; polyline(ctx, pts);
  for (const side of [-12, 12]) {
    const edge = pts.map((p, i) => {
      const q = pts[Math.min(i + 1, pts.length - 1)], o = pts[Math.max(i - 1, 0)];
      const dx = q.x - o.x, dy = q.y - o.y, len = Math.hypot(dx, dy) || 1;
      return { x: p.x + (-dy / len) * side, y: p.y + (dx / len) * side };
    });
    ctx.strokeStyle = "rgba(36,86,200,0.4)"; ctx.lineWidth = 1.5; polyline(ctx, edge);
  }
  ctx.strokeStyle = "rgba(70,90,110,0.35)"; ctx.lineWidth = 2;
  let carry = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], seg = Math.hypot(b.x - a.x, b.y - a.y);
    if (!seg) continue;
    const ux = (b.x - a.x) / seg, uy = (b.y - a.y) / seg;
    for (let d = 20 - carry; d <= seg; d += 20) {
      const cx = a.x + ux * d, cy = a.y + uy * d;
      const tx = (ux - uy) / Math.SQRT2, ty = (uy + ux) / Math.SQRT2;
      line(ctx, cx - tx * 8, cy - ty * 8, cx + tx * 8, cy + ty * 8);
    }
    carry = (carry + seg) % 20;
  }
  ctx.restore();
}

function drawAim(ctx, state) {
  if (state.phase !== "aim" || !state.aimPath || state.aimPath.length < 2) return;
  const pts = state.aimPath;
  ctx.save();
  ctx.strokeStyle = RED; ctx.lineWidth = 3.5; ctx.setLineDash([12, 8]);
  ctx.lineJoin = "round"; ctx.lineCap = "round"; polyline(ctx, pts);
  ctx.setLineDash([]);
  const end = pts[pts.length - 1];
  ctx.lineWidth = 3.5;
  line(ctx, end.x - 11, end.y - 11, end.x + 11, end.y + 11);
  line(ctx, end.x - 11, end.y + 11, end.x + 11, end.y - 11);
  text(ctx, state.spin > 0 ? "CURL ↷ IN" : "CURL ↶ OUT",
    Math.max(SHEET.left + 70, Math.min(SHEET.right - 70, end.x)), end.y - 30,
    `900 16px ${SANS}`, RED, "center");
  ctx.restore();
}

// ---- stones ---------------------------------------------------------------------
export function drawStone(ctx, stone, state, ghost = false) {
  if (!stone || stone.out) return;
  drawStoneAt(ctx, stone.x, stone.y, SHEET.stoneR, stone, ghost);
  if (state && state.shotRock === stone && !ghost) {
    ctx.save();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 3.5; ctx.setLineDash([7, 5]);
    ctx.beginPath(); ctx.arc(stone.x, stone.y, SHEET.stoneR + 7, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    // Label parks above the house (never over the rings) with a leader line
    // down to the stone; x is clamped inside the sheet.
    const lw = 118, lh = 22;
    const lx = Math.max(SHEET.left + 4, Math.min(SHEET.right - lw - 4, stone.x + 34 - lw / 2));
    const ly = SHEET.teeY - SHEET.rings[0] - lh - 12;
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.setLineDash([4, 4]);
    line(ctx, lx + lw / 2, ly + lh, stone.x, stone.y - SHEET.stoneR - 8);
    ctx.setLineDash([]);
    rr(ctx, lx, ly, lw, lh, 4);
    ctx.fillStyle = NAVY; ctx.fill();
    fitText(ctx, `SHOT ROCK ${measureCm(stone)}cm`, lx + lw / 2, ly + lh / 2,
      900, 13, lw - 10, GOLD, "center");
    ctx.restore();
  }
}

function drawStoneAt(ctx, x, y, r, stone, ghost = false) {
  const team = TEAMS[stone.team];
  ctx.save();
  if (ghost) ctx.globalAlpha = 0.45;
  ctx.beginPath(); ctx.ellipse(x + 3, y + 5, r * 1.02, r * 0.82, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(20,40,60,0.28)"; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = "#ccd6df"; ctx.fill(); ctx.strokeStyle = NAVY; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, r * 0.62, 0, Math.PI * 2);
  ctx.fillStyle = team.stone; ctx.fill(); ctx.strokeStyle = team.dark; ctx.lineWidth = 2; ctx.stroke();
  const hx = Math.cos(stone.angle || 0) * r * 0.44, hy = Math.sin(stone.angle || 0) * r * 0.44;
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = Math.max(3, r * 0.28); ctx.lineCap = "round";
  line(ctx, x - hx, y - hy, x + hx, y + hy);
  ctx.beginPath(); ctx.arc(x - r * 0.42, y - r * 0.48, r * 0.16, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,0.9)"; ctx.fill();
  ctx.restore();
}

// Measure caliper: shot rock to button, on the main sheet.
function drawMeasure(ctx, state) {
  const s = state.shotRock;
  if (!s || s.out) return;
  ctx.save();
  ctx.strokeStyle = NAVY; ctx.lineWidth = 2; ctx.setLineDash([4, 4]);
  line(ctx, s.x, s.y, SHEET.teeX, SHEET.teeY);
  ctx.setLineDash([]);
  for (const [x, y] of [[s.x, s.y], [SHEET.teeX, SHEET.teeY]]) {
    ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fillStyle = GOLD; ctx.fill(); ctx.strokeStyle = NAVY; ctx.lineWidth = 1.5; ctx.stroke();
  }
  ctx.restore();
}

function drawSweeping(ctx, state) {
  const stone = state.movingStone;
  if (!state.sweeping || !stone || stone.out) return;
  const team = TEAMS[stone.team];
  ctx.save();
  for (const side of [-30, 30]) {
    const bx = stone.x + 26, by = stone.y + side;
    ctx.strokeStyle = "#3a4356"; ctx.lineWidth = 3.5; ctx.lineCap = "round";
    line(ctx, bx, by, stone.x + 8, stone.y + side * 0.35);
    rr(ctx, bx - 5, by - 16, 10, 32, 3);
    ctx.fillStyle = GOLD; ctx.fill(); ctx.strokeStyle = NAVY; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.arc(bx + 14, by, 9, 0, Math.PI * 2);
    ctx.fillStyle = team.stone; ctx.fill(); ctx.strokeStyle = team.dark; ctx.lineWidth = 2; ctx.stroke();
  }
  // Bubble rides high above the stone so it clears the FREE GUARD ZONE
  // label painted on the ice below it.
  const sweepY = Math.max(SHEET.top + 16, stone.y - 90);
  ctx.font = `900 24px ${SANS}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.lineWidth = 6; ctx.strokeStyle = NAVY;
  ctx.strokeText("SWEEP!", stone.x + 18, sweepY);
  ctx.fillStyle = GOLD; ctx.fillText("SWEEP!", stone.x + 18, sweepY);
  ctx.restore();
}

function drawImpact(ctx, state) {
  const hit = state.impact;
  if (!hit || performance.now() - hit.at >= 900) return;
  ctx.save(); ctx.strokeStyle = GOLD; ctx.lineWidth = 3.5; ctx.lineCap = "round";
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.26, len = i % 2 === 0 ? 26 : 12;
    line(ctx, hit.x + Math.cos(a) * 5, hit.y + Math.sin(a) * 5,
      hit.x + Math.cos(a) * len, hit.y + Math.sin(a) * len);
  }
  ctx.beginPath(); ctx.arc(hit.x, hit.y, 5, 0, Math.PI * 2);
  ctx.fillStyle = WHITE; ctx.fill(); ctx.strokeStyle = GOLD; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.restore();
}

// ---- right rail: HOUSE CAM, shot log, mode/skip card ---------------------------
const RAIL_X = 1026, RAIL_W = 238;

function drawHouseCam(ctx, state) {
  const x = RAIL_X, y = SHEET.top, w = RAIL_W, h = 238;
  rr(ctx, x, y, w, h, 8); ctx.fillStyle = PANEL; ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2.5; ctx.stroke();
  rr(ctx, x + 10, y + 10, 112, 24, 4); ctx.fillStyle = RED; ctx.fill();
  fitText(ctx, "◉ HOUSE CAM", x + 66, y + 23, 900, 14, 104, WHITE, "center");
  text(ctx, "ZOOM ×1.3", x + w - 12, y + 23, `700 13px ${SANS}`, CYAN, "right");

  // True magnified re-render of the house crop, clipped to the PiP window.
  const vx = x + 8, vy = y + 42, vw = w - 16, vh = h - 84;
  const scale = 1.3;
  const cx = vx + vw / 2, cy = vy + vh / 2;
  const mapX = (wx) => cx + (wx - SHEET.teeX) * scale;
  const mapY = (wy) => cy + (wy - SHEET.teeY) * scale;
  ctx.save();
  rr(ctx, vx, vy, vw, vh, 6); ctx.clip();
  ctx.fillStyle = "#eaf5fd"; ctx.fillRect(vx, vy, vw, vh);
  const ringColors = ["#2456c8", "#ffffff", "#d23b2e", "#ffffff"];
  for (let i = 0; i < SHEET.rings.length; i++) {
    ctx.beginPath(); ctx.arc(cx, cy, SHEET.rings[i] * scale, 0, Math.PI * 2);
    ctx.fillStyle = ringColors[i]; ctx.fill();
    ctx.strokeStyle = NAVY; ctx.lineWidth = 2; ctx.stroke();
  }
  ctx.strokeStyle = "rgba(36,60,90,0.4)"; ctx.lineWidth = 1.5;
  line(ctx, vx, cy, vx + vw, cy); line(ctx, cx, vy, cx, vy + vh);
  for (const s of state.stones || []) {
    if (s.out) continue;
    const px = mapX(s.x), py = mapY(s.y);
    if (px < vx - 30 || px > vx + vw + 30 || py < vy - 30 || py > vy + vh + 30) continue;
    drawStoneAt(ctx, px, py, SHEET.stoneR * scale, s);
    if (state.shotRock === s) {
      ctx.strokeStyle = GOLD; ctx.lineWidth = 3; ctx.setLineDash([6, 4]);
      ctx.beginPath(); ctx.arc(px, py, SHEET.stoneR * scale + 6, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = NAVY; ctx.lineWidth = 2; ctx.setLineDash([4, 4]);
      line(ctx, px, py, cx, cy); ctx.setLineDash([]);
    }
  }
  ctx.restore();
  rr(ctx, vx, vy, vw, vh, 6); ctx.strokeStyle = "rgba(255,255,255,0.35)"; ctx.lineWidth = 1.5; ctx.stroke();

  const s = state.shotRock;
  fitText(ctx, s ? `MEASURE ${TEAMS[s.team].short} ${measureCm(s)}cm to button` : "MEASURE — house empty",
    x + w / 2, y + h - 20, 900, 15, w - 20, s ? GOLD : "#8fa0c4", "center");
}

function drawShotLog(ctx, state) {
  const x = RAIL_X, y = SHEET.top + 248, w = RAIL_W, h = 122;
  rr(ctx, x, y, w, h, 8); ctx.fillStyle = PANEL; ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.25)"; ctx.lineWidth = 1.5; ctx.stroke();
  text(ctx, "SHOT LOG", x + 12, y + 18, `900 16px ${SANS}`, WHITE);
  fitText(ctx, `ICE: ${state.ice.name}`, x + w - 12, y + 18, 700, 12, 118, CYAN, "right");
  const rows = (state.shotLog || []).slice(0, 5);
  if (!rows.length) text(ctx, "No stones thrown yet.", x + 12, y + 46, `italic 14px ${SANS}`, "#8fa0c4");
  rows.forEach((r, i) => {
    const ry = y + 44 + i * 16;
    ctx.fillStyle = TEAMS[r.team].stone; ctx.fillRect(x + 12, ry - 6, 10, 12);
    fitText(ctx, `${TEAMS[r.team].short} ${r.call}`, x + 28, ry, 700, 13, 92, WHITE);
    fitText(ctx, r.grade, x + w - 12, ry, 700, 13, 104, GOLD, "right");
  });
}

function drawModeCard(ctx, state) {
  const x = RAIL_X, y = SHEET.top + 380, w = RAIL_W, h = SHEET.bottom - y;
  rr(ctx, x, y, w, h, 8); ctx.fillStyle = PANEL; ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.25)"; ctx.lineWidth = 1.5; ctx.stroke();
  const skip = SKIPS[state.skipIndex];
  if (state.mode === "tournament") {
    text(ctx, "TOURNAMENT LADDER", x + 12, y + 18, `900 15px ${SANS}`, GOLD);
    TOURNAMENT_ROUNDS.forEach((round, i) => {
      const ry = y + 44 + i * 24;
      const done = state.tournament.results[i];
      const current = i === state.tournament.round && !done;
      text(ctx, round.short, x + 12, ry, `900 14px ${SANS}`, current ? CYAN : "#8fa0c4");
      fitText(ctx, SKIPS[round.skipIndex].name, x + 48, ry, 700, 14, w - 48 - 62, WHITE);
      text(ctx, done ? (done === "W" ? "WON ✓" : "LOST ✕") : current ? "● LIVE" : "—",
        x + w - 12, ry, `900 13px ${SANS}`, done === "W" ? "#3ddc84" : done ? RED : CYAN, "right");
    });
  } else if (state.mode === "challenge") {
    const p = PUZZLES[state.puzzleIndex];
    fitText(ctx, `PUZZLE ${state.puzzleIndex + 1}/6 · ${p.name}`, x + 12, y + 18, 900, 14, w - 24, GOLD);
    fitText(ctx, `TARGET: ${p.target}`, x + 12, y + 42, 900, 14, w - 24, WHITE);
    let ly = y + 64;
    for (const lineStr of wrapLines(ctx, p.brief, `13px ${SANS}`, w - 24)) {
      if (ly >= y + h - 6) break;
      text(ctx, lineStr, x + 12, ly, `13px ${SANS}`, "#bcd0ff"); ly += 16;
    }
  } else {
    fitText(ctx, "RIVAL SKIP  (D to change)", x + 12, y + 18, 900, 14, w - 24, GOLD);
    fitText(ctx, skip.name, x + 12, y + 42, 900, 19, w - 24, WHITE);
    fitText(ctx, skip.title, x + 12, y + 64, 700, 13, w - 24, CYAN);
    let ly = y + 84;
    for (const lineStr of wrapLines(ctx, skip.blurb, `italic 12px ${SANS}`, w - 24)) {
      if (ly >= y + h - 6) break;
      text(ctx, lineStr, x + 12, ly, `italic 12px ${SANS}`, "#bcd0ff"); ly += 16;
    }
  }
}

// ---- mode overlay (aim preset / mode select): ladder + puzzle card over hack ---
function drawModeOverlay(ctx, state) {
  if (!state.showModeCard) return;
  const x = 64, y = 136, w = 470, h = 318;
  ctx.save();
  rr(ctx, x, y, w, h, 12); ctx.fillStyle = "rgba(10,22,51,0.94)"; ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, "TOURNAMENT LADDER", x + 22, y + 30, `900 24px ${SANS}`, WHITE);
  text(ctx, "T", x + w - 34, y + 30, `900 22px ${SANS}`, GOLD, "center");
  TOURNAMENT_ROUNDS.forEach((round, i) => {
    const ry = y + 68 + i * 34, sk = SKIPS[round.skipIndex];
    const done = state.tournament.results[i];
    rr(ctx, x + 18, ry - 15, w - 36, 30, 6);
    ctx.fillStyle = i === state.tournament.round && !done ? NAVY2 : "rgba(255,255,255,0.07)"; ctx.fill();
    // Three fixed columns — stage | name · short title | status — each
    // shrink-to-fit inside its slot so they can never collide.
    fitText(ctx, round.stage, x + 30, ry, 900, 14, 122, CYAN);
    fitText(ctx, `${sk.name} · ${sk.title.replace(/^THE /, "")}`, x + 162, ry, 700, 14, 216, WHITE);
    text(ctx, done ? (done === "W" ? "WON ✓" : "LOST ✕") : i === state.tournament.round ? "● LIVE" : "LOCKED",
      x + w - 30, ry, `900 13px ${SANS}`, done === "W" ? "#3ddc84" : done ? RED : GOLD, "right");
  });
  text(ctx, "CHALLENGE PUZZLES", x + 22, y + 188, `900 24px ${SANS}`, WHITE);
  text(ctx, "C", x + w - 34, y + 188, `900 22px ${SANS}`, GOLD, "center");
  PUZZLES.forEach((p, i) => {
    const px = x + 22 + (i % 2) * 226, py = y + 222 + Math.floor(i / 2) * 30;
    const cleared = state.clearedPuzzles && state.clearedPuzzles[i];
    text(ctx, `${i + 1}. ${p.name}`, px, py, `700 14px ${SANS}`, cleared ? "#3ddc84" : WHITE);
    text(ctx, cleared ? "✓" : p.target, px + 4, py + 15, `12px ${SANS}`, cleared ? "#3ddc84" : "#8fa0c4");
  });
  ctx.restore();
}

// ---- scorecard graphic (end settle / final) -------------------------------------
function drawScorecard(ctx, state) {
  if (state.phase !== "endBanner" && state.phase !== "over") return;
  if (!state.endScores || !state.endScores.length) return;
  const x = 64, y = 448, w = 600, h = 146;
  ctx.save();
  rr(ctx, x, y, w, h, 10); ctx.fillStyle = "rgba(10,22,51,0.95)"; ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2.5; ctx.stroke();
  text(ctx, "SCORECARD", x + 20, y + 24, `900 20px ${SANS}`, GOLD);
  const gx = x + 150, cell = 46;
  for (let e = 0; e < state.matchEnds; e++) {
    text(ctx, String(e + 1), gx + e * cell + cell / 2, y + 24, `900 15px ${SANS}`,
      e === state.end - 1 ? CYAN : "#8fa0c4", "center");
  }
  text(ctx, "TOT", gx + state.matchEnds * cell + 26, y + 24, `900 15px ${SANS}`, GOLD, "center");
  for (let t = 0; t < 2; t++) {
    const ry = y + 62 + t * 42;
    ctx.fillStyle = TEAMS[t].stone; ctx.fillRect(x + 20, ry - 14, 12, 28);
    text(ctx, TEAMS[t].short, x + 42, ry, `900 19px ${SANS}`, WHITE);
    for (let e = 0; e < state.matchEnds; e++) {
      const row = state.endScores[e];
      const val = row ? String(row[t] ?? 0) : "·";
      if (e === state.end - 1) { ctx.strokeStyle = CYAN; ctx.lineWidth = 2; ctx.strokeRect(gx + e * cell + 3, ry - 17, cell - 6, 34); }
      text(ctx, val, gx + e * cell + cell / 2, ry, `900 20px ${SANS}`,
        row && row[t] > 0 ? GOLD : "#dbe6ff", "center");
    }
    text(ctx, String(state.score[t]), gx + state.matchEnds * cell + 26, ry, `900 26px ${SANS}`, WHITE, "center");
  }
  ctx.restore();
}

// ---- lower-third call bar + weight meter -----------------------------------------
function drawLowerThird(ctx, state) {
  const y = 626;
  ctx.fillStyle = NAVY; ctx.fillRect(0, y, VIEW.w, VIEW.h - y);
  ctx.fillStyle = RED; ctx.fillRect(0, y, 10, VIEW.h - y);
  // Headline column stops 16px short of the weight meter (mx = 640).
  const headline = state.phase === "over" ? state.message : state.callLine;
  fitText(ctx, headline, 36, y + 28, 900, 27, 588, WHITE);
  if (state.phase !== "over") fitText(ctx, state.message, 36, y + 60, 400, 15, 588, "#bcd0ff");
  if (state.lastGrade) fitText(ctx, state.lastGrade, 36, y + 82, 900, 15, 588, GOLD);

  const mx = 640, mw = 380, my = y + 30, mh = 20;
  text(ctx, "WEIGHT", mx, y + 16, `900 14px ${SANS}`, CYAN);
  const zones = [["GUARD", 0.30, 0.46, "#3ddc84"], ["DRAW", 0.46, 0.62, GOLD],
    ["HIT", 0.62, 0.80, "#ff8a3d"], ["PEEL", 0.80, 1.00, RED]];
  ctx.fillStyle = "#26355e"; ctx.fillRect(mx, my, mw, mh);
  for (const [name, a, b, color] of zones) {
    ctx.fillStyle = color; ctx.fillRect(mx + a * mw, my, (b - a) * mw, mh);
    text(ctx, name, mx + ((a + b) / 2) * mw, y + 64, `900 13px ${SANS}`, WHITE, "center");
  }
  ctx.strokeStyle = WHITE; ctx.lineWidth = 2; ctx.strokeRect(mx, my, mw, mh);
  const px = mx + Math.max(0, Math.min(1, state.weight || 0)) * mw;
  ctx.fillStyle = WHITE;
  ctx.beginPath(); ctx.moveTo(px - 7, my - 9); ctx.lineTo(px + 7, my - 9); ctx.lineTo(px, my - 1);
  ctx.closePath(); ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = WHITE; line(ctx, px, my - 1, px, my + mh);

  // Right block is right-aligned to the canvas edge and shrink-to-fit, so
  // it stays inside 1280 and clear of the weight meter (ends at 1020).
  fitText(ctx, state.spin > 0 ? "CURL ↷ IN (Q/E)" : "CURL ↶ OUT (Q/E)", 1246, y + 28, 900, 17, 216, GOLD, "right");
  fitText(ctx, "1 Draw · 2 Guard · 3 Hit · 4 Peel", 1246, y + 54, 400, 13.5, 216, "#bcd0ff", "right");
  fitText(ctx, "T Tournament · C Challenge · N Match", 1246, y + 76, 900, 13, 216, CYAN, "right");
}

function drawBanner(ctx, state) {
  if (!state.banner) return;
  rr(ctx, 110, 150, 660, 104, 8);
  ctx.fillStyle = "rgba(10,22,51,0.94)"; ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = RED; ctx.fillRect(110, 150, 12, 104);
  fitText(ctx, state.banner.title, 446, 192, 900, 38, 620, WHITE, "center");
  fitText(ctx, state.banner.sub, 446, 232, 700, 19, 620, CYAN, "center");
}

export function drawScene(ctx, state) {
  ctx.fillStyle = NAVY; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  drawTopBar(ctx, state);
  drawSheet(ctx, state);
  drawGhostTrail(ctx, state);
  drawTrail(ctx, state);
  drawAim(ctx, state);
  drawMeasure(ctx, state);
  for (const stone of state.stones || []) drawStone(ctx, stone, state);
  drawSweeping(ctx, state);
  drawImpact(ctx, state);
  drawHouseCam(ctx, state);
  drawShotLog(ctx, state);
  drawModeCard(ctx, state);
  drawModeOverlay(ctx, state);
  drawScorecard(ctx, state);
  drawLowerThird(ctx, state);
  drawBanner(ctx, state);
  if (state.paused && !state.preset) {
    rr(ctx, 560, 330, 160, 44, 8); ctx.fillStyle = "rgba(10,22,51,0.9)"; ctx.fill();
    text(ctx, "❚❚ PAUSED", 640, 353, `900 20px ${SANS}`, GOLD, "center");
  }
}
