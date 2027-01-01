// main.js — Broom & Board match flow: three modes (match, tournament ladder,
// challenge puzzles), named rival skips, a 30-second shot clock, a shot log,
// hammer/blank ends, the free-guard rule, sweeping, and screenshot presets.

import { SHEET, TEAMS, MATCH, ICE_CARDS, SHOT_CALLS, DIFFICULTY } from "./config.js";
import { makeStone, stepStones, anyMoving, pullHogged, scoreEnd, simulate, distToButton, inHouse, isGuard, clamp } from "./physics.js";
import { callFor, weightToSpeed } from "./ai.js";
import { SKIPS, chooseSkipShot } from "./skips.js";
import { MODES, TOURNAMENT_ROUNDS, PUZZLES, puzzleStones, judgePuzzle } from "./modes.js";
import { drawScene, measureCm } from "./render.js";
import { ensureAudio, setMuted, clack, setRumble, swish, bell } from "./audio.js";

const canvas = document.getElementById("sheet");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(location.search);
const SHOT_CLOCK_SECONDS = 30;

function mulberry(seed) {
  let t = seed >>> 0;
  return () => { t += 0x6d2b79f5; let r = Math.imul(t ^ (t >>> 15), 1 | r); r ^= r + Math.imul(r ^ (t >>> 7), 61 | r); return ((r ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const rng = mulberry(Number(params.get("seed") || 7));

const state = {
  stones: [], end: 1, score: [0, 0], hammer: 1, turnTeam: 0, thrown: [0, 0],
  phase: "aim", aimAngle: 0, weight: 0.52, spin: 0.85, charging: false, chargeDir: 1,
  callLine: "Draw to the button.", message: "Mouse aims. Hold SPACE to charge weight, release to throw.",
  ice: ICE_CARDS[4], commentary: [], banner: null, trail: [], ghostTrail: null,
  sweeping: false, movingStone: null, shotRock: null, lastGrade: "",
  levelIndex: 2, levelName: DIFFICULTY[2].name, paused: false, aimPath: null, endScores: [], impact: null,
  aiTimer: 0, settleTimer: 0, snapshot: null, lastTrail: [], sweepSoundAt: 0,
  mode: "match", matchEnds: MODES.match.ends, skipIndex: 1,
  tournament: { round: 0, results: [] }, puzzleIndex: 0, clearedPuzzles: [],
  shotLog: [], shotClock: SHOT_CLOCK_SECONDS, currentCall: "DRAW",
  showModeCard: false, preset: false,
};

function note(line) { state.commentary.unshift(line); state.commentary = state.commentary.slice(0, 12); }
function skip() { return SKIPS[state.skipIndex]; }

function logShot(team, call, grade) {
  state.shotLog.unshift({ team, call: String(call).toUpperCase(), grade });
  state.shotLog = state.shotLog.slice(0, 12);
}

function weightZone(w) {
  if (w < 0.46) return "GUARD";
  if (w < 0.62) return "DRAW";
  if (w < 0.80) return "HIT";
  return "PEEL";
}

function resetClock() { state.shotClock = SHOT_CLOCK_SECONDS; }

function startEnd(first) {
  state.stones = [];
  state.thrown = [0, 0];
  state.trail = []; state.ghostTrail = null; state.shotRock = null; state.lastGrade = "";
  state.ice = ICE_CARDS[Math.floor(rng() * ICE_CARDS.length)];
  state.turnTeam = 1 - state.hammer;
  state.phase = "aim";
  resetClock();
  state.banner = first ? null : { title: `END ${state.end}`, sub: `${TEAMS[state.hammer].name} hold the hammer · ${state.ice.name}` };
  if (state.banner) setTimeout(() => { state.banner = null; }, 2400);
  note(`End ${state.end}: ${state.ice.name.toLowerCase()}. ${TEAMS[state.hammer].name} hold the hammer.`);
  maybeAiTurn();
}

function resetMatchFields() {
  state.end = 1; state.score = [0, 0]; state.hammer = 1;
  state.commentary = []; state.endScores = []; state.impact = null;
  state.shotLog = []; state.showModeCard = false; state.banner = null;
  state.callLine = "Draw to the button.";
}

function newMatch() {
  state.mode = "match";
  state.matchEnds = MODES.match.ends;
  resetMatchFields();
  note(`Match play vs ${skip().name}, ${skip().title.toLowerCase()}.`);
  startEnd(true);
}

function startTournament() {
  state.mode = "tournament";
  state.matchEnds = MODES.tournament.ends;
  state.tournament = { round: 0, results: [] };
  startTournamentRound();
}

function startTournamentRound() {
  const round = TOURNAMENT_ROUNDS[state.tournament.round];
  state.skipIndex = round.skipIndex;
  state.levelIndex = skip().levelIndex;
  state.levelName = DIFFICULTY[state.levelIndex].name;
  resetMatchFields();
  note(`${round.stage}: ${skip().name}. ${skip().blurb}`);
  startEnd(true);
  state.banner = { title: round.stage, sub: `You vs ${skip().name} — ${skip().title} · win to advance` };
  setTimeout(() => { state.banner = null; }, 2600);
}

function startChallenge(index = state.puzzleIndex) {
  state.mode = "challenge";
  state.matchEnds = MODES.challenge.ends;
  state.puzzleIndex = ((index % PUZZLES.length) + PUZZLES.length) % PUZZLES.length;
  const puzzle = PUZZLES[state.puzzleIndex];
  resetMatchFields();
  state.end = 1;
  state.hammer = puzzle.hammer;
  state.thrown = puzzle.thrown.slice();
  state.turnTeam = 0;
  state.ice = ICE_CARDS[puzzle.iceIndex];
  state.stones = puzzleStones(puzzle, makeStone);
  state.trail = []; state.ghostTrail = null; state.lastGrade = "";
  state.phase = "aim";
  resetClock();
  updateShotRock();
  state.callLine = `${puzzle.name} — TARGET: ${puzzle.target.toUpperCase()}`;
  state.message = puzzle.brief;
  note(`Puzzle ${state.puzzleIndex + 1}: ${puzzle.name}. Target: ${puzzle.target}.`);
  refreshAimPath();
}

function currentShot() {
  return { team: state.turnTeam, angle: state.aimAngle, speed: weightToSpeed(state.weight), spin: state.spin };
}

function refreshAimPath() {
  if (state.phase !== "aim" || state.turnTeam !== 0) { state.aimPath = null; return; }
  state.aimPath = simulate(state.stones, currentShot(), state.ice, null).path;
}

function throwStone(shot, callLabel) {
  state.snapshot = state.stones.map((s) => ({ ...s }));
  state.currentCall = callLabel || weightZone(state.weight);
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
  state.showModeCard = false;
}

function settleShot() {
  const stone = state.movingStone;
  setRumble(0);
  state.sweeping = false;
  state.lastTrail = state.trail.slice();
  const hogged = stone && pullHogged(stone);
  const totalThrown = state.thrown[0] + state.thrown[1];
  if (state.snapshot && totalThrown <= MATCH.freeGuardStones && stone) {
    const removedGuard = state.snapshot.some((before) =>
      before.team !== stone.team && isGuard(before) &&
      state.stones.some((now) => now.team === before.team && now.out &&
        Math.hypot(now.x - before.x, now.y - before.y) > 4));
    if (removedGuard) {
      state.stones = state.snapshot;
      note("Free guard zone! The guard is restored and the shooter is pulled.");
      state.lastGrade = "FGZ — shooter pulled";
      logShot(stone.team, state.currentCall, "FGZ ✕");
      updateShotRock();
      return nextTurn();
    }
  }
  updateShotRock();
  if (hogged) {
    note(`${TEAMS[stone.team].name} stone dies short of the hog line. Pulled.`);
    logShot(stone.team, state.currentCall, "HOGGED");
    if (stone.team === 0) state.lastGrade = "hogged — pulled";
  } else if (stone.team === 0) {
    gradePlayerShot(stone);
    logShot(0, state.currentCall, state.lastGrade.replace(/^.*?— /, "").toUpperCase().slice(0, 14) || "THROWN");
  } else {
    note(describeStone(stone));
    logShot(1, state.currentCall, stone.out ? "THROUGH" : inHouse(stone) ? `${measureCm(stone)}cm` : isGuard(stone) ? "GUARD" : "OPEN");
  }
  nextTurn();
}

function describeStone(stone) {
  if (stone.out) return `${skip().name} runs through. Nothing doing.`;
  if (inHouse(stone)) return `${skip().name} sits ${measureCm(stone)}cm from the button.`;
  if (isGuard(stone)) return `${skip().name} posts a guard at the front door.`;
  return `${skip().name}'s stone comes to rest in the open.`;
}

function gradePlayerShot(stone) {
  if (stone.out) { state.lastGrade = "through the house"; return; }
  const d = distToButton(stone);
  if (d < 26) state.lastGrade = "ON THE BUTTON!";
  else if (state.shotRock === stone) state.lastGrade = `shot rock — ${measureCm(stone)}cm`;
  else if (isGuard(stone)) state.lastGrade = "guard posted";
  else if (inHouse(stone)) state.lastGrade = `counting — ${measureCm(stone)}cm`;
  else state.lastGrade = "in the open";
  note(`Redlines: ${state.lastGrade.toLowerCase()}.`);
}

function updateShotRock() {
  const live = state.stones.filter(inHouse).sort((a, b) => distToButton(a) - distToButton(b));
  state.shotRock = live[0] || null;
}

function nextTurn() {
  state.movingStone = null;
  if (state.thrown[0] >= MATCH.stonesPerEnd && state.thrown[1] >= MATCH.stonesPerEnd) return finishEnd();
  state.turnTeam = 1 - state.turnTeam;
  // A team with no stones left (challenge endgames) is skipped, never re-armed.
  if (state.thrown[state.turnTeam] >= MATCH.stonesPerEnd) state.turnTeam = 1 - state.turnTeam;
  state.phase = "aim";
  resetClock();
  if (state.turnTeam === 0) {
    const stonesLeft = MATCH.stonesPerEnd - state.thrown[0];
    state.callLine = stonesLeft === 1 && state.hammer === 0 ? "HAMMER STONE — make it count."
      : state.mode === "challenge" ? `${PUZZLES[state.puzzleIndex].name} — TARGET: ${PUZZLES[state.puzzleIndex].target.toUpperCase()}`
      : "Your call, skip.";
    state.message = "1 Draw · 2 Guard · 3 Hit+Roll · 4 Peel — or aim freehand. Shot clock is running.";
  }
  maybeAiTurn();
}

// Shot clock expired: the stone is forfeited (counted thrown, never delivered).
function clockExpired() {
  const team = state.turnTeam;
  state.thrown[team]++;
  state.charging = false;
  logShot(team, "CLOCK", "FORFEIT");
  note(`${TEAMS[team].name} run out of shot clock — stone forfeited.`);
  state.lastGrade = team === 0 ? "shot clock — stone forfeited" : state.lastGrade;
  bell([220]);
  nextTurn(); // flips away from the team that just forfeited
}

function finishEnd() {
  const result = scoreEnd(state.stones);
  const row = [0, 0]; if (result.team >= 0) row[result.team] = result.points;
  state.endScores[state.end - 1] = row;
  if (state.mode === "challenge") return finishPuzzle(result);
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
      sub: `${TEAMS[0].name} ${state.score[0]} — ${state.score[1]} ${TEAMS[1].name}`,
    };
    state.hammer = 1 - result.team;
  }
  state.phase = "endBanner";
  setTimeout(() => {
    state.banner = null;
    if (state.end >= state.matchEnds && state.score[0] !== state.score[1]) return finishMatch();
    state.end++;
    if (state.end > state.matchEnds) note("Level at the last — extra end, winner takes it.");
    startEnd(false);
  }, 3200);
}

function finishPuzzle(result) {
  const puzzle = PUZZLES[state.puzzleIndex];
  const { passed, verdict } = judgePuzzle(puzzle, state.stones, result);
  if (passed) state.clearedPuzzles[state.puzzleIndex] = true;
  state.phase = "over";
  state.banner = { title: passed ? `${puzzle.name} — CLEARED ✓` : `${puzzle.name} — MISSED ✕`, sub: verdict };
  state.message = passed
    ? (state.clearedPuzzles.filter(Boolean).length >= PUZZLES.length
      ? "All six puzzles cleared. Press C to run them again, T for the ladder, N for a match."
      : "Press C for the next puzzle.")
    : "Press C to retry this puzzle.";
  state.callLine = verdict;
  bell(passed ? [523, 659, 784, 1047] : [330, 262]);
  note(verdict);
}

function finishMatch() {
  const playerWon = state.score[0] > state.score[1];
  const winner = playerWon ? TEAMS[0] : TEAMS[1];
  state.phase = "over";
  if (state.mode === "tournament") {
    const round = TOURNAMENT_ROUNDS[state.tournament.round];
    state.tournament.results[state.tournament.round] = playerWon ? "W" : "L";
    if (!playerWon) {
      state.banner = { title: `OUT IN THE ${round.stage}`, sub: `${skip().name} wins ${state.score[1]}–${state.score[0]}. Press T to enter again.` };
      state.message = "Tournament over. Press T to re-enter, C for puzzles, N for a match.";
    } else if (state.tournament.round >= TOURNAMENT_ROUNDS.length - 1) {
      state.banner = { title: "🏆 CHAMPION!", sub: `You beat all three skips. Final ${state.score[0]}–${state.score[1]} vs ${skip().name}.` };
      state.message = "Champion. Press T to defend the title, C for puzzles, N for a match.";
    } else {
      state.tournament.round++;
      const next = TOURNAMENT_ROUNDS[state.tournament.round];
      state.banner = { title: `THROUGH TO THE ${next.stage}!`, sub: `Next: ${SKIPS[next.skipIndex].name} — ${SKIPS[next.skipIndex].title}. Press T when ready.` };
      state.message = `Press T to play the ${next.stage.toLowerCase()}.`;
      // T from here continues the ladder instead of restarting it.
      state.tournament.awaitingNext = true;
    }
    bell(playerWon ? [523, 659, 784, 1047] : [330, 262]);
    return;
  }
  state.banner = { title: `${winner.name} WIN ${Math.max(...state.score)}–${Math.min(...state.score)}`, sub: "Press N for a new match · T tournament · C challenge." };
  state.message = "Press N for a new match.";
  bell([523, 659, 784, 1047]);
}

function maybeAiTurn() {
  if (state.turnTeam !== 1 || state.phase !== "aim") return;
  state.callLine = `${skip().name} is reading the sheet…`;
  state.aiTimer = 1.0;
}

function aiThrow() {
  const stonesLeft = MATCH.stonesPerEnd - state.thrown[1];
  const shot = chooseSkipShot(state.stones, 1, state.ice, skip(), stonesLeft, state.hammer, rng);
  state.callLine = `${skip().name} calls: ${callFor(shot.kind)}`;
  throwStone(shot, String(shot.kind || "SHOT").toUpperCase());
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
    throwStone(currentShot(), weightZone(state.weight));
  }
}

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  ensureAudio();
  if (key === " ") { event.preventDefault(); if (!event.repeat) pressDown(); }
  else if (key === "arrowleft" || key === "a") state.aimAngle = clamp(state.aimAngle - 0.006, -0.34, 0.34);
  else if (key === "arrowright" || key === "arrowup" || key === "arrowdown")
    state.aimAngle = clamp(state.aimAngle + (key === "arrowup" ? -0.006 : 0.006), -0.34, 0.34);
  else if (key === "q" || key === "e") state.spin = -state.spin;
  else if (key === "p") togglePause();
  else if (key === "m") toggleMute();
  else if (key === "n") newMatch();
  else if (key === "t") tournamentKey();
  else if (key === "c") challengeKey();
  else if (key === "r") replay();
  else if (key === "d") cycleSkip();
  else {
    const call = SHOT_CALLS.find((c) => c.key === key);
    if (call && state.phase === "aim" && state.turnTeam === 0) applyCall(call);
  }
});
window.addEventListener("keyup", (event) => { if (event.key === " ") pressUp(); });

