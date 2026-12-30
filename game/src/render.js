// render.js — Margin Call, second edition: real blue ice inside the proof-sheet frame.
// The newspaper masthead and column stay; the sheet itself is now proper curling ice —
// pale blue, classic blue-white-red house, a brushed glaze lane and a printed scorecard.

import { VIEW, SHEET, TEAMS, PALETTE } from "./config.js";
import { distToButton } from "./physics.js";

const SERIF = 'Georgia, "Times New Roman", serif';
const HAND = '"Segoe Print", "Bradley Hand", "Comic Sans MS", cursive';

// Deterministic ice texture: fixed-seed LCG so every frame (and screenshot) is identical.
const SPECKS = (() => {
  let seed = 20261231;
  const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const pts = [];
  for (let i = 0; i < 520; i++) {
    pts.push({
      x: SHEET.left + 4 + rnd() * (SHEET.right - SHEET.left - 8),
      y: SHEET.top + 4 + rnd() * (SHEET.bottom - SHEET.top - 8),
      r: rnd() < 0.72 ? 1 : 2,
      a: 0.25 + rnd() * 0.25,
      blue: rnd() < 0.4,
    });
  }
  const scratches = [];
  for (let i = 0; i < 14; i++) {
    const x = SHEET.left + 30 + rnd() * (SHEET.right - SHEET.left - 160);
    const y = SHEET.top + 24 + rnd() * (SHEET.bottom - SHEET.top - 48);
    scratches.push({ x, y, dx: 46 + rnd() * 84, dy: (rnd() - 0.5) * 26 });
  }
  return { pts, scratches };
})();

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}

function text(ctx, str, x, y, font, color, align = "left") {
  ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = "middle";
  ctx.fillText(str, x, y);
}

function wrapLines(ctx, str, maxW) {
  const words = String(str || "").split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(next).width > maxW && cur) { lines.push(cur); cur = w; }
    else cur = next;
  }
  if (cur) lines.push(cur);
  return lines;
}

function polyline(ctx, pts) {
  if (!pts || pts.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.stroke();
}

// ---- masthead: the newspaper identity, unchanged coordinates -----------------
function drawMasthead(ctx, state) {
  text(ctx, "MARGIN CALL", 40, 40, `900 40px ${SERIF}`, PALETTE.ink);
  text(ctx, "curling, marked up", 348, 46, `italic 15px ${HAND}`, PALETTE.pencil);
  text(ctx, `END ${state.end} / 8`, 545, 40, `900 30px ${SERIF}`, PALETTE.ink, "center");
  text(ctx, `${TEAMS[0].name} ${state.score[0]}`, 725, 40, `900 32px ${SERIF}`, TEAMS[0].ink, "center");
  text(ctx, "—", 838, 40, `900 32px ${SERIF}`, PALETTE.ink, "center");
  text(ctx, `${state.score[1]} ${TEAMS[1].name}`, 985, 40, `900 32px ${SERIF}`, TEAMS[1].ink, "center");

  const hammerTeam = TEAMS[state.hammer] || TEAMS[1];
  rr(ctx, 1108, 66, 156, 30, 4);
  ctx.fillStyle = hammerTeam.stone; ctx.fill();
  ctx.strokeStyle = PALETTE.ink; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, `⚒ HAMMER: ${hammerTeam.short}`, 1186, 82, `900 16px ${SERIF}`, "#ffffff", "center");

  const turn = state.phase === "over" ? "FINAL EDITION" : `${TEAMS[state.turnTeam].name} TO THROW`;
  text(ctx, turn, 40, 82, `bold 16px ${SERIF}`, TEAMS[state.turnTeam].ink);

  // Stone pips: eight per team, thrown ones greyed out.
  for (let t = 0; t < 2; t++) {
    for (let i = 0; i < 8; i++) {
      const x = 300 + t * 190 + i * 21, y = 82;
      ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2);
      if (i < (state.thrown[t] || 0)) {
        ctx.fillStyle = "#b9b2a4"; ctx.fill();
        ctx.strokeStyle = PALETTE.graphite; ctx.lineWidth = 1.5; ctx.stroke();
      } else {
        ctx.fillStyle = PALETTE.paperLight; ctx.fill();
        ctx.strokeStyle = TEAMS[t].stone; ctx.lineWidth = 2.5; ctx.stroke();
      }
    }
  }

  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 3; line(ctx, 32, 104, 1248, 104);
  ctx.lineWidth = 1; line(ctx, 32, 109, 1248, 109);
}

