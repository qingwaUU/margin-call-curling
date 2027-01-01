// modes.js — the three ways to play Broom & Board.
// Match: a full eight-end game. Tournament: a three-round ladder (quarter-final,
// semi-final, final) against the three named skips, four ends a round, win to
// advance and lose to go home. Challenge: six set-piece endgames, each with a
// stated target that is judged for real when the last stone settles.

import { SHEET } from "./config.js";
import { scoreEnd, distToButton, inHouse, isGuard } from "./physics.js";

export const MODES = {
  match: { key: "N", name: "MATCH", ends: 8, blurb: "Eight ends, hammer and all." },
  tournament: { key: "T", name: "TOURNAMENT", ends: 4, blurb: "QF, SF, Final — win or go home." },
  challenge: { key: "C", name: "CHALLENGE", ends: 1, blurb: "Six set-piece endgames, judged live." },
};

export const TOURNAMENT_ROUNDS = [
  { stage: "QUARTER-FINAL", short: "QF", skipIndex: 0 },
  { stage: "SEMI-FINAL", short: "SF", skipIndex: 1 },
  { stage: "FINAL", short: "F", skipIndex: 2 },
];

// Puzzle stones are placed relative to the button: dx/dy in px, team 0 is you.
// thrown[] is set so the remaining stones are exactly the endgame on the card:
// [6,7] leaves you the hammer stone, [7,7] gives the rival last rock,
// [7,8] is one stone, yours, with everything on it.
export const PUZZLES = [
  {
    name: "DRAW FOR TWO", target: "Score 2 or more", kind: "score", need: 2,
    thrown: [6, 7], hammer: 0, iceIndex: 4,
    brief: "You count one behind their corner guard. Draw a second in with the hammer.",
    stones: [
      { team: 0, dx: -30, dy: 26 }, { team: 1, dx: 46, dy: -40 },
      { team: 1, dx: -168, dy: 78 }, { team: 0, dx: 88, dy: 62 },
    ],
  },
  {
    name: "STEAL ONE", target: "Steal 1 without hammer", kind: "steal", need: 1,
    thrown: [7, 7], hammer: 1, iceIndex: 0,
    brief: "They hold hammer and shot rock is buried. Freeze to it or bury yours deeper.",
    stones: [
      { team: 1, dx: -16, dy: -12 }, { team: 0, dx: 52, dy: 38 },
      { team: 0, dx: -150, dy: -30 }, { team: 1, dx: -196, dy: 54 },
    ],
  },
  {
    name: "BLANK THE END", target: "Blank it — nobody scores", kind: "blank", need: 0,
    thrown: [6, 7], hammer: 0, iceIndex: 1,
    brief: "Their lone counter keeps your hammer alive if it leaves. Hit it and roll out.",
    stones: [
      { team: 1, dx: 22, dy: 18 }, { team: 0, dx: -176, dy: -64 },
      { team: 1, dx: 128, dy: -102 },
    ],
  },
  {
    name: "PEEL & SIT", target: "Peel the guard, sit shot rock", kind: "peelSit", need: 1,
    thrown: [7, 8], hammer: 0, iceIndex: 3,
    brief: "One stone. Their centre guard hides shot rock: peel it and stay counting.",
    stones: [
      { team: 1, dx: -172, dy: 0 }, { team: 1, dx: -24, dy: 20 },
      { team: 0, dx: 58, dy: -46 },
    ],
  },
  {
    name: "COME AROUND", target: "Sit shot behind their guard", kind: "behindGuard", need: 1,
    thrown: [6, 7], hammer: 0, iceIndex: 3,
    brief: "The centre guard is theirs and staying. Curl around it and hide on the button.",
    stones: [
      { team: 1, dx: -170, dy: -6 }, { team: 1, dx: 40, dy: 34 },
      { team: 0, dx: 76, dy: -58 },
    ],
  },
  {
    name: "HAMMER FOR THREE", target: "Score 3 with the hammer", kind: "score", need: 3,
    thrown: [6, 7], hammer: 0, iceIndex: 4,
    brief: "You count two, theirs is second shot. Remove it or draw inside for three.",
    stones: [
      { team: 0, dx: -34, dy: -20 }, { team: 0, dx: 44, dy: 52 },
      { team: 1, dx: 18, dy: -44 }, { team: 1, dx: -158, dy: 66 },
    ],
  },
];

export function puzzleStones(puzzle, makeStone) {
  return puzzle.stones.map((s, i) => {
    const stone = makeStone(s.team, SHEET.teeX + s.dx, SHEET.teeY + s.dy);
    stone.angle = 0.5 + i * 0.7;
    return stone;
  });
}

// Judge a finished puzzle end. result is scoreEnd(stones): {team, points},
// team -1 for a blank. Returns {passed, verdict} with a broadcast-ready line.
export function judgePuzzle(puzzle, stones, result) {
  const live = stones.filter((s) => !s.out);
  const shot = live.filter(inHouse).sort((a, b) => distToButton(a) - distToButton(b))[0] || null;
  const oppGuard = live.some((s) => s.team === 1 && isGuard(s));
  let passed = false;
  if (puzzle.kind === "score") passed = result.team === 0 && result.points >= puzzle.need;
  else if (puzzle.kind === "steal") passed = result.team === 0 && result.points >= puzzle.need && puzzle.hammer === 1;
  else if (puzzle.kind === "blank") passed = result.team === -1;
  else if (puzzle.kind === "peelSit") passed = Boolean(shot && shot.team === 0) && !oppGuard;
  else if (puzzle.kind === "behindGuard") passed = Boolean(shot && shot.team === 0) && oppGuard;
  const scored = result.team === -1 ? "blank end"
    : `${result.team === 0 ? "you" : "they"} scored ${result.points}`;
  return {
    passed,
    verdict: passed
      ? `TARGET HIT — ${puzzle.name} cleared (${scored}).`
      : `TARGET MISSED — needed: ${puzzle.target.toLowerCase()} (${scored}).`,
  };
}