function tournamentKey() {
  if (state.mode === "tournament" && state.tournament.awaitingNext) {
    state.tournament.awaitingNext = false;
    startTournamentRound();
  } else startTournament();
}
function challengeKey() {
  if (state.mode === "challenge" && state.phase === "over" && state.clearedPuzzles[state.puzzleIndex]) {
    startChallenge(state.puzzleIndex + 1);
  } else if (state.mode === "challenge" && state.phase !== "over") {
    startChallenge(state.puzzleIndex + 1); // skip to the next puzzle card
  } else startChallenge(state.mode === "challenge" ? state.puzzleIndex : 0);
}

function applyCall(call) {
  state.weight = call.weight;
  state.callLine = call.line;
  const targetY = SHEET.teeY - state.spin * 58;
  state.aimAngle = Math.atan2(targetY - SHEET.teeY, SHEET.teeX - SHEET.hackX);
  state.message = `${call.name} called. Hold SPACE to charge to the ${call.name} zone, release to throw.`;
}

function replay() {
  if (!state.lastTrail.length) return;
  state.ghostTrail = state.lastTrail;
  note("Replay: the cyan dashed line is the last stone's road.");
  setTimeout(() => { state.ghostTrail = null; }, 3600);
}
function togglePause() { state.paused = !state.paused; document.getElementById("pauseBtn").textContent = state.paused ? "Resume" : "Pause"; }
let muted = false;
function toggleMute() { muted = setMuted(!muted); document.getElementById("muteBtn").textContent = muted ? "Sound off" : "Sound on"; }
function cycleSkip() {
  if (state.mode === "tournament") { note("Tournament skips are fixed by the ladder."); return; }
  state.skipIndex = (state.skipIndex + 1) % SKIPS.length;
  state.levelIndex = skip().levelIndex;
  state.levelName = DIFFICULTY[state.levelIndex].name;
  note(`Rival skip: ${skip().name}, ${skip().title.toLowerCase()}.`);
  state.message = `${skip().name} — ${skip().blurb}`;
}

