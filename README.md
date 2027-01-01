# Broom & Board — Championship Curling

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/qingwaUU/margin-call-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/qingwaUU/margin-call-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

Championship curling presented as a TV broadcast: a deep-navy arena around
bright ice, the classic blue-white-red house, red stones against gold, a LIVE
score bug with hammer and shot clock, a lower-third call bar, a HOUSE CAM
picture-in-picture zoom with a measure caliper, and a shot-log ticker keeping
every call and grade. Redlines (red, you) vs Gold Rush (gold), against named
rival skips who plan by simulating the same physics you play.

**Third edition.** A new broadcast identity plus real systems: three modes,
three rival skip personalities that genuinely bend shot selection, a house
zoom inset, a centimetre measure, a shot log, and a 30-second shot clock.

Bounty: https://make.fun/bounty/best-curling-game-20261228-2125

## Modes

- **Match (N)** — the full game: eight ends, eight stones per team per end.
- **Tournament (T)** — a ladder: quarter-final, semi-final, final, four ends a
  round against the three named skips in turn. Win to advance, lose and you
  are out; the ladder state is on screen the whole way.
- **Challenge (C)** — six set-piece endgames (Draw for Two, Steal One, Blank
  the End, Peel & Sit, Come Around, Hammer for Three), each with pre-placed
  stones, a stated target, and a real pass/fail judgement when the end settles.

## The rival skips

Press **D** in match play to change who you face (the tournament ladder fixes
the order). Each skip asks the planner for several candidate deliveries and
re-ranks them by temperament, so the personality is in the shot selection:

- **Mara Voss, the Takeout Artist** — pays for weight; guards are targets.
- **Elias Ren, the Draw Specialist** — pays for proximity to the button.
- **Sable Okonkwo, the Guard Wall** — pays for a stone parked in front.

## Broadcast furniture

- **Score bug** — score, end, hammer ⚒, stones remaining, and the shot clock.
- **Shot clock** — 30 seconds per stone; run it out and the stone is forfeited.
- **HOUSE CAM** — a magnified re-render of the house in the corner, with the
  shot-rock measure in centimetres (caliper line to the button, also drawn on
  the main sheet).
- **Shot log** — every stone's team, call and grade, newest first.
- **Lower third** — the skip's call, the weight meter (GUARD / DRAW / HIT /
  PEEL zones), curl direction and mode keys.
- **Scorecard** — end-by-end graphic at every settle and the final.

## Play

Serve the folder statically and open `game/index.html`, or run `node serve.ts`
and open the printed local address. No build step, no network requests: every
script, style and sound is a file in this repo or synthesized with WebAudio.

- **Aim** with the mouse (or arrow keys). The red dashed line is the simulated
  road, curl included; the ✕ is where the stone should settle at this weight.
- **Q / E** flips the curl (in-turn / out-turn). Curl comes late, as the stone slows.
- **Hold SPACE or mouse** to charge weight, release to throw.
- **1–4** calls a shot (Draw, Guard, Hit + Roll, Peel): sets the weight zone
  and holds the broom off the button against the curl.
- **Hold while sliding to sweep.** Brushing melts a glaze lane: drag drops and
  the curl straightens, so sweeping visibly bends the line and stretches the stone.
- **T** tournament, **C** challenge, **N** match, **D** rival skip,
  **R** replays the last stone's road, **P** pauses, **M** mutes.

## The rules, as played

- The hammer team throws last; a blank end keeps the hammer, otherwise it
  passes to the team that did not score. Level at the last goes to an extra end.
- Only the team holding shot rock scores, one point per stone closer to the
  button than the opponent's best.
- A stone that stops short of the hog line is pulled; through the back line or
  off the sheet is out. A stone not delivered inside the shot clock is forfeited.
- **Free guard zone:** before the fifth stone of an end, removing an opponent
  guard restores the sheet and pulls the shooter's stone — guards are worth playing.
- Each end deals an ice card (Fast Ice, Heavy Frost, Cross Draft, Keen Edge,
  True Ice) that bends friction, curl or drift for both skips.

## Structure

- `game/index.html`, `game/style.css` — the broadcast page around the sheet.
- `game/src/config.js` — sheet geometry, teams, palette, ice cards, shot calls.
- `game/src/physics.js` — friction, late curl, sweeping, collisions, scoring;
  pure functions so the AI and the aim preview share one physics.
- `game/src/ai.js` — the shot planner: names a shot, searches angle/weight/spin
  through simulation. Difficulty is honest error.
- `game/src/skips.js` — the three named skips and their shot-selection temperaments.
- `game/src/modes.js` — match / tournament ladder / challenge puzzles and judging.
- `game/src/render.js` — the broadcast: arena, sheet, house cam, shot log, scorecard.
- `game/src/audio.js` — WebAudio synthesis: rumble, granite clack, brush swish, bells.
- `game/src/main.js` — mode flow, input, shot clock, free-guard rule, presets.
- `main.ts` + `vendor/makefun-game.ts` — the kit's hand-in program and dossier library.
- `screenshots/` — real browser renders via `?shot=cover|takeout|aim|end`.

MIT licensed; see `LICENSE`.