// ---- the sheet: real ice -----------------------------------------------------
function drawSheet(ctx, state) {
  const { left, right, top, bottom, hackX, hogX, teeX, teeY, backX, rings } = SHEET;

  const grad = ctx.createLinearGradient(0, top, 0, bottom);
  grad.addColorStop(0, "#eef7fd");
  grad.addColorStop(1, "#d9ebf7");
  ctx.fillStyle = grad;
  ctx.fillRect(left, top, right - left, bottom - top);

  // Pebble speckle + skate scratches, clipped to the ice.
  ctx.save();
  ctx.beginPath(); ctx.rect(left, top, right - left, bottom - top); ctx.clip();
  for (const p of SPECKS.pts) {
    ctx.fillStyle = p.blue ? `rgba(140,190,225,${p.a})` : `rgba(255,255,255,${p.a})`;
    ctx.fillRect(p.x, p.y, p.r, p.r);
  }
  ctx.strokeStyle = "rgba(255,255,255,0.18)"; ctx.lineWidth = 1.5; ctx.lineCap = "round";
  for (const s of SPECKS.scratches) line(ctx, s.x, s.y, s.x + s.dx, s.y + s.dy);

  // Free guard zone tint, hog line to the front of the house.
  ctx.fillStyle = "rgba(47,111,178,0.10)";
  ctx.fillRect(hogX, teeY - rings[0], (teeX - rings[0]) - hogX, rings[0] * 2);

  // Frost creeping in from the boards.
  const frost = (x0, y0, x1, y1) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, "rgba(255,255,255,0.55)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0) || right - left, Math.abs(y1 - y0) || bottom - top);
  };
  frost(left, top, left + 26, top);
  frost(right, top, right - 26, top);
  frost(left, top, left, top + 22);
  frost(left, bottom, left, bottom - 22);
  ctx.restore();

  // The house: classic blue / white / red / white, painted under the ice lines.
  const ringColors = ["#2f6fb2", "#ffffff", "#d23b2e", "#ffffff"];
  for (let i = 0; i < rings.length; i++) {
    ctx.beginPath(); ctx.arc(teeX, teeY, rings[i], 0, Math.PI * 2);
    ctx.fillStyle = ringColors[i]; ctx.fill();
    ctx.strokeStyle = PALETTE.ink; ctx.lineWidth = i === 0 ? 3.5 : 2; ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(teeX, teeY, 5, 0, Math.PI * 2);
  ctx.fillStyle = "#d23b2e"; ctx.fill();
  text(ctx, "the house · button at centre", teeX, teeY + rings[0] + 24,
    `italic 16px ${HAND}`, "rgba(30,50,75,0.8)", "center");

  // Centre line (dashed) and tee line (solid), under the stones.
  ctx.strokeStyle = "rgba(36,60,90,0.35)"; ctx.lineWidth = 2;
  ctx.setLineDash([14, 10]); line(ctx, left + 6, teeY, right - 6, teeY);
  ctx.setLineDash([]); line(ctx, teeX, top + 6, teeX, bottom - 6);

  ctx.font = `bold 14px ${SERIF}`;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.lineWidth = 4; ctx.strokeStyle = "rgba(238,247,253,0.85)";
  ctx.strokeText("FREE GUARD ZONE", (hogX + teeX - rings[0]) / 2, teeY - rings[0] + 20);
  ctx.fillStyle = "#2f5d8a";
  ctx.fillText("FREE GUARD ZONE", (hogX + teeX - rings[0]) / 2, teeY - rings[0] + 20);

  // Hog and back lines in red-pencil, with upright labels reading bottom-to-top.
  ctx.strokeStyle = PALETTE.pencil; ctx.lineWidth = 5;
  line(ctx, hogX, top, hogX, bottom);
  line(ctx, backX, top, backX, bottom);
  for (const [label, x] of [["HOG LINE", hogX - 12], ["BACK LINE", backX + 13]]) {
    ctx.save();
    ctx.translate(x, teeY); ctx.rotate(-Math.PI / 2);
    text(ctx, label, 0, 0, `900 16px ${SERIF}`, PALETTE.pencil, "center");
    ctx.restore();
  }

  // The hack: two foothold bars.
  ctx.strokeStyle = PALETTE.ink; ctx.lineWidth = 5; ctx.lineCap = "round";
  line(ctx, hackX - 16, teeY - 20, hackX + 16, teeY - 20);
  line(ctx, hackX - 16, teeY + 20, hackX + 16, teeY + 20);
  text(ctx, "the hack", hackX, teeY + 44, `italic 15px ${HAND}`, "rgba(30,50,75,0.8)", "center");

  // Distance ticks along the bottom boards.
  ctx.strokeStyle = "rgba(36,60,90,0.55)"; ctx.lineWidth = 2;
  for (const ft of [10, 20, 30, 40]) {
    const x = hackX + ft * 15.5;
    line(ctx, x, bottom - 10, x, bottom);
    ctx.font = `bold 12px ${SERIF}`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.lineWidth = 4; ctx.strokeStyle = "rgba(238,247,253,0.9)";
    ctx.strokeText(`${ft} ft`, x, bottom - 22);
    ctx.fillStyle = "rgba(36,60,90,0.75)";
    ctx.fillText(`${ft} ft`, x, bottom - 22);
  }

  ctx.strokeStyle = PALETTE.ink; ctx.lineWidth = 3;
  ctx.strokeRect(left, top, right - left, bottom - top);
}

