// main.js — Margin Call match flow: ends, hammer, called shots, free-guard rule,
// player delivery (aim, charge, sweep), the AI skip's turn, scoring and shot presets.

import { SHEET, TEAMS, MATCH, ICE_CARDS, SHOT_CALLS, DIFFICULTY } from "./config.js";
import { makeStone, stepStones, anyMoving, pullHogged, scoreEnd, simulate, distToButton, inHouse, isGuard, clamp } from "./physics.js";
import { chooseShot, callFor, weightToSpeed } from "./ai.js";
import { drawScene } from "./render.js";
import { ensureAudio, setMuted, clack, setRumble, swish, bell } from "./audio.js";

const canvas = document.getElementById("sheet");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(location.search);

function mulberry(seed) {
  let t = seed >>> 0;
  return () => { t += 0x6d2b79f5; let r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; };
}
const rng = mulberry(Number(params.get("seed") || 7));

const state = {
  stones: [], end: 1, score: [0, 0], hammer: 1, turnTeam: 0, thrown: [0, 0],
  phase: "aim", aimAngle: 0, weight: 0.52, spin: 0.85, charging: false, chargeDir: 1,
  callLine: "Draw to the button.", message: "Mouse aims. Hold SPACE to charge weight, release to throw. D changes rival.",
  ice: ICE_CARDS[4], commentary: [], banner: null, trail: [], ghostTrail: null,
  sweeping: false, movingStone: null, shotRock: null, lastGrade: "",
  levelIndex: 1, levelName: DIFFICULTY[1].name, paused: false, aimPath: null, endScores: [], impact: null,
  aiTimer: 0, settleTimer: 0, snapshot: null, lastTrail: [], sweepSoundAt: 0,
};

function note(line) { state.commentary.unshift(line); state.commentary = state.commentary.slice(0, 12); }

function startEnd(first) {
  state.stones = [];
  state.thrown = [0, 0];
  state.trail = []; state.ghostTrail = null; state.shotRock = null; state.lastGrade = "";
  state.ice = ICE_CARDS[Math.floor(rng() * ICE_CARDS.length)];
  state.turnTeam = 1 - state.hammer; // hammer throws last, so the other skip opens
  state.phase = "aim";
  state.banner = first ? null : { title: `END ${state.end}`, sub: `${TEAMS[state.hammer].name} hold the hammer · ${state.ice.name}` };
  if (state.banner) setTimeout(() => { state.banner = null; }, 2400);
  note(`End ${state.end}: ${state.ice.name.toLowerCase()}. ${TEAMS[state.hammer].name} hold the hammer.`);
  maybeAiTurn();
}

function newMatch() {
  state.end = 1; state.score = [0, 0]; state.hammer = 1; state.commentary = []; state.endScores = []; state.impact = null;
  state.callLine = "Draw to the button.";
  note("First edition. Redlines to throw, Footnotes hold the hammer.");
  startEnd(true);
}

function currentShot() {
  return { team: state.turnTeam, angle: state.aimAngle, speed: weightToSpeed(state.weight), spin: state.spin };
}

function refreshAimPath() {
  if (state.phase !== "aim" || state.turnTeam !== 0) { state.aimPath = null; return; }
  state.aimPath = simulate(state.stones, currentShot(), state.ice, null).path;
}

function throwStone(shot) {
  state.snapshot = state.stones.map((s) => ({ ...s }));
  const stone = makeStone(shot.team, SHEET.hackX, SHEET.teeY);
  stone.vx = Math.cos(shot.angle) * shot.speed;
  stone.vy = Math.sin(shot.angle) * shot.speed;
  stone.spin = shot.spin;
  stone.moving = true;
  state.stones.push(stone);
  state.movingStone = stone;
  state.thrown[shot.team]++;
  state.trail = [];
  state.phase = "slide";
  state.aimPath = null;
}