const sweepBtn = document.getElementById("sweepBtn");
sweepBtn.addEventListener("mousedown", () => { ensureAudio(); holdInput = true; sweepBtn.classList.add("held"); });
window.addEventListener("mouseup", () => sweepBtn.classList.remove("held"));
document.getElementById("replayBtn").addEventListener("click", replay);
document.getElementById("pauseBtn").addEventListener("click", togglePause);
document.getElementById("muteBtn").addEventListener("click", toggleMute);
document.getElementById("newBtn").addEventListener("click", newMatch);
document.getElementById("tournamentBtn").addEventListener("click", tournamentKey);
document.getElementById("challengeBtn").addEventListener("click", challengeKey);

// ---- screenshot presets: real game states, frozen for the camera ----------
function presetStone(team, x, y, angle = 0.6) {
  const s = makeStone(team, x, y); s.angle = angle; state.stones.push(s); return s;
}
const PRESET_LOG = [
  { team: 0, call: "DRAW", grade: "SHOT ROCK 35cm" },
  { team: 1, call: "HIT", grade: "THROUGH" },
  { team: 0, call: "GUARD", grade: "GUARD POSTED" },
  { team: 1, call: "DRAW", grade: "71cm" },
  { team: 0, call: "HIT", grade: "COUNTING" },
];
function loadPreset(name) {
  state.paused = true;
  state.preset = true;
  state.mode = "match"; state.matchEnds = MODES.match.ends;
  state.end = 6; state.score = [4, 3]; state.hammer = 1; state.ice = ICE_CARDS[3];
  state.endScores = [[2, 0], [0, 1], [1, 0], [0, 2], [1, 0]];
  state.impact = null; state.skipIndex = 1;
  state.levelIndex = skip().levelIndex; state.levelName = DIFFICULTY[state.levelIndex].name;
  state.shotLog = PRESET_LOG.slice();
  state.shotClock = 18;
  state.commentary = ["End 6: keen edge. Gold Rush hold the hammer."];
  presetStone(0, SHEET.teeX - 18, SHEET.teeY + 14, 0.4);
  presetStone(1, SHEET.teeX + 34, SHEET.teeY - 30, 1.2);
  presetStone(0, SHEET.teeX + 58, SHEET.teeY + 44, 2.1);
  presetStone(1, SHEET.teeX - 66, SHEET.teeY - 52, 0.9);
  presetStone(0, SHEET.teeX - SHEET.rings[0] - 56, SHEET.teeY - 6, 1.7);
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
    state.weight = 0.68; state.lastGrade = "shot rock — 35cm";
    if (name === "takeout") {
      moving.x = SHEET.teeX - 100; moving.y = SHEET.teeY - 34;
      state.impact = { x: SHEET.teeX - 82, y: SHEET.teeY - 44, at: performance.now() };
      state.trail = [];
      for (let i = 0; i <= 20; i++) { const t = i / 20; state.trail.push({ x: 300 + t * 468, y: SHEET.teeY - 6 - Math.sin(t * 2.2) * 34 }); }
      state.callLine = "TAKEOUT — GRANITE ON GRANITE!";
      state.message = "Hit weight, nose on: the shooter rolls, the rival stone leaves. Measure on the house cam.";
      state.weight = 0.74; state.shotClock = 24;
      state.shotLog = [{ team: 1, call: "GUARD", grade: "GUARD" }, ...PRESET_LOG.slice(0, 4)];
    }
  } else if (name === "aim") {
    // Tournament ladder + puzzle card over a real aiming sheet.
    state.mode = "tournament"; state.matchEnds = MODES.tournament.ends;
    state.tournament = { round: 1, results: ["W"] };
    state.skipIndex = 1; state.end = 2; state.score = [2, 1];
    state.clearedPuzzles = [true, true];
    state.showModeCard = true;
    state.thrown = [3, 3]; state.turnTeam = 0; state.phase = "aim";
    state.stones[4].y += 84;
    state.weight = 0.60; state.spin = 0.85; state.shotClock = 21;
    state.aimAngle = Math.atan2(-state.spin * 58, SHEET.teeX - SHEET.hackX);
    state.callLine = "SEMI-FINAL vs ELIAS REN — draw to the button.";
    state.message = "T tournament ladder · C challenge puzzles · N match — aim line is live underneath.";
    refreshAimPath();
  } else if (name === "end") {
    state.thrown = [8, 8]; state.turnTeam = 1; state.phase = "endBanner";
    presetStone(0, SHEET.teeX - 44, SHEET.teeY - 12, 0.5);
    presetStone(0, SHEET.teeX + 16, SHEET.teeY + 66, 1.9);
    updateShotRock();
    state.banner = { title: "END 6 — REDLINES STEAL 2", sub: "Redlines 6 — 3 Gold Rush · hammer changes hands" };
    state.score = [6, 3]; state.endScores = [[2, 0], [0, 1], [1, 0], [0, 2], [1, 0], [2, 0]];
    state.callLine = "Steal of two — measure confirms shot rock.";
    state.message = "Only the team holding shot rock scores — one per stone inside the rival's best.";
    state.shotClock = 30;
    state.shotLog = [{ team: 0, call: "DRAW", grade: "SHOT ROCK 35cm" }, ...PRESET_LOG.slice(0, 4)];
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
    state.shotClock -= dt;
    if (state.shotClock <= 0) { clockExpired(); return; }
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