// ---- trails: ghost road, brushed glaze lane, aim pencil ----------------------
function drawGhostTrail(ctx, state) {
  if (!state.ghostTrail || state.ghostTrail.length < 2) return;
  ctx.save();
  ctx.globalAlpha = 0.35;
  ctx.strokeStyle = PALETTE.pencil; ctx.lineWidth = 3; ctx.setLineDash([8, 7]);
  ctx.lineJoin = "round"; ctx.lineCap = "round";
  polyline(ctx, state.ghostTrail);
  ctx.restore();
}

function drawTrail(ctx, state) {
  const pts = state.trail;
  if (!pts || pts.length < 2) return;
  ctx.save();
  ctx.lineJoin = "round"; ctx.lineCap = "round";
  // The glaze lane the brushes melted: one clean pale band, not hatch marks.
  ctx.strokeStyle = "rgba(255,255,255,0.5)"; ctx.lineWidth = 26;
  polyline(ctx, pts);
  // Lane edges, offset along the path normal.
  for (const side of [-12, 12]) {
    const edge = pts.map((p, i) => {
      const q = pts[Math.min(i + 1, pts.length - 1)];
      const o = pts[Math.max(i - 1, 0)];
      const dx = q.x - o.x, dy = q.y - o.y;
      const len = Math.hypot(dx, dy) || 1;
      return { x: p.x + (-dy / len) * side, y: p.y + (dx / len) * side };
    });
    ctx.strokeStyle = "rgba(47,111,178,0.35)"; ctx.lineWidth = 1.5;
    polyline(ctx, edge);
  }
  // Short diagonal brush strokes across the lane, roughly every 20px of travel.
  ctx.strokeStyle = "rgba(70,90,110,0.35)"; ctx.lineWidth = 2;
  let carry = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    const seg = Math.hypot(b.x - a.x, b.y - a.y);
    if (seg === 0) continue;
    const ux = (b.x - a.x) / seg, uy = (b.y - a.y) / seg;
    for (let d = 20 - carry; d <= seg; d += 20) {
      const cx = a.x + ux * d, cy = a.y + uy * d;
      const px = -uy, py = ux; // normal
      const tx = (ux + px) / Math.SQRT2, ty = (uy + py) / Math.SQRT2; // 45° stroke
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
  ctx.strokeStyle = PALETTE.pencil; ctx.lineWidth = 3.5; ctx.setLineDash([12, 8]);
  ctx.lineJoin = "round"; ctx.lineCap = "round";
  polyline(ctx, pts);
  ctx.setLineDash([]);
  const end = pts[pts.length - 1];
  ctx.lineWidth = 3.5;
  line(ctx, end.x - 11, end.y - 11, end.x + 11, end.y + 11);
  line(ctx, end.x - 11, end.y + 11, end.x + 11, end.y - 11);
  const label = state.spin > 0 ? "curls in ↷" : "curls out ↶";
  const lx = Math.max(SHEET.left + 70, Math.min(SHEET.right - 70, end.x));
  ctx.font = `italic bold 17px ${HAND}`;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.lineWidth = 4; ctx.strokeStyle = "rgba(255,248,232,0.85)";
  ctx.strokeText(label, lx, end.y - 30);
  ctx.fillStyle = PALETTE.pencil;
  ctx.fillText(label, lx, end.y - 30);
  ctx.restore();
}

// ---- stones ------------------------------------------------------------------
export function drawStone(ctx, stone, state, ghost = false) {
  if (!stone || stone.out) return;
  const r = SHEET.stoneR;
  const team = TEAMS[stone.team];
  ctx.save();
  if (ghost) ctx.globalAlpha = 0.45;

  // Soft shadow on the ice.
  ctx.beginPath();
  ctx.ellipse(stone.x + 3, stone.y + 5, r * 1.02, r * 0.82, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(20,40,60,0.28)"; ctx.fill();

  // Granite body.
  const g = ctx.createRadialGradient(stone.x - r * 0.35, stone.y - r * 0.4, r * 0.15, stone.x, stone.y, r);
  g.addColorStop(0, "#f4f6f8");
  g.addColorStop(0.62, "#c9d2da");
  g.addColorStop(1, "#8d9aa6");
  ctx.beginPath(); ctx.arc(stone.x, stone.y, r, 0, Math.PI * 2);
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = PALETTE.ink; ctx.lineWidth = 2.5; ctx.stroke();

  // Team-coloured running band inside.
  ctx.beginPath(); ctx.arc(stone.x, stone.y, r * 0.62, 0, Math.PI * 2);
  ctx.fillStyle = team.stone; ctx.fill();
  ctx.strokeStyle = team.dark; ctx.lineWidth = 2; ctx.stroke();

  // The handle, turned by the stone's angle.
  const hx = Math.cos(stone.angle || 0) * 8, hy = Math.sin(stone.angle || 0) * 8;
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 5; ctx.lineCap = "round";
  line(ctx, stone.x - hx, stone.y - hy, stone.x + hx, stone.y + hy);
  ctx.strokeStyle = "rgba(36,35,33,0.35)"; ctx.lineWidth = 1.2;
  line(ctx, stone.x - hx, stone.y - hy + 3, stone.x + hx, stone.y + hy + 3);

  // Specular kiss on the granite.
  ctx.beginPath(); ctx.arc(stone.x - r * 0.42, stone.y - r * 0.48, 3, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,0.9)"; ctx.fill();
  ctx.restore();

  // Shot rock gets the editor's red ring and a marginal note, clear of the button.
  if (state && state.shotRock === stone && !ghost) {
    ctx.save();
    ctx.strokeStyle = PALETTE.pencil; ctx.lineWidth = 3; ctx.setLineDash([7, 5]);
    ctx.beginPath(); ctx.arc(stone.x, stone.y, r + 7, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    const lx = stone.x - 34, ly = stone.y - r - 20;
    ctx.strokeStyle = "rgba(192,57,43,0.75)"; ctx.lineWidth = 1.5;
    line(ctx, lx + 6, ly + 6, stone.x - r * 0.55, stone.y - r * 0.72);
    ctx.font = `italic bold 15px ${HAND}`;
    ctx.textAlign = "right"; ctx.textBaseline = "middle";
    ctx.lineWidth = 4; ctx.strokeStyle = "rgba(255,248,232,0.85)";
    ctx.strokeText("shot rock!", lx, ly);
    ctx.fillStyle = PALETTE.pencil;
    ctx.fillText("shot rock!", lx, ly);
    ctx.restore();
  }
}

function drawSweeping(ctx, state) {
  const stone = state.movingStone;
  if (!state.sweeping || !stone || stone.out) return;
  const team = TEAMS[stone.team];
  ctx.save();
  for (const side of [-30, 30]) {
    const bx = stone.x + 26, by = stone.y + side;
    // Brush handle reaching back toward the stone.
    ctx.strokeStyle = PALETTE.graphite; ctx.lineWidth = 3.5; ctx.lineCap = "round";
    line(ctx, bx, by, stone.x + 8, stone.y + side * 0.35);
    // Brush head.
    rr(ctx, bx - 5, by - 16, 10, 32, 3);
    ctx.fillStyle = PALETTE.mustard; ctx.fill();
    ctx.strokeStyle = PALETTE.ink; ctx.lineWidth = 2; ctx.stroke();
    // Team bobble beside the head.
    ctx.beginPath(); ctx.arc(bx + 14, by, 9, 0, Math.PI * 2);
    ctx.fillStyle = team.stone; ctx.fill();
    ctx.strokeStyle = team.dark; ctx.lineWidth = 2; ctx.stroke();
  }
  ctx.font = `900 22px ${SERIF}`;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.lineWidth = 5; ctx.strokeStyle = "rgba(255,248,232,0.9)";
  ctx.strokeText("SWEEP!", stone.x + 30, stone.y - 58);
  ctx.fillStyle = PALETTE.pencil;
  ctx.fillText("SWEEP!", stone.x + 30, stone.y - 58);
  ctx.restore();
}

function drawImpact(ctx, state) {
  const hit = state.impact;
  if (!hit || performance.now() - hit.at >= 900) return;
  ctx.save();
  ctx.strokeStyle = "#e2b34b"; ctx.lineWidth = 3; ctx.lineCap = "round";
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.26;
    const len = i % 2 === 0 ? 22 : 10;
    line(ctx,
      hit.x + Math.cos(a) * 5, hit.y + Math.sin(a) * 5,
      hit.x + Math.cos(a) * len, hit.y + Math.sin(a) * len);
  }
  ctx.beginPath(); ctx.arc(hit.x, hit.y, 4, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff"; ctx.fill();
  ctx.strokeStyle = "#e2b34b"; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.restore();
}

function drawAnnotate(ctx, state) {
  const inkBlue = "rgba(30,50,75,0.75)";
  text(ctx, "sweeping straightens the line —", SHEET.left + 14, SHEET.top + 24,
    `italic 15px ${HAND}`, inkBlue);
  text(ctx, "and stretches the stone. timing is everything.", SHEET.left + 14, SHEET.top + 46,
    `italic 15px ${HAND}`, inkBlue);
  if (state.lastGrade) {
    text(ctx, state.lastGrade, SHEET.right - 34, SHEET.top + 26,
      `italic bold 19px ${HAND}`, PALETTE.pencil, "right");
  }
}

// ---- the column: ice report, scorecard, commentary ---------------------------
function drawColumn(ctx, state) {
  const x = 1026, w = 238, top = SHEET.top, bottom = SHEET.bottom;
  const ix = x + 14, iw = w - 28;
  ctx.fillStyle = PALETTE.column;
  ctx.fillRect(x, top, w, bottom - top);
  ctx.strokeStyle = PALETTE.ink; ctx.lineWidth = 2.5;
  ctx.strokeRect(x, top, w, bottom - top);

  text(ctx, "THE COLUMN", x + w / 2, top + 24, `900 21px ${SERIF}`, PALETTE.ink, "center");
  text(ctx, "notes from the skip's chair", x + w / 2, top + 46,
    `italic 13px ${SERIF}`, PALETTE.graphite, "center");
  ctx.strokeStyle = PALETTE.rule; ctx.lineWidth = 1.5;
  line(ctx, ix, top + 60, ix + iw, top + 60);

  text(ctx, `ICE: ${state.ice.name}`, ix, top + 82, `900 17px ${SERIF}`, PALETTE.ink);
  ctx.font = `15px ${SERIF}`;
  wrapLines(ctx, state.ice.note, iw).slice(0, 3).forEach((ln, i) => {
    text(ctx, ln, ix, top + 104 + i * 19, `15px ${SERIF}`, PALETTE.graphite);
  });
  ctx.strokeStyle = PALETTE.rule;
  line(ctx, ix, top + 168, ix + iw, top + 168);

  // End-by-end scorecard, set like a results table.
  text(ctx, "SCORECARD", ix, top + 188, `bold 14px ${SERIF}`, PALETTE.ink);
  const cellW = 20, gridX = ix + 38;
  const scores = state.endScores || [];
  for (let t = 0; t < 2; t++) {
    const y = top + 212 + t * 24;
    text(ctx, TEAMS[t].short, ix, y, `bold 13px ${SERIF}`, TEAMS[t].ink);
    for (let e = 0; e < 8; e++) {
      const cx = gridX + e * cellW;
      const played = scores[e] !== undefined && scores[e] !== null;
      const val = played ? String(scores[e][t] ?? 0) : "·";
      const isCurrent = e === state.end - 1;
      if (isCurrent) {
        ctx.strokeStyle = PALETTE.pencil; ctx.lineWidth = 1.8;
        ctx.strokeRect(cx + 1, y - 10, cellW - 2, 20);
      }
      text(ctx, val, cx + cellW / 2, y,
        `${played && scores[e][t] > 0 ? "bold " : ""}13px ${SERIF}`,
        played ? PALETTE.ink : PALETTE.graphite, "center");
    }
    text(ctx, String(state.score[t]), gridX + 8 * cellW + 14, y,
      `900 15px ${SERIF}`, TEAMS[t].ink, "center");
  }
  ctx.strokeStyle = PALETTE.rule; ctx.lineWidth = 1.5;
  line(ctx, ix, top + 258, ix + iw, top + 258);

  // Commentary, newest first, clipped to the space above the footer rule.
  ctx.font = `15.5px ${SERIF}`;
  let cy = top + 278;
  const maxY = bottom - 92;
  for (const item of (state.commentary || []).slice(0, 6)) {
    for (const ln of wrapLines(ctx, `• ${item}`, iw)) {
      if (cy > maxY) break;
      text(ctx, ln, ix, cy, `15.5px ${SERIF}`, PALETTE.ink);
      cy += 17;
    }
    if (cy > maxY) break;
  }

  ctx.strokeStyle = PALETTE.rule;
  line(ctx, ix, bottom - 78, ix + iw, bottom - 78);
  text(ctx, `Rival: ${state.levelName}`, ix, bottom - 58, `bold 15px ${SERIF}`, PALETTE.ink);
  const shotLine = state.shotRock
    ? `Shot rock: ${TEAMS[state.shotRock.team].name}, ${Math.round(distToButton(state.shotRock))}px from the button`
    : "Shot rock: nobody home yet";
  ctx.font = `italic 14px ${SERIF}`;
  wrapLines(ctx, shotLine, iw).slice(0, 2).forEach((ln, i) => {
    text(ctx, ln, ix, bottom - 36 + i * 17, `italic 14px ${SERIF}`, PALETTE.graphite);
  });
}

// ---- bottom bar: call line and the weight meter ------------------------------
function drawBottom(ctx, state) {
  const y = 626;
  ctx.strokeStyle = PALETTE.ink; ctx.lineWidth = 2;
  line(ctx, 32, y, 1248, y);

  const headline = state.phase === "over" ? state.message : state.callLine;
  text(ctx, headline, 40, y + 30, `900 26px ${SERIF}`, PALETTE.ink);
  if (state.phase !== "over") {
    text(ctx, state.message, 40, y + 62, `italic 16px ${SERIF}`, PALETTE.graphite);
  }

  const mx = 620, mw = 420, my = y + 28, mh = 20;
  text(ctx, "WEIGHT", mx, y + 16, `bold 14px ${SERIF}`, PALETTE.ink);
  const zones = [
    ["GUARD", 0.30, 0.46, PALETTE.sage],
    ["DRAW", 0.46, 0.62, PALETTE.mustard],
    ["HIT", 0.62, 0.80, PALETTE.terracotta],
    ["PEEL", 0.80, 1.00, PALETTE.pencil],
  ];
  ctx.fillStyle = PALETTE.paperLight;
  ctx.fillRect(mx, my, mw, mh);
  for (const [name, a, b, color] of zones) {
    ctx.fillStyle = color;
    ctx.fillRect(mx + a * mw, my, (b - a) * mw, mh);
    text(ctx, name, mx + ((a + b) / 2) * mw, y + 62, `bold 13px ${SERIF}`, PALETTE.ink, "center");
  }
  ctx.strokeStyle = PALETTE.ink; ctx.lineWidth = 2;
  ctx.strokeRect(mx, my, mw, mh);

  const px = mx + Math.max(0, Math.min(1, state.weight || 0)) * mw;
  ctx.fillStyle = PALETTE.ink;
  ctx.beginPath();
  ctx.moveTo(px - 7, my - 9); ctx.lineTo(px + 7, my - 9); ctx.lineTo(px, my - 1);
  ctx.closePath(); ctx.fill();
  ctx.lineWidth = 2.5;
  line(ctx, px, my - 1, px, my + mh);

  const curl = state.spin > 0 ? "CURL ↷ in (Q/E)" : "CURL ↶ out (Q/E)";
  text(ctx, curl, 1072, y + 30, `900 20px ${SERIF}`, PALETTE.pencil);
  text(ctx, "1 Draw · 2 Guard · 3 Hit · 4 Peel", 1072, y + 60,
    `italic 15px ${SERIF}`, PALETTE.graphite);
}

// ---- banner: parked top-left so the house stays visible ----------------------
function drawBanner(ctx, state) {
  if (!state.banner) return;
  rr(ctx, 120, 150, 640, 104, 6);
  ctx.fillStyle = "rgba(36,35,33,0.90)"; ctx.fill();
  rr(ctx, 132, 162, 616, 80, 4);
  ctx.strokeStyle = PALETTE.paperLight; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, state.banner.title, 440, 192, `900 40px ${SERIF}`, PALETTE.paperLight, "center");
  text(ctx, state.banner.sub, 440, 232, `italic 20px ${SERIF}`, PALETTE.paperLight, "center");
}

export function drawScene(ctx, state) {
  // Proof-sheet paper with faint ruled lines.
  ctx.fillStyle = PALETTE.paper;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.strokeStyle = "rgba(184,166,126,0.28)"; ctx.lineWidth = 1;
  for (let y = 24; y < VIEW.h; y += 24) line(ctx, 0, y, VIEW.w, y);

  drawMasthead(ctx, state);
  drawSheet(ctx, state);
  drawGhostTrail(ctx, state);
  drawTrail(ctx, state);
  drawAim(ctx, state);
  for (const stone of state.stones || []) drawStone(ctx, stone, state);
  drawSweeping(ctx, state);
  drawImpact(ctx, state);
  drawAnnotate(ctx, state);
  drawColumn(ctx, state);
  drawBottom(ctx, state);
  drawBanner(ctx, state);
}