function settleShot() {
  const stone = state.movingStone;
  setRumble(0);
  state.sweeping = false;
  state.lastTrail = state.trail.slice();
  const hogged = stone && pullHogged(stone);
  // Free guard zone: before the fifth stone, removing an opponent guard restores the
  // sheet and the shooter's stone is pulled. The rule that makes guards worth playing.
  const totalThrown = state.thrown[0] + state.thrown[1];
  if (state.snapshot && totalThrown <= MATCH.freeGuardStones) {
    const removedGuard = state.snapshot.some((before) =>
      before.team !== stone.team && isGuard(before) &&
      state.stones.some((now) => now.team === before.team && now.out &&
        Math.hypot(now.x - before.x, now.y - before.y) > 4));
    if (removedGuard) {
      state.stones = state.snapshot;
      note("Free guard zone! The guard is restored and the shooter is pulled.");
      state.lastGrade = "rulebook says no ✎";
      return nextTurn();
    }
  }
  if (hogged) note(`${TEAMS[stone.team].name} stone dies short of the hog line. Pulled.`);
  updateShotRock();
  if (stone.team === 0) gradePlayerShot(stone);
  else note(describeStone(stone));
  nextTurn();
}

function describeStone(stone) {
  if (stone.out) return "Footnotes stone runs through. Nothing doing.";
  const d = Math.round(distToButton(stone));
  if (inHouse(stone)) return `Footnotes sit ${d}px from the button.`;
  if (isGuard(stone)) return "Footnotes post a guard at the front door.";
  return "Footnotes stone comes to rest in the open.";
}

function gradePlayerShot(stone) {
  if (stone.out) { state.lastGrade = "through the house ✎"; return; }
  const d = distToButton(stone);
  if (d < 26) state.lastGrade = "ON THE BUTTON! ✎";
  else if (state.shotRock === stone) state.lastGrade = "shot rock — lovely ✎";
  else if (isGuard(stone)) state.lastGrade = "guard posted ✎";
  else if (inHouse(stone)) state.lastGrade = "counting, for now ✎";
  else state.lastGrade = "in the open ✎";
  note(`Redlines: ${state.lastGrade.replace(" ✎", "").toLowerCase()}.`);
}

function updateShotRock() {
  const live = state.stones.filter(inHouse).sort((a, b) => distToButton(a) - distToButton(b));
  state.shotRock = live[0] || null;
}

function nextTurn() {
  state.movingStone = null;
  if (state.thrown[0] >= MATCH.stonesPerEnd && state.thrown[1] >= MATCH.stonesPerEnd) return finishEnd();
  state.turnTeam = 1 - state.turnTeam;
  state.phase = "aim";
  if (state.turnTeam === 0) {
    const stonesLeft = MATCH.stonesPerEnd - state.thrown[0];
    state.callLine = stonesLeft === 1 && state.hammer === 0 ? "HAMMER STONE — make it count." : "Your call, skip.";
    state.message = "1 Draw · 2 Guard · 3 Hit+Roll · 4 Peel — or aim freehand.";
  }
  maybeAiTurn();
}

function finishEnd() {
  const result = scoreEnd(state.stones);
  const row = [0, 0]; if (result.team >= 0) row[result.team] = result.points;
  state.endScores[state.end - 1] = row;
  if (result.team === -1) {
    note(`End ${state.end} blanked. Hammer stays with ${TEAMS[state.hammer].name}.`);
    bell([392]);
    state.banner = { title: `END ${state.end} — BLANK`, sub: `${TEAMS[state.hammer].name} keep the hammer` };
  } else {
    state.score[result.team] += result.points;
    const steal = result.team !== state.hammer;
    note(`${TEAMS[result.team].name} ${steal ? "steal" : "score"} ${result.points} in end ${state.end}.`);
    bell(steal ? [523, 659, 784] : [440, 587]);
    state.banner = {
      title: `END ${state.end} — ${TEAMS[result.team].name} ${steal ? "STEAL" : "SCORE"} ${result.points}`,
      sub: `Redlines ${state.score[0]} — ${state.score[1]} Footnotes`,
    };
    state.hammer = 1 - result.team;
  }
  state.phase = "endBanner";
  setTimeout(() => {
    state.banner = null;
    if (state.end >= MATCH.ends && state.score[0] !== state.score[1]) return finishMatch();
    state.end++;
    if (state.end > MATCH.ends) note("Level after eight. Extra end — winner takes the edition.");
    startEnd(false);
  }, 3200);
}

