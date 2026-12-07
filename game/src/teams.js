// Sunset Strikers: team intelligence. One job only: decide where every
// non-human player runs, and what an AI ball carrier does with the ball.
// The human drives one Fox; the other nine players are driven here.

import {
  PITCH,
  PITCH_CY,
  GOAL_HALF,
  GOAL_DEPTH,
  FORMATION,
  AI_SPEED,
  GK_SPEED,
  DRIBBLE_SPEED,
  SHOT_SPEED,
  SHOT_LIFT,
  clamp,
  dist,
} from './config.js';
import { teamOf } from './state.js';

function formationPoint(teamKey, slot, ballX, ballY) {
  const f = FORMATION[slot];
  const leanX = (ballX - (PITCH.left + PITCH.right) / 2) / (PITCH.right - PITCH.left);
  const leanY = (ballY - PITCH_CY) / (PITCH.bottom - PITCH.top);
  const fx = teamKey === 'home' ? f.x : 1 - f.x;
  return {
    x: PITCH.left + (fx + leanX * 0.16) * (PITCH.right - PITCH.left),
    y: PITCH.top + (f.y + leanY * 0.1) * (PITCH.bottom - PITCH.top),
  };
}

function moveToward(player, tx, ty, speed, dt) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) {
    player.vx *= 0.8;
    player.vy *= 0.8;
    return;
  }
  const step = Math.min(d, speed * dt);
  player.x += (dx / d) * step;
  player.y += (dy / d) * step;
  player.vx = (dx / d) * speed;
  player.vy = (dy / d) * speed;
  player.facingX = dx / d;
  player.facingY = dy / d;
}

function nearestOpponent(state, player) {
  let best = null;
  let bestD = Infinity;
  for (const other of state.players) {
    if (other.team === player.team) continue;
    const d = dist(player.x, player.y, other.x, other.y);
    if (d < bestD) {
      bestD = d;
      best = other;
    }
  }
  return { player: best, distance: bestD };
}

