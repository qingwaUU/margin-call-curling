// ai.js — the Footnotes skip. It plans the way a skip does: name a shot (draw, guard,
// hit-and-roll, peel), then search angle/weight/spin through the real physics and keep
// the delivery whose settled sheet scores best. Difficulty is honest error, not cheating.

import { SHEET } from "./config.js";
import { simulate, scoreEnd, distToButton, inHouse, isGuard, clamp } from "./physics.js";

export const WEIGHT_MIN = 150, WEIGHT_MAX = 430; // draw weight sits near 0.54, peel near 0.9
export function weightToSpeed(w) { return WEIGHT_MIN + clamp(w, 0, 1) * (WEIGHT_MAX - WEIGHT_MIN); }
export function speedToWeight(v) { return clamp((v - WEIGHT_MIN) / (WEIGHT_MAX - WEIGHT_MIN), 0, 1); }

// How good is a settled sheet for `team`? Shot rock first, then counting stones, then
// guards in front of our own, then the opponent's stones pushed to the cheap seats.
export function rateSheet(stones, team, stonesLeft, hammerTeam) {
  const live = stones.filter((s) => !s.out);
  const mine = live.filter((s) => s.team === team);
  const theirs = live.filter((s) => s.team !== team);
  const bestMine = Math.min(999, ...mine.filter(inHouse).map(distToButton));
  const bestTheirs = Math.min(999, ...theirs.filter(inHouse).map(distToButton));
  let score = 0;
  score += (bestTheirs - bestMine) * 1.6;                       // hold shot rock
  const result = scoreEnd(stones);
  if (result.team === team) score += result.points * 90;
  if (result.team === 1 - team) score -= result.points * 105;  // giving up a steal hurts more
  for (const s of mine) {
    if (inHouse(s)) score += 34 - distToButton(s) * 0.16;
    if (isGuard(s) && bestMine < 999) score += 16;             // cover on our shot rock
  }
  for (const s of theirs) if (inHouse(s)) score -= 22 - distToButton(s) * 0.08;
  // With hammer, a blank is fine and a force is a win; without it, blanking hands it back.
  if (hammerTeam === team && result.team === -1) score += 18;
  if (stonesLeft <= 1 && hammerTeam !== team && result.team === -1) score -= 26;
  return score;
}

function candidateShots(stones, team) {
  const shots = [];
  const targets = [];
  const enemy = stones.filter((s) => !s.out && s.team !== team && (inHouse(s) || isGuard(s)));
  for (const s of enemy) targets.push({ x: s.x, y: s.y, kind: isGuard(s) ? "peel" : "hit" });
  targets.push({ x: SHEET.teeX, y: SHEET.teeY, kind: "draw" });
  targets.push({ x: SHEET.teeX - 26, y: SHEET.teeY - 44, kind: "draw" });
  targets.push({ x: SHEET.teeX - 26, y: SHEET.teeY + 44, kind: "draw" });
  targets.push({ x: SHEET.teeX - SHEET.rings[0] - 58, y: SHEET.teeY, kind: "guard" });
  targets.push({ x: SHEET.teeX - SHEET.rings[0] - 58, y: SHEET.teeY - 52, kind: "guard" });
  targets.push({ x: SHEET.teeX - SHEET.rings[0] - 58, y: SHEET.teeY + 52, kind: "guard" });
  for (const t of targets) {
    const baseAngle = Math.atan2(t.y - SHEET.teeY, t.x - SHEET.hackX);
    for (const spin of [-0.85, 0.85]) {
      for (const dAngle of [-0.028, -0.014, 0, 0.014, 0.028]) {
        for (const w of weightLadder(t.kind)) {
          shots.push({ team, angle: baseAngle + dAngle - spin * 0.030, speed: weightToSpeed(w), spin, kind: t.kind });
        }
      }
    }
  }
  return shots;
}

function weightLadder(kind) {
  if (kind === "draw") return [0.46, 0.50, 0.54, 0.58];
  if (kind === "guard") return [0.36, 0.40, 0.44];
  if (kind === "hit") return [0.64, 0.72, 0.80];
  return [0.80, 0.88, 0.96]; // peel
}

// Choose a delivery. `rng` is injectable so screenshot presets stay deterministic.
export function chooseShot(stones, team, ice, level, stonesLeft, hammerTeam, rng = Math.random) {
  let best = null, bestScore = -Infinity;
  for (const shot of candidateShots(stones, team)) {
    const settled = simulate(stones, shot, ice, (s) => s.x > SHEET.hogX && Math.abs(s.y - SHEET.teeY) > 30);
    const score = rateSheet(settled.stones, team, stonesLeft, hammerTeam) + rng() * 4;
    if (score > bestScore) { bestScore = score; best = shot; }
  }
  // Honest hands: error scales with the skip's level, applied after the plan is made.
  best.angle += (rng() * 2 - 1) * level.aimError;
  best.speed = weightToSpeed(speedToWeight(best.speed) + (rng() * 2 - 1) * level.weightError);
  return best;
}

export function callFor(kind) {
  return { draw: "Draw to the button.", guard: "Guard the front door.", hit: "Hit, and roll behind cover.", peel: "Peel the guard." }[kind] || "Draw to the button.";
}
