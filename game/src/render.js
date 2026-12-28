// render.js — draws Margin Call as a marked-up newspaper proof: parchment sheet, ink
// geometry, red-pencil aim line, graphite brush trail, and a commentary column.
// Everything is canvas shapes and system serif type; no images, no webfonts.

import { VIEW, SHEET, TEAMS, PALETTE } from "./config.js";
import { distToButton } from "./physics.js";

const SERIF = "Georgia, 'Times New Roman', serif";
const HAND = "'Segoe Print', 'Comic Sans MS', cursive";

export function drawScene(ctx, state) {
  ctx.fillStyle = PALETTE.paper;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  paperTexture(ctx);
  drawMasthead(ctx, state);
  drawSheet(ctx, state);
  drawColumn(ctx, state);
  drawBottomBar(ctx, state);
  if (state.banner) drawBanner(ctx, state.banner);
}

function paperTexture(ctx) {
  ctx.save();
  ctx.strokeStyle = "rgba(184,166,126,0.16)";
  ctx.lineWidth = 1;
  for (let y = 24; y < VIEW.h; y += 26) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(VIEW.w, y); ctx.stroke(); }
  ctx.restore();
}

function drawMasthead(ctx, state) {
  const [a, b] = TEAMS;
  ctx.fillStyle = PALETTE.ink;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.font = `900 40px ${SERIF}`;
  ctx.fillText("MARGIN CALL", 40, 40);
  ctx.font = `italic 15px ${SERIF}`;
  ctx.fillText("curling, marked up", 348, 46);
  // Score strip: end, both scores, hammer badge — readable at thumbnail size.
  ctx.textAlign = "center";
  ctx.font = `900 30px ${SERIF}`;
  ctx.fillText(`END ${state.end} / 8`, 545, 40);
  ctx.font = `900 32px ${SERIF}`;
  ctx.fillStyle = a.ink;
  ctx.fillText(`${a.name} ${state.score[0]}`, 725, 40);
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText("—", 838, 40);
  ctx.fillStyle = b.ink;
  ctx.fillText(`${state.score[1]} ${b.name}`, 985, 40);
  const hammer = TEAMS[state.hammer];
  ctx.fillStyle = hammer.stone;
  roundRect(ctx, 1108, 66, 156, 30, 4); ctx.fill();
  ctx.fillStyle = "#fff8e8";
  ctx.font = `900 16px ${SERIF}`;
  ctx.fillText(`⚒ HAMMER: ${hammer.short}`, 1186, 82);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `bold 16px ${SERIF}`;
  ctx.textAlign = "left";
  ctx.fillText(state.phase === "over" ? "FINAL EDITION" : `${TEAMS[state.turnTeam].name} TO THROW`, 40, 82);
  drawStonePips(ctx, state, 300, 82);
  ctx.strokeStyle = PALETTE.ink; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(32, 104); ctx.lineTo(1248, 104); ctx.stroke();
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(32, 109); ctx.lineTo(1248, 109); ctx.stroke();
}

function drawStonePips(ctx, state, x, y) {
  for (let team = 0; team < 2; team++) {
    for (let i = 0; i < 8; i++) {
      const px = x + team * 190 + i * 21;
      ctx.beginPath(); ctx.arc(px, y, 8, 0, Math.PI * 2);
      if (i < state.thrown[team]) { ctx.fillStyle = "rgba(36,35,33,0.18)"; ctx.fill(); }
      else { ctx.fillStyle = TEAMS[team].stone; ctx.fill(); ctx.strokeStyle = PALETTE.ink; ctx.lineWidth = 1.5; ctx.stroke(); }
    }
  }
}

