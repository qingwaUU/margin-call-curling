// config.js — sheet geometry, teams, palette and match constants for Broom & Board.
// Third edition: championship curling as a TV broadcast — navy arena, bright ice.
// The sheet runs left (hack) to right (house) so a full end reads in one landscape frame.

export const VIEW = { w: 1280, h: 720 };

export const SHEET = {
  left: 56, right: 1010, top: 118, bottom: 612,     // playable ice rectangle
  hackX: 118,                                        // delivery point
  hogX: 430,                                         // hog line: stop short and the stone is pulled
  teeX: 868, teeY: 365,                              // centre of the house (the button)
  backX: 992,                                        // back line behind the house
  stoneR: 18,
  rings: [118, 84, 50, 22],                          // 12ft, 8ft, 4ft, button radii in px
};

export const TEAMS = [
  { id: 0, name: "REDLINES", short: "RED", stone: "#e23b2e", dark: "#a32418", ink: "#c22a1e" },
  { id: 1, name: "GOLD RUSH", short: "GLD", stone: "#f2b705", dark: "#b07f00", ink: "#9a6f00" },
];

export const PALETTE = {
  paper: "#0a1633", paperLight: "#ffffff", ink: "#0a1633", pencil: "#e23b2e",
  terracotta: "#ff8a3d", mustard: "#ffc61a", sage: "#3ddc84", graphite: "#5a6b94",
  column: "#0e1d47", rule: "#35c4ff",
};

export const MATCH = {
  ends: 8,
  stonesPerEnd: 8,          // per team
  freeGuardStones: 4,       // guards cannot be removed by the first four stones of an end
};

// One ice condition card is dealt each end; it bends friction and curl for both skips.
export const ICE_CARDS = [
  { name: "FAST ICE", note: "Fresh pebble. Everything runs long — take weight off.", friction: 0.86, curl: 1.0 },
  { name: "HEAVY FROST", note: "Frost drags at every stone. Hit it firmer.", friction: 1.18, curl: 0.9 },
  { name: "CROSS DRAFT", note: "A door is open somewhere. Stones drift down-sheet.", friction: 1.0, curl: 1.0, drift: 7 },
  { name: "KEEN EDGE", note: "The sheet bites: curl comes late and hard.", friction: 0.97, curl: 1.45 },
  { name: "TRUE ICE", note: "Honest ice. What you call is what you get.", friction: 1.0, curl: 1.0 },
];

export const SHOT_CALLS = [
  { key: "1", name: "DRAW", line: "Draw to the button.", weight: 0.52 },
  { key: "2", name: "GUARD", line: "Guard the front door.", weight: 0.40 },
  { key: "3", name: "HIT + ROLL", line: "Hit, and roll behind cover.", weight: 0.72 },
  { key: "4", name: "PEEL", line: "Peel the guard. No mercy.", weight: 0.88 },
];

export const DIFFICULTY = [
  { name: "ROOKIE SKIP", aimError: 0.020, weightError: 0.075 },
  { name: "CLUB SKIP", aimError: 0.010, weightError: 0.040 },
  { name: "CHAMPION", aimError: 0.0045, weightError: 0.018 },
];
