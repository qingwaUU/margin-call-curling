# Margin Call — Curling, Marked Up

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/qingwaUU/margin-call-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/qingwaUU/margin-call-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

A complete curling match drawn as a marked-up newspaper proof sheet: real blue ice
inside the proof-sheet frame, a red-pencil aim line, a brushed glaze lane where the
sweepers worked, and a commentary column that keeps score of your decisions.
Redlines (red) vs Footnotes (purple), eight ends, hammer and last-stone advantage,
against an AI skip that plans by simulating the same physics you play.

**Second edition.** The sheet is now proper curling ice — pale blue with pebble
speckle, frost at the boards, a tinted free guard zone and the classic
blue-white-red house — while the masthead and column keep the newspaper identity.
The column gained an end-by-end scorecard, granite collisions flash a gold impact
starburst, and the brush trail is a clean glaze lane with lane edges and diagonal
brush strokes instead of hatch marks.

Bounty: https://make.fun/bounty/best-curling-game-20261228-2125

## Play

Serve the folder statically and open `game/index.html`, or run `node serve.ts` and
open the printed local address. No build step, no network requests: every script,
style and sound is a file in this repo or synthesized with WebAudio.

- **Aim** with the mouse (or arrow keys). The red dashed line is the simulated road,
  curl included; the ✕ is where the stone should settle at the current weight.
- **Q / E** flips the curl (in-turn / out-turn). Curl comes late, as the stone slows.
- **Hold SPACE or mouse** to charge weight, release to throw. The meter prints the
  four called zones: GUARD, DRAW, HIT, PEEL.
- **1–4** calls a shot (Draw, Guard, Hit + Roll, Peel): sets the weight zone and
  holds the broom off the button against the curl.
- **Hold while sliding to sweep.** Brushing melts a glaze lane: drag drops and the
  curl straightens, so sweeping visibly bends the line and stretches the stone.
  The pale glaze lane shows exactly where the brushes worked.
- **R** replays the last stone's road, **D** changes the rival skip
  (Rookie / Club / Champion), **P** pauses, **M** mutes, **N** starts a new match.

## The rules, as played

- Eight ends, eight stones per team per end, alternating. The hammer team throws
  last; a blank end keeps the hammer, otherwise it passes to the team that did
  not score. Level after eight goes to an extra end.
- Only the team holding shot rock scores, one point per stone closer to the button
  than the opponent's best.
- A stone that stops short of the hog line is pulled; through the back line or off
  the sheet is out.
- **Free guard zone:** before the fifth stone of an end, removing an opponent
  guard restores the sheet and pulls the shooter's stone — guards are worth playing.
- Each end deals an ice card (Fast Ice, Heavy Frost, Cross Draft, Keen Edge,
  True Ice) that bends friction, curl or drift for both skips.

## Structure

- `game/index.html`, `game/style.css` — the page around the sheet.
- `game/src/config.js` — sheet geometry, teams, palette, ice cards, shot calls.
- `game/src/physics.js` — friction, late curl, sweeping, collisions, scoring;
  pure functions so the AI and the aim preview share one physics.
- `game/src/ai.js` — the Footnotes skip: names a shot, searches angle/weight/spin
  through simulation, keeps the best settled sheet. Difficulty is honest error.
- `game/src/render.js` — the newsprint sheet, house, stones, brush trail, column.
- `game/src/audio.js` — WebAudio synthesis: rumble, granite clack, brush swish, bells.
- `game/src/main.js` — match flow, input, free-guard rule, screenshot presets.
- `main.ts` + `vendor/makefun-game.ts` — the kit's hand-in program and dossier library.
- `screenshots/` — real browser renders via `?shot=cover|takeout|aim|end`.

MIT licensed; see `LICENSE`.