function finishMatch() {
  state.phase = "over";
  const winner = state.score[0] > state.score[1] ? TEAMS[0] : TEAMS[1];
  state.banner = { title: `${winner.name} WIN ${Math.max(...state.score)}–${Math.min(...state.score)}`, sub: "Stop the presses. Press N for a new match." };
  state.message = "Press N for a new match.";
  bell([523, 659, 784, 1047]);
}

function maybeAiTurn() {
  if (state.turnTeam !== 1 || state.phase !== "aim") return;
  state.callLine = "Footnotes skip is reading the sheet…";
  state.aiTimer = 1.0;
}

function aiThrow() {
  const level = DIFFICULTY[state.levelIndex];
  const stonesLeft = MATCH.stonesPerEnd - state.thrown[1];
  const shot = chooseShot(state.stones, 1, state.ice, level, stonesLeft, state.hammer, rng);
  state.callLine = `Footnotes call: ${callFor(shot.kind)}`;
  throwStone(shot);
}

// ---- input ---------------------------------------------------------------
let holdInput = false;
function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return { x: (event.clientX - rect.left) * (canvas.width / rect.width), y: (event.clientY - rect.top) * (canvas.height / rect.height) };
}
canvas.addEventListener("mousemove", (event) => {
  if (state.phase !== "aim" || state.turnTeam !== 0) return;
  const p = canvasPoint(event);
  state.aimAngle = clamp(Math.atan2(p.y - SHEET.teeY, Math.max(60, p.x - SHEET.hackX)), -0.34, 0.34);
});
canvas.addEventListener("mousedown", () => { ensureAudio(); pressDown(); });
window.addEventListener("mouseup", () => pressUp());
canvas.addEventListener("touchstart", (e) => { e.preventDefault(); ensureAudio(); pressDown(); }, { passive: false });
canvas.addEventListener("touchend", (e) => { e.preventDefault(); pressUp(); }, { passive: false });

function pressDown() {
  holdInput = true;
  if (state.phase === "aim" && state.turnTeam === 0) {
    state.charging = true; state.chargeDir = 1; state.weight = 0.24;
  }
}
function pressUp() {
  holdInput = false;
  if (state.charging && state.phase === "aim" && state.turnTeam === 0) {
    state.charging = false;
    throwStone(currentShot());
  }
}

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  ensureAudio();
  if (key === " ") { event.preventDefault(); if (!event.repeat) pressDown(); }
  else if (key === "arrowleft" || key === "a") state.aimAngle = clamp(state.aimAngle - 0.006, -0.34, 0.34);
  else if (key === "arrowright") state.aimAngle = clamp(state.aimAngle + 0.006, -0.34, 0.34);
  else if (key === "arrowup") state.aimAngle = clamp(state.aimAngle - 0.006, -0.34, 0.34);
  else if (key === "arrowdown") state.aimAngle = clamp(state.aimAngle + 0.006, -0.34, 0.34);
  else if (key === "q" || key === "e") state.spin = -state.spin;
  else if (key === "p") togglePause();
  else if (key === "m") toggleMute();
  else if (key === "n") newMatch();
  else if (key === "r") replay();
  else if (key === "d") cycleLevel();
  else {
    const call = SHOT_CALLS.find((c) => c.key === key);
    if (call && state.phase === "aim" && state.turnTeam === 0) applyCall(call);
  }
});
window.addEventListener("keyup", (event) => { if (event.key === " ") pressUp(); });

function applyCall(call) {
  state.weight = call.weight;
  state.callLine = call.line;
  // Aim off the button against the curl, the way a skip holds the broom.
  const targetY = SHEET.teeY - state.spin * 58;
  state.aimAngle = Math.atan2(targetY - SHEET.teeY, SHEET.teeX - SHEET.hackX);
  state.message = `${call.name} called. Hold SPACE to charge to the ${call.name} zone, release to throw.`;
}

