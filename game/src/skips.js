// skips.js — the three named rival skips and how their personalities bend
// shot selection. chooseShot() in ai.js plans one honest shot; a personality
// asks it for several candidate deliveries (its difficulty error makes them
// differ), simulates where each settles, and re-ranks them by temperament:
// the takeout artist pays for weight, the draw specialist pays for proximity
// to the button, the guard wall pays for a stone parked in front of the house.

import { SHEET, DIFFICULTY } from "./config.js";
import { simulate } from "./physics.js";
import { chooseShot, speedToWeight } from "./ai.js";

export const SKIPS = [
  {
    name: "MARA VOSS", title: "THE TAKEOUT ARTIST", style: "aggressive",
    levelIndex: 1, candidates: 6,
    blurb: "Hits first, asks later. Guards are just targets.",
    weights: { weight: 3.2, button: 0.4, guard: -1.6 },
  },
  {
    name: "ELIAS REN", title: "THE DRAW SPECIALIST", style: "draw",
    levelIndex: 2, candidates: 6,
    blurb: "Lives on the button. Weight like a metronome.",
    weights: { weight: -1.4, button: 3.4, guard: 0.2 },
  },
  {
    name: "SABLE OKONKWO", title: "THE GUARD WALL", style: "guard",
    levelIndex: 2, candidates: 6,
    blurb: "Builds a wall, then hides behind it all end.",
    weights: { weight: -2.0, button: 1.1, guard: 3.6 },
  },
];

function settlePoint(stones, shot, ice) {
  const path = simulate(stones, shot, ice, null).path;
  return path && path.length ? path[path.length - 1] : { x: SHEET.hackX, y: SHEET.teeY };
}

function personalityScore(skip, stones, shot, ice) {
  const end = settlePoint(stones, shot, ice);
  const w = speedToWeight(shot.speed);
  const distButton = Math.hypot(end.x - SHEET.teeX, end.y - SHEET.teeY);
  // Guard value peaks for a stone parked in the free guard zone, centre-ish.
  const inGuardLane = end.x > SHEET.hogX && end.x < SHEET.teeX - SHEET.rings[0]
    && Math.abs(end.y - SHEET.teeY) < SHEET.rings[0];
  const guardValue = inGuardLane ? 1 - Math.abs(end.y - SHEET.teeY) / SHEET.rings[0] : 0;
  const p = skip.weights;
  return p.weight * w
    + p.button * Math.max(0, 1 - distButton / (SHEET.rings[0] * 1.6))
    + p.guard * guardValue
    - (end.x > SHEET.backX ? 2.5 : 0); // nobody's personality likes through the house
}

// Pick the rival's delivery through their temperament. Same physics, same
// difficulty error as ai.js — only the choice among candidates is personal.
export function chooseSkipShot(stones, team, ice, skip, stonesLeft, hammerTeam, rng) {
  const level = DIFFICULTY[skip.levelIndex];
  let best = null;
  let bestScore = -Infinity;
  for (let i = 0; i < skip.candidates; i++) {
    const shot = chooseShot(stones, team, ice, level, stonesLeft, hammerTeam, rng);
    const score = personalityScore(skip, stones, shot, ice);
    if (score > bestScore) { bestScore = score; best = shot; }
  }
  return best;
}
