// physics.js — stone motion for Margin Call: friction, late curl, sweeping, collisions.
// Pure functions over plain stone objects so the AI can simulate the same physics it plays.

import { SHEET } from "./config.js";

export const FRICTION = 62;        // px/s^2 of ice drag at card factor 1
export const CURL_ACCEL = 21;     // lateral px/s^2 at full spin, before the late-curl ramp
export const RESTITUTION = 0.93;   // granite on granite
export const STOP_SPEED = 4;       // below this a stone is at rest

export function makeStone(team, x, y) {
  return { team, x, y, vx: 0, vy: 0, spin: 0, angle: 0, moving: false, out: false, swept: 0 };
}

export function speedOf(s) { return Math.hypot(s.vx, s.vy); }

// Advance every stone one step. `sweeping` is true while the moving stone's team brushes:
// brushing melts a glaze lane, so drag drops and the curl straightens — sweep to bend the line.
export function stepStones(stones, dt, ice, sweeping, onHit) {
  for (const s of stones) {
    if (s.out || !s.moving) continue;
    const sp = speedOf(s);
    if (sp <= STOP_SPEED) { s.vx = 0; s.vy = 0; s.moving = false; continue; }
    const ux = s.vx / sp, uy = s.vy / sp;
    const drag = FRICTION * ice.friction * (sweeping ? 0.55 : 1);
    // Curl grows as the stone slows: the famous late bend. Sweeping irons most of it out.
    const late = Math.min(1, Math.max(0, (300 - sp) / 300));
    const curl = CURL_ACCEL * ice.curl * s.spin * (0.25 + 0.95 * late) * (sweeping ? 0.30 : 1);
    s.vx += (-ux * drag - uy * curl) * dt;
    s.vy += (-uy * drag + ux * curl + (ice.drift || 0)) * dt;
    if (sweeping) s.swept += dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.angle += s.spin * dt * 1.6;
    if (speedOf(s) <= STOP_SPEED) { s.vx = 0; s.vy = 0; s.moving = false; }
  }
  collide(stones, onHit);
  for (const s of stones) {
    if (s.out) continue;
    if (s.y < SHEET.top - 6 || s.y > SHEET.bottom + 6 || s.x > SHEET.backX + SHEET.stoneR) {
      s.out = true; s.moving = false; s.vx = 0; s.vy = 0;
    }
  }
}

function collide(stones, onHit) {
  const min = SHEET.stoneR * 2;
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i];
    if (a.out) continue;
    for (let j = i + 1; j < stones.length; j++) {
      const b = stones[j];
      if (b.out) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min || d2 === 0) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
      const overlap = (min - d) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel <= 0) continue;
      const impulse = (rel * (1 + RESTITUTION)) / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      // A struck stone picks up a whisper of the shooter's rotation.
      b.spin = clamp(b.spin + a.spin * 0.25, -1, 1);
      a.moving = speedOf(a) > STOP_SPEED;
      b.moving = true;
      if (onHit) onHit(Math.min(1, rel / 420), a, b);
    }
  }
}

export function anyMoving(stones) { return stones.some((s) => !s.out && s.moving); }

// A stone that stops short of the hog line never legally arrived: pull it.
export function pullHogged(stone) {
  if (!stone.out && stone.x < SHEET.hogX) { stone.out = true; return true; }
  return false;
}

export function distToButton(s) { return Math.hypot(s.x - SHEET.teeX, s.y - SHEET.teeY); }
export function inHouse(s) { return !s.out && distToButton(s) <= SHEET.rings[0] + SHEET.stoneR; }
export function isGuard(s) {
  return !s.out && s.x >= SHEET.hogX && s.x < SHEET.teeX - SHEET.rings[0] &&
    Math.abs(s.y - SHEET.teeY) < SHEET.rings[0];
}

// End scoring: only the team holding shot rock scores, one per stone closer than the
// opponent's best. Returns { team, points } with team -1 for a blank end.
export function scoreEnd(stones) {
  const live = stones.filter(inHouse).sort((a, b) => distToButton(a) - distToButton(b));
  if (!live.length) return { team: -1, points: 0, counting: [] };
  const team = live[0].team;
  const counting = [];
  for (const s of live) {
    if (s.team !== team) break;
    counting.push(s);
  }
  return { team, points: counting.length, counting };
}

// Simulate a delivery on a clone and return the settled stones. The AI plans with this,
// and the red-pencil aim preview draws its path — one physics, three readers.
export function simulate(stones, shot, ice, sweepPlan) {
  const clone = stones.map((s) => ({ ...s, moving: false, vx: 0, vy: 0 }));
  const stone = makeStone(shot.team, SHEET.hackX, SHEET.teeY);
  stone.vx = Math.cos(shot.angle) * shot.speed;
  stone.vy = Math.sin(shot.angle) * shot.speed;
  stone.spin = shot.spin;
  stone.moving = true;
  clone.push(stone);
  const path = [{ x: stone.x, y: stone.y }];
  const dt = 1 / 120;
  for (let t = 0; t < 14 && anyMoving(clone); t += dt) {
    const sweeping = sweepPlan ? sweepPlan(stone, t) : false;
    stepStones(clone, dt, ice, sweeping, null);
    if (path.length === 0 || Math.hypot(stone.x - path[path.length - 1].x, stone.y - path[path.length - 1].y) > 14) {
      path.push({ x: stone.x, y: stone.y });
    }
  }
  pullHogged(stone);
  return { stones: clone, stone, path };
}

export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