function replay() {
  if (!state.lastTrail.length) return;
  state.ghostTrail = state.lastTrail;
  note("Replay: the red dashed line is the last stone's road.");
  setTimeout(() => { state.ghostTrail = null; }, 3600);
}
function togglePause() { state.paused = !state.paused; document.getElementById("pauseBtn").textContent = state.paused ? "Resume" : "Pause"; }
let muted = false;
function toggleMute() { muted = setMuted(!muted); document.getElementById("muteBtn").textContent = muted ? "Sound off" : "Sound on"; }
function cycleLevel() {
  state.levelIndex = (state.levelIndex + 1) % DIFFICULTY.length;
  state.levelName = DIFFICULTY[state.levelIndex].name;
  note(`Rival skip changed: ${state.levelName.toLowerCase()}.`);
}

const sweepBtn = document.getElementById("sweepBtn");
sweepBtn.addEventListener("mousedown", () => { ensureAudio(); holdInput = true; sweepBtn.classList.add("held"); });
window.addEventListener("mouseup", () => sweepBtn.classList.remove("held"));
document.getElementById("replayBtn").addEventListener("click", replay);
document.getElementById("pauseBtn").addEventListener("click", togglePause);
document.getElementById("muteBtn").addEventListener("click", toggleMute);
document.getElementById("newBtn").addEventListener("click", newMatch);

// ---- screenshot presets: real game states, frozen for the camera ----------
function presetStone(team, x, y, angle = 0.6) {
  const s = makeStone(team, x, y); s.angle = angle; state.stones.push(s); return s;
}
function loadPreset(name) {
  state.paused = true;
  state.end = 6; state.score = [4, 3]; state.hammer = 1; state.ice = ICE_CARDS[3]; state.endScores = [[2,0],[0,1],[1,0],[0,2],[1,0]]; state.impact = null;
  state.levelName = DIFFICULTY[1].name;
  state.commentary = [
    "End 6: keen edge. Footnotes hold the hammer.",
    "Redlines sit shot rock behind a centre guard.",
    "Footnotes peeled the corner guard last stone.",
    "The column smells a steal brewing.",
  ];
  presetStone(0, SHEET.teeX - 18, SHEET.teeY + 14, 0.4);
  presetStone(1, SHEET.teeX + 34, SHEET.teeY - 30, 1.2);
  presetStone(0, SHEET.teeX + 58, SHEET.teeY + 44, 2.1);
  presetStone(1, SHEET.teeX - 66, SHEET.teeY - 52, 0.9);
  presetStone(0, SHEET.teeX - SHEET.rings[0] - 56, SHEET.teeY - 6, 1.7); // centre guard
  presetStone(1, SHEET.teeX - SHEET.rings[0] - 96, SHEET.teeY + 74, 0.2);
  presetStone(0, SHEET.teeX + 92, SHEET.teeY - 70, 2.8);
  presetStone(1, SHEET.teeX - 112, SHEET.teeY + 96, 1.4);
  updateShotRock();
  if (name === "cover" || name === "takeout") {
    state.thrown = [6, 5]; state.turnTeam = 0; state.phase = "slide";
    const moving = presetStone(0, 612, SHEET.teeY - 58, 0.8);
    moving.moving = true; moving.vx = 150; moving.vy = 26; moving.spin = 0.85;
    state.movingStone = moving; state.sweeping = true;
    state.trail = [];
    for (let i = 0; i <= 26; i++) {
      const t = i / 26;
      state.trail.push({ x: 150 + t * 462, y: SHEET.teeY - 2 - Math.sin(t * 1.9) * 56 });
    }
    state.callLine = name === "cover" ? "SWEEP HARD — BEND IT IN!" : "HIT + ROLL — THROUGH THE PORT!";
    state.message = "Hold while sliding to sweep: the brush straightens the line and stretches the stone.";
    state.weight = 0.68; state.lastGrade = "shot rock — lovely ✎";
    if (name === "takeout") {
      moving.x = SHEET.teeX - 100; moving.y = SHEET.teeY - 34;
      state.impact = { x: SHEET.teeX - 82, y: SHEET.teeY - 44, at: performance.now() };
      state.trail = [];
      for (let i = 0; i <= 20; i++) { const t = i / 20; state.trail.push({ x: 300 + t * 468, y: SHEET.teeY - 6 - Math.sin(t * 2.2) * 34 }); }
      state.callLine = "TAKEOUT — GRANITE ON GRANITE!";
      state.message = "Hit weight, nose on: the shooter rolls, the Footnotes stone leaves.";
      state.weight = 0.74;
    }
  } else if (name === "aim") {
    state.thrown = [3, 3]; state.turnTeam = 0; state.phase = "aim";
    state.stones[4].y += 84; // corner guard: the draw lane to the button stays open
    state.weight = 0.60; state.spin = 0.85;
    state.aimAngle = Math.atan2(-state.spin * 58, SHEET.teeX - SHEET.hackX);
    state.callLine = "Draw to the button.";
    state.message = "Red pencil shows the road. Q/E flips the curl; hold SPACE to charge weight.";
    refreshAimPath();
  } else if (name === "end") {
    state.thrown = [8, 8]; state.turnTeam = 1; state.phase = "endBanner";
    presetStone(0, SHEET.teeX - 44, SHEET.teeY - 12, 0.5);
    presetStone(0, SHEET.teeX + 16, SHEET.teeY + 66, 1.9);
    updateShotRock();
    state.banner = { title: "END 6 — REDLINES STEAL 2", sub: "Redlines 6 — 3 Footnotes · hammer changes hands" };
    state.score = [6, 3]; state.endScores = [[2,0],[0,1],[1,0],[0,2],[1,0],[2,0]];
    state.callLine = "Steal of two. The column approves.";
    state.message = "Only the team holding shot rock scores — one per stone inside the rival's best.";
  }
}