function bestPassTarget(state, carrier) {
  const mates = teamOf(state, carrier.team).filter((p) => p !== carrier);
  let best = null;
  let bestScore = -Infinity;
  const attackDir = carrier.team === 'home' ? 1 : -1;
  for (const mate of mates) {
    const dx = mate.x - carrier.x;
    const dy = mate.y - carrier.y;
    const d = Math.hypot(dx, dy);
    if (d < 30 || d > 520) continue;
    // Prefer forward, open teammates: progress up the pitch plus space.
    let openness = 60;
    for (const opp of teamOf(state, carrier.team === 'home' ? 'away' : 'home')) {
      openness = Math.min(openness, dist(mate.x, mate.y, opp.x, opp.y));
    }
    const score = dx * attackDir * 0.9 - Math.abs(dy) * 0.25 + openness * 1.4 - d * 0.12;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

export function aiPass(state, carrier) {
  const target = bestPassTarget(state, carrier);
  if (!target) return false;
  const dx = target.x - carrier.x;
  const dy = target.y - carrier.y;
  const d = Math.hypot(dx, dy);
  const speed = clamp(340 + d * 0.55, 340, 560);
  state.ball.owner = null;
  state.ball.vx = (dx / d) * speed;
  state.ball.vy = (dy / d) * speed;
  state.ball.vz = 0;
  state.passTarget = target;
  state.stats.passes += 1;
  state.events.push({ type: 'kick', power: 0.6 });
  return true;
}

export function aiShoot(state, carrier) {
  const goalX = carrier.team === 'home' ? PITCH.right : PITCH.left;
  const aimY = PITCH_CY + (carrier.slot % 2 === 0 ? -GOAL_HALF * 0.55 : GOAL_HALF * 0.55);
  const dx = goalX - carrier.x;
  const dy = aimY - carrier.y;
  const d = Math.hypot(dx, dy);
  state.ball.owner = null;
  state.ball.vx = (dx / d) * SHOT_SPEED;
  state.ball.vy = (dy / d) * SHOT_SPEED;
  state.ball.vz = SHOT_LIFT * (d > 300 ? 1 : 0.6);
  state.passTarget = null;
  state.stats.shots += 1;
  state.events.push({ type: 'kick', power: 1 });
  return true;
}

function aiCarrier(state, player, dt) {
  player.decisionCooldown -= dt;
  const goalX = player.team === 'home' ? PITCH.right : PITCH.left;
  const goalDist = Math.abs(goalX - player.x);
  const pressure = nearestOpponent(state, player);
  const pressed = pressure.distance < 62;

  if (player.decisionCooldown <= 0) {
    // Shoot from range when the lane is there, even under pressure: a
    // carrier that only ever passes never tests the goalkeeper.
    if (goalDist < 360 && Math.abs(player.y - PITCH_CY) < 240) {
      aiShoot(state, player);
      player.decisionCooldown = 0.6;
      return;
    }
    if (pressed && Math.random() < 0.5) {
      if (aiPass(state, player)) {
        player.decisionCooldown = 0.6;
        return;
      }
    }
    player.decisionCooldown = 0.35;
  }
  // Dribble up the pitch, steering around the nearest defender. With space
  // ahead the carrier bursts; under pressure the dribble is tighter.
  const burst = pressure.distance > 100 ? 252 : DRIBBLE_SPEED;
  let tx = goalX;
  let ty = PITCH_CY + Math.sin(state.time * 0.7 + player.slot) * 90;
  if (pressure.player && pressure.distance < 110) {
    const away = player.y < pressure.player.y ? -1 : 1;
    ty = clamp(player.y + away * 130, PITCH.top + 30, PITCH.bottom - 30);
  }
  moveToward(player, tx, ty, burst, dt);
}

function aiGoalkeeper(state, player, dt) {
  const ball = state.ball;
  const ownGoalX = player.team === 'home' ? PITCH.left : PITCH.right;
  const dir = player.team === 'home' ? 1 : -1; // facing into the pitch
  if (player.dive > 0) {
    player.dive -= dt;
    // Steer the dive at the ball as it flies, so a well-timed lunge can
    // meet a shot instead of diving at where it was a moment ago.
    const dx = ball.x - player.x;
    const dy = ball.y - player.y;
    const d = Math.hypot(dx, dy) || 1;
    player.x += (dx / d) * 420 * dt;
    player.y += (dy / d) * 420 * dt;
    player.x = clamp(player.x, PITCH.left - GOAL_DEPTH, PITCH.right + GOAL_DEPTH);
    player.y = clamp(player.y, PITCH.top, PITCH.bottom);
    return;
  }
  // A keeper reads the ball a beat late: the tracked height refreshes only
  // every 0.3 s, so a placed shot into the corner can still beat him.
  // Without the lag he was perfect and no placed shot ever scored.
  player.decisionCooldown -= dt;
  if (player.decisionCooldown <= 0) {
    player.gkTargetY = clamp(ball.y, PITCH_CY - GOAL_HALF - 6, PITCH_CY + GOAL_HALF + 6);
    player.decisionCooldown = 0.3;
  }
  const targetX = ownGoalX + dir * 22;
  const targetY = player.gkTargetY ?? PITCH_CY;
  // Dive at a fast ball heading for the goal from close range.
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  const headingHere = (ball.vx * dir < 0) || (ball.owner && ball.owner.team !== player.team);
  const ballClose = dist(ball.x, ball.y, player.x, player.y) < 130;
  if (ballClose && ballSpeed > 260 && headingHere && !ball.owner) {
    player.dive = 0.42;
    const dx = ball.x - player.x;
    const dy = ball.y - player.y;
    const d = Math.hypot(dx, dy) || 1;
    player.diveX = (dx / d) * 420;
    player.diveY = (dy / d) * 420;
    return;
  }
  moveToward(player, targetX, targetY, GK_SPEED, dt);
}

function aiOutfield(state, player, dt, hasBallTeam) {
  const ball = state.ball;
  const myTeamHasBall = hasBallTeam === player.team;
  const ballCarrier = ball.owner;
  const spot = formationPoint(player.team, player.slot, ball.x, ball.y);

  if (ballCarrier && ballCarrier.team === player.team) {
    // Support run: the midfielder and forward push into space ahead.
    if (player.slot >= 3) {
      const attackDir = player.team === 'home' ? 1 : -1;
      moveToward(player, spot.x + attackDir * 120, spot.y + (player.slot === 3 ? -70 : 40), AI_SPEED, dt);
    } else {
      moveToward(player, spot.x, spot.y, AI_SPEED * 0.85, dt);
    }
    return;
  }

  if (!ballCarrier) {
    // Loose ball: the two nearest chase, the rest hold shape.
    const mates = teamOf(state, player.team).map((p) => ({ p, d: dist(p.x, p.y, ball.x, ball.y) }));
    mates.sort((a, b) => a.d - b.d);
    const chasers = mates.slice(0, 2).map((m) => m.p);
    if (chasers.includes(player)) {
      moveToward(player, ball.x, ball.y, AI_SPEED, dt);
    } else {
      moveToward(player, spot.x, spot.y, AI_SPEED * 0.85, dt);
    }
    return;
  }

  // Defending: nearest presses the carrier, second presses the lane, rest mark.
  const mates = teamOf(state, player.team).map((p) => ({ p, d: dist(p.x, p.y, ballCarrier.x, ballCarrier.y) }));
  mates.sort((a, b) => a.d - b.d);
  if (mates[0].p === player) {
    moveToward(player, ballCarrier.x, ballCarrier.y, AI_SPEED, dt);
  } else if (mates[1].p === player) {
    const goalX = player.team === 'home' ? PITCH.left : PITCH.right;
    moveToward(player, (ballCarrier.x + goalX) / 2, (ballCarrier.y + PITCH_CY) / 2, AI_SPEED, dt);
  } else {
    // Mark the nearest opponent, standing goal-side of them.
    let mark = null;
    let markD = Infinity;
    for (const opp of teamOf(state, ballCarrier.team)) {
      if (opp === ballCarrier) continue;
      const d = dist(player.x, player.y, opp.x, opp.y);
      if (d < markD) {
        markD = d;
        mark = opp;
      }
    }
    if (mark) {
      const goalX = player.team === 'home' ? PITCH.left : PITCH.right;
      const gx = mark.x + (goalX - mark.x) * 0.12;
      moveToward(player, gx, mark.y, AI_SPEED * 0.9, dt);
    } else {
      moveToward(player, spot.x, spot.y, AI_SPEED * 0.85, dt);
    }
  }
}

export function updateAI(state, dt, humanSlot) {
  const hasBallTeam = state.ball.owner ? state.ball.owner.team : null;
  for (const player of state.players) {
    if (player.tackleCooldown > 0) player.tackleCooldown -= dt;
    const isHuman = player.team === 'home' && player.slot === humanSlot && !state.aiBoth;
    if (isHuman) continue;
    if (player.role === 'GK') {
      aiGoalkeeper(state, player, dt);
      continue;
    }
    if (state.ball.owner === player) {
      aiCarrier(state, player, dt);
      continue;
    }
    aiOutfield(state, player, dt, hasBallTeam);
    player.x = clamp(player.x, PITCH.left - GOAL_DEPTH, PITCH.right + GOAL_DEPTH);
    player.y = clamp(player.y, PITCH.top, PITCH.bottom);
  }
}