function drawSheet(ctx, state) {
  const { left, right, top, bottom } = SHEET;
  // The ice is a proof sheet: pale wash, ink border, column rules.
  ctx.fillStyle = "#f8efdb";
  ctx.fillRect(left, top, right - left, bottom - top);
  ctx.strokeStyle = PALETTE.ink; ctx.lineWidth = 3;
  ctx.strokeRect(left, top, right - left, bottom - top);
  // Free guard zone shading between hog line and house.
  ctx.fillStyle = "rgba(135,148,119,0.20)";
  ctx.fillRect(SHEET.hogX, SHEET.teeY - SHEET.rings[0], SHEET.teeX - SHEET.rings[0] - SHEET.hogX, SHEET.rings[0] * 2);
  ctx.fillStyle = "#5d6b50";
  ctx.font = `bold 14px ${SERIF}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText("FREE GUARD ZONE", (SHEET.hogX + SHEET.teeX - SHEET.rings[0]) / 2, SHEET.teeY - SHEET.rings[0] - 14);
  // Centre line and tee line.
  ctx.strokeStyle = "rgba(36,35,33,0.35)"; ctx.lineWidth = 2; ctx.setLineDash([10, 8]);
  ctx.beginPath(); ctx.moveTo(left, SHEET.teeY); ctx.lineTo(right, SHEET.teeY); ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath(); ctx.moveTo(SHEET.teeX, top); ctx.lineTo(SHEET.teeX, bottom); ctx.stroke();
  // Hog line and back line in red pencil.
  ctx.strokeStyle = PALETTE.pencil; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(SHEET.hogX, top); ctx.lineTo(SHEET.hogX, bottom); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(SHEET.backX, top); ctx.lineTo(SHEET.backX, bottom); ctx.stroke();
  ctx.fillStyle = PALETTE.pencil; ctx.font = `900 16px ${SERIF}`;
  ctx.save(); ctx.translate(SHEET.hogX - 12, SHEET.teeY); ctx.rotate(-Math.PI / 2);
  ctx.fillText("HOG LINE", 0, 0); ctx.restore();
  ctx.save(); ctx.translate(SHEET.backX + 13, SHEET.teeY); ctx.rotate(-Math.PI / 2);
  ctx.fillText("BACK LINE", 0, 0); ctx.restore();
  // Hack.
  ctx.strokeStyle = PALETTE.ink; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(SHEET.hackX - 16, SHEET.teeY - 20); ctx.lineTo(SHEET.hackX + 16, SHEET.teeY - 20); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(SHEET.hackX - 16, SHEET.teeY + 20); ctx.lineTo(SHEET.hackX + 16, SHEET.teeY + 20); ctx.stroke();
  ctx.fillStyle = PALETTE.ink; ctx.font = `italic 15px ${HAND}`;
  ctx.fillText("the hack", SHEET.hackX, SHEET.teeY + 48);
  // Distance ticks along the foot of the sheet, like a ruler in the margin.
  ctx.strokeStyle = "rgba(36,35,33,0.45)"; ctx.lineWidth = 2;
  ctx.fillStyle = "rgba(36,35,33,0.6)"; ctx.font = `italic 13px ${HAND}`; ctx.textAlign = "center";
  for (let ft = 10; ft <= 40; ft += 10) {
    const tx = SHEET.hackX + ft * 15.5;
    ctx.beginPath(); ctx.moveTo(tx, bottom); ctx.lineTo(tx, bottom - 14); ctx.stroke();
    ctx.fillText(`${ft} ft`, tx, bottom - 26);
  }
  drawHouse(ctx);
  if (state.ghostTrail && state.ghostTrail.length > 1) drawTrail(ctx, state.ghostTrail, "rgba(192,57,43,0.35)", 3);
  if (state.trail && state.trail.length > 1) drawBrushTrail(ctx, state.trail);
  if (state.aimPath && state.phase === "aim") drawAimPreview(ctx, state);
  for (const stone of state.stones) if (!stone.out) drawStone(ctx, stone, state);
  if (state.phase === "aim" && state.turnTeam === 0) {
    drawStone(ctx, { team: 0, x: SHEET.hackX, y: SHEET.teeY, angle: 0 }, state, true);
  }
  if (state.sweeping && state.movingStone) drawSweepers(ctx, state.movingStone);
  annotate(ctx, state);
}

function drawHouse(ctx) {
  const fills = [PALETTE.terracotta, PALETTE.paperLight, PALETTE.mustard, PALETTE.sage];
  SHEET.rings.forEach((r, i) => {
    ctx.beginPath(); ctx.arc(SHEET.teeX, SHEET.teeY, r, 0, Math.PI * 2);
    ctx.fillStyle = fills[i]; ctx.fill();
    ctx.strokeStyle = PALETTE.ink; ctx.lineWidth = i === 0 ? 3.5 : 2; ctx.stroke();
  });
  ctx.beginPath(); ctx.arc(SHEET.teeX, SHEET.teeY, 5, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.pencil; ctx.fill();
  ctx.fillStyle = PALETTE.ink; ctx.font = `italic 16px ${HAND}`; ctx.textAlign = "center";
  ctx.fillText("the house · button at centre", SHEET.teeX, SHEET.teeY + SHEET.rings[0] + 24);
}

export function drawStone(ctx, stone, state, ghost = false) {
  const team = TEAMS[stone.team];
  ctx.save();
  if (ghost) ctx.globalAlpha = 0.92;
  ctx.beginPath(); ctx.ellipse(stone.x + 3, stone.y + 5, SHEET.stoneR, SHEET.stoneR * 0.9, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(36,35,33,0.25)"; ctx.fill();
  const body = ctx.createRadialGradient(stone.x - 6, stone.y - 7, 3, stone.x, stone.y, SHEET.stoneR);
  body.addColorStop(0, "#fdf6e3"); body.addColorStop(0.55, "#d9cdb2"); body.addColorStop(1, "#a99a7d");
  ctx.beginPath(); ctx.arc(stone.x, stone.y, SHEET.stoneR, 0, Math.PI * 2);
  ctx.fillStyle = body; ctx.fill();
  ctx.strokeStyle = PALETTE.ink; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.beginPath(); ctx.arc(stone.x, stone.y, SHEET.stoneR * 0.62, 0, Math.PI * 2);
  ctx.fillStyle = team.stone; ctx.fill();
  ctx.strokeStyle = team.dark; ctx.lineWidth = 2; ctx.stroke();
  // Handle bar, rotated by the stone's spin so rotation is visible as it curls.
  const a = stone.angle || 0;
  ctx.strokeStyle = "#fff8e8"; ctx.lineWidth = 5; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(stone.x - Math.cos(a) * 8, stone.y - Math.sin(a) * 8);
  ctx.lineTo(stone.x + Math.cos(a) * 8, stone.y + Math.sin(a) * 8);
  ctx.stroke();
  ctx.beginPath(); ctx.arc(stone.x - 5, stone.y - 6, 3.4, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,0.75)"; ctx.fill();
  ctx.restore();
  // Shot rock wears a red-pencil ring and a margin note.
  if (state && state.shotRock === stone) {
    ctx.save();
    ctx.strokeStyle = PALETTE.pencil; ctx.lineWidth = 3; ctx.setLineDash([7, 5]);
    ctx.beginPath(); ctx.arc(stone.x, stone.y, SHEET.stoneR + 7, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = PALETTE.pencil; ctx.font = `italic bold 16px ${HAND}`; ctx.textAlign = "center";
    ctx.fillText("shot rock!", stone.x, stone.y - SHEET.stoneR - 16);
    ctx.restore();
  }
}

// The brush trail: a glazed lane with graphite hatching — sweeping you can see.
function drawBrushTrail(ctx, trail) {
  ctx.save();
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.strokeStyle = "rgba(255,255,255,0.55)"; ctx.lineWidth = 30;
  pathThrough(ctx, trail); ctx.stroke();
  ctx.strokeStyle = "rgba(90,85,76,0.75)"; ctx.lineWidth = 2.4;
  for (let i = 1; i < trail.length; i++) {
    const p = trail[i - 1], q = trail[i];
    const dx = q.x - p.x, dy = q.y - p.y, len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    for (let t = 0; t < len; t += 9) {
      const cx = p.x + (dx * t) / len, cy = p.y + (dy * t) / len;
      ctx.beginPath();
      ctx.moveTo(cx - nx * 13 + dx / len * 5, cy - ny * 13 + dy / len * 5);
      ctx.lineTo(cx + nx * 13 - dx / len * 5, cy + ny * 13 - dy / len * 5);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawTrail(ctx, trail, color, width) {
  ctx.save();
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash([8, 7]); ctx.lineCap = "round";
  pathThrough(ctx, trail); ctx.stroke();
  ctx.restore();
}

function pathThrough(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
}

function drawAimPreview(ctx, state) {
  ctx.save();
  ctx.strokeStyle = PALETTE.pencil; ctx.lineWidth = 3.5; ctx.setLineDash([12, 8]); ctx.lineCap = "round";
  pathThrough(ctx, state.aimPath); ctx.stroke();
  ctx.setLineDash([]);
  const end = state.aimPath[state.aimPath.length - 1];
  ctx.strokeStyle = PALETTE.pencil; ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(end.x - 11, end.y - 11); ctx.lineTo(end.x + 11, end.y + 11);
  ctx.moveTo(end.x + 11, end.y - 11); ctx.lineTo(end.x - 11, end.y + 11);
  ctx.stroke();
  ctx.fillStyle = PALETTE.pencil; ctx.font = `italic bold 17px ${HAND}`; ctx.textAlign = "center";
  ctx.fillText(state.spin > 0 ? "curls in ↷" : "curls out ↶", end.x, end.y - 24);
  ctx.restore();
}

function drawSweepers(ctx, stone) {
  ctx.save();
  for (const side of [-1, 1]) {
    const bx = stone.x + 26, by = stone.y + side * 30;
    ctx.strokeStyle = PALETTE.ink; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(stone.x + 8, stone.y + side * 10); ctx.stroke();
    ctx.fillStyle = PALETTE.mustard;
    roundRect(ctx, bx - 5, by - 16, 10, 32, 3); ctx.fill();
    ctx.strokeStyle = PALETTE.ink; ctx.lineWidth = 2; ctx.strokeRect(bx - 5, by - 16, 10, 32);
    ctx.beginPath(); ctx.arc(bx + 16, by, 9, 0, Math.PI * 2);
    ctx.fillStyle = TEAMS[stone.team].stone; ctx.fill();
    ctx.strokeStyle = PALETTE.ink; ctx.stroke();
  }
  ctx.fillStyle = PALETTE.pencil; ctx.font = `900 24px ${SERIF}`; ctx.textAlign = "center";
  ctx.fillText("SWEEP!", stone.x + 30, stone.y - 56);
  ctx.restore();
}

function annotate(ctx, state) {
  ctx.save();
  ctx.fillStyle = "rgba(36,35,33,0.72)";
  ctx.font = `italic 15px ${HAND}`; ctx.textAlign = "left";
  ctx.fillText("sweeping straightens the line —", SHEET.left + 14, SHEET.top + 24);
  ctx.fillText("and stretches the stone. timing is everything.", SHEET.left + 14, SHEET.top + 46);
  if (state.lastGrade) {
    ctx.fillStyle = PALETTE.pencil; ctx.font = `italic bold 19px ${HAND}`; ctx.textAlign = "right";
    ctx.fillText(state.lastGrade, SHEET.right - 34, SHEET.top + 26);
  }
  ctx.restore();
}

function drawColumn(ctx, state) {
  const x = 1026, w = 238, top = SHEET.top, bottom = SHEET.bottom;
  ctx.fillStyle = PALETTE.column;
  ctx.fillRect(x, top, w, bottom - top);
  ctx.strokeStyle = PALETTE.ink; ctx.lineWidth = 2.5;
  ctx.strokeRect(x, top, w, bottom - top);
  ctx.fillStyle = PALETTE.ink; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.font = `900 21px ${SERIF}`;
  ctx.fillText("THE COLUMN", x + w / 2, top + 24);
  ctx.font = `italic 13px ${SERIF}`;
  ctx.fillText("notes from the skip's chair", x + w / 2, top + 46);
  rule(ctx, x + 12, x + w - 12, top + 60);
  // Ice card.
  ctx.textAlign = "left";
  ctx.font = `900 17px ${SERIF}`;
  ctx.fillText(`ICE: ${state.ice.name}`, x + 14, top + 82);
  ctx.font = `15px ${SERIF}`;
  wrapText(ctx, state.ice.note, x + 14, top + 104, w - 28, 19, 3);
  rule(ctx, x + 12, x + w - 12, top + 168);
  // Commentary, newest first.
  ctx.font = `15.5px ${SERIF}`;
  let y = top + 190;
  for (const line of state.commentary.slice(0, 9)) {
    y = wrapText(ctx, line, x + 14, y, w - 28, 19, 3) + 8;
    if (y > bottom - 92) break;
  }
  rule(ctx, x + 12, x + w - 12, bottom - 78);
  ctx.font = `bold 15px ${SERIF}`;
  ctx.fillText(`Rival: ${state.levelName}`, x + 14, bottom - 58);
  ctx.font = `italic 14px ${SERIF}`;
  const shot = state.shotRock
    ? `Shot rock: ${TEAMS[state.shotRock.team].name}, ${Math.round(distToButton(state.shotRock))}px from the button`
    : "Shot rock: nobody home yet";
  wrapText(ctx, shot, x + 14, bottom - 36, w - 28, 18, 2);
}

function drawBottomBar(ctx, state) {
  const y = 626;
  ctx.strokeStyle = PALETTE.ink; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(32, y); ctx.lineTo(1248, y); ctx.stroke();
  ctx.textBaseline = "middle"; ctx.textAlign = "left";
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `900 26px ${SERIF}`;
  const call = state.phase === "over" ? state.message : state.callLine;
  ctx.fillText(call || "", 40, y + 30);
  ctx.font = `italic 16px ${SERIF}`;
  ctx.fillText(state.message || "", 40, y + 62);
  // Weight meter with the four called zones printed under it.
  const mx = 620, mw = 420, my = y + 18;
  ctx.font = `bold 14px ${SERIF}`; ctx.fillText("WEIGHT", mx, my - 2);
  const zones = [["GUARD", 0.30, 0.46, PALETTE.sage], ["DRAW", 0.46, 0.62, PALETTE.mustard],
                 ["HIT", 0.62, 0.80, PALETTE.terracotta], ["PEEL", 0.80, 1.0, PALETTE.pencil]];
  for (const [name, lo, hi, color] of zones) {
    ctx.fillStyle = color;
    ctx.fillRect(mx + lo * mw, my + 10, (hi - lo) * mw, 20);
    ctx.fillStyle = PALETTE.ink; ctx.font = `bold 13px ${SERIF}`; ctx.textAlign = "center";
    ctx.fillText(name, mx + ((lo + hi) / 2) * mw, my + 44);
  }
  ctx.strokeStyle = PALETTE.ink; ctx.lineWidth = 2;
  ctx.strokeRect(mx, my + 10, mw, 20);
  const wx = mx + state.weight * mw;
  ctx.fillStyle = PALETTE.ink;
  ctx.beginPath(); ctx.moveTo(wx, my + 6); ctx.lineTo(wx - 8, my - 8); ctx.lineTo(wx + 8, my - 8); ctx.closePath(); ctx.fill();
  ctx.fillRect(wx - 2, my + 8, 4, 24);
  ctx.textAlign = "left"; ctx.font = `900 20px ${SERIF}`;
  ctx.fillText(state.spin > 0 ? "CURL ↷ in (Q/E)" : "CURL ↶ out (Q/E)", 1072, y + 30);
  ctx.font = `italic 15px ${SERIF}`;
  ctx.fillText("1 Draw · 2 Guard · 3 Hit · 4 Peel", 1072, y + 60);
}

function drawBanner(ctx, banner) {
  ctx.save();
  ctx.fillStyle = "rgba(36,35,33,0.88)";
  roundRect(ctx, 240, 300, 800, 128, 6); ctx.fill();
  ctx.strokeStyle = PALETTE.paperLight; ctx.lineWidth = 2;
  roundRect(ctx, 252, 312, 776, 104, 4); ctx.stroke();
  ctx.fillStyle = PALETTE.paperLight; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.font = `900 46px ${SERIF}`;
  ctx.fillText(banner.title, 640, 352);
  ctx.font = `italic 22px ${SERIF}`;
  ctx.fillText(banner.sub || "", 640, 396);
  ctx.restore();
}

function rule(ctx, x1, x2, y) {
  ctx.strokeStyle = PALETTE.rule; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.stroke();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
  const words = String(text).split(" ");
  let line = "", lines = 0;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, y); y += lineHeight; lines++; line = word;
      if (lines >= maxLines) return y;
    } else line = trial;
  }
  if (line) { ctx.fillText(line, x, y); y += lineHeight; }
  return y;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