// ---- main loop -------------------------------------------------------------
let last = performance.now(), aimTick = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!state.paused) update(dt);
  drawScene(ctx, state);
  requestAnimationFrame(frame);
}

function update(dt) {
  if (state.charging) {
    state.weight += state.chargeDir * dt * 0.85;
    if (state.weight >= 1) { state.weight = 1; state.chargeDir = -1; }
    if (state.weight <= 0.2) { state.weight = 0.2; state.chargeDir = 1; }
  }
  if (state.phase === "aim") {
    if (state.turnTeam === 1 && state.aiTimer > 0) {
      state.aiTimer -= dt;
      if (state.aiTimer <= 0) aiThrow();
    }
    if (++aimTick % 3 === 0) refreshAimPath();
  }
  if (state.phase === "slide") {
    const stone = state.movingStone;
    const aiSweep = stone && stone.team === 1 && stone.x > 520 && Math.hypot(stone.vx, stone.vy) < 210;
    state.sweeping = Boolean(stone && stone.moving && ((stone.team === 0 && holdInput) || aiSweep));
    if (state.sweeping && stone) {
      const lastPoint = state.trail[state.trail.length - 1];
      if (!lastPoint || Math.hypot(stone.x - lastPoint.x, stone.y - lastPoint.y) > 12) {
        state.trail.push({ x: stone.x, y: stone.y });
      }
      if (performance.now() - state.sweepSoundAt > 260) { swish(); state.sweepSoundAt = performance.now(); }
    }
    const steps = Math.max(1, Math.round(dt / (1 / 240)));
    for (let i = 0; i < steps; i++) {
      stepStones(state.stones, dt / steps, state.ice, state.sweeping, (strength, a, b) => { clack(strength); if (strength > 0.22 && a && b) state.impact = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, at: performance.now() }; });
    }
    if (stone) setRumble(Math.min(1, Math.hypot(stone.vx, stone.vy) / 420));
    if (!anyMoving(state.stones)) {
      state.settleTimer += dt;
      if (state.settleTimer > 0.55) { state.settleTimer = 0; settleShot(); }
    } else state.settleTimer = 0;
  }
}

const shot = params.get("shot");
if (shot) loadPreset(shot); else newMatch();
refreshAimPath();
requestAnimationFrame(frame);
