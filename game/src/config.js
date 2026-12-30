// config.js — sheet geometry, teams, palette and match constants for Margin Call.
// Second edition: real blue ice inside the proof-sheet frame.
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
  { id: 0, name: "REDLINES", short: "RED", stone: "#e23b2e", dark: "#a32418", ink: "#8c2b1f" },
  { id: 1, name: "FOOTNOTES", short: "FTN", stone: "#4a2d72", dark: "#2c1a47", ink: "#4a2d72" },
];

export const PALETTE = {
  paper: "#f3e8cf", paperLight: "#fff8e8", ink: "#242321", pencil: "#c0392b",
  terracotta: "#c85a45", mustard: "#e2b34b", sage: "#879477", graphite: "#5a554c",
  column: "#efe0c2", rule: "#b8a67e",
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
