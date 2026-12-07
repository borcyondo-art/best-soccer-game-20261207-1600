// Sunset Strikers: one frame of match logic. One job only: move the human's
// player, resolve passes, shots, tackles and pickups, run the clock, and
// turn goals into kickoffs and the final whistle into the result screen.

import {
  PITCH,
  PITCH_CY,
  GOAL_HALF,
  GOAL_DEPTH,
  CONTROL_RADIUS,
  TACKLE_RADIUS,
  TACKLE_COOLDOWN,
  WALK_SPEED,
  SPRINT_SPEED,
  STAMINA_MAX,
  STAMINA_SPRINT_DRAIN,
  STAMINA_REGEN,
  STAMINA_TIRED_BELOW,
  PASS_SPEED_MIN,
  PASS_SPEED_MAX,
  SHOT_SPEED,
  SHOT_LIFT,
  clamp,
  dist,
} from './config.js';
import { stepBall } from './physics.js';
import { updateAI, aiPass } from './teams.js';
import { resetKickoff, teamOf } from './state.js';
import { moveDirection, sprintHeld } from './input.js';

function pickControlledSlot(state) {
  const ball = state.ball;
  if (ball.owner && ball.owner.team === 'home') return ball.owner.slot;
  let bestSlot = state.controlledSlot;
  let bestD = Infinity;
  for (const p of teamOf(state, 'home')) {
    if (p.role === 'GK') continue;
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < bestD) {
      bestD = d;
      bestSlot = p.slot;
    }
  }
  return bestSlot;
}

function humanPass(state, player, aimX, aimY) {
  // Pass to the teammate best aligned with the aim point; fall back to a
  // firm ball into space ahead of the player when nobody lines up.
  const mates = teamOf(state, 'home').filter((p) => p !== player);
  let best = null;
  let bestScore = -Infinity;
  const aimDx = aimX - player.x;
  const aimDy = aimY - player.y;
  const aimLen = Math.hypot(aimDx, aimDy) || 1;
  for (const mate of mates) {
    const dx = mate.x - player.x;
    const dy = mate.y - player.y;
    const d = Math.hypot(dx, dy);
    if (d < 30) continue;
    const alignment = (dx * aimDx + dy * aimDy) / (d * aimLen);
    if (alignment < 0.35) continue;
    const score = alignment * 2 - d * 0.002;
    if (score > bestScore) {
      bestScore = score;
      best = { mate, d };
    }
  }
  state.ball.owner = null;
  state.passTarget = best ? best.mate : null;
  let tx;
  let ty;
  let speed;
  if (best) {
    // Lead the receiver so the pass arrives in stride.
    tx = best.mate.x + best.mate.vx * 0.25;
    ty = best.mate.y + best.mate.vy * 0.25;
    speed = clamp(PASS_SPEED_MIN + best.d * 0.55, PASS_SPEED_MIN, PASS_SPEED_MAX);
  } else {
    tx = aimX;
    ty = aimY;
    speed = PASS_SPEED_MIN + 60;
  }
  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.hypot(dx, dy) || 1;
  state.ball.vx = (dx / d) * speed;
  state.ball.vy = (dy / d) * speed;
  state.ball.vz = 0;
  state.stats.passes += 1;
  state.events.push({ type: 'kick', power: 0.6 });
}

function humanShoot(state, player, aimX, aimY) {
  const tired = player.stamina < STAMINA_TIRED_BELOW;
  const goalX = PITCH.right;
  // Aim at the mouse when it is in the attacking half; otherwise drive the
  // ball at the far post of the goal the Foxes attack.
  let tx = aimX;
  let ty = aimY;
  if (aimX < PITCH.left + (PITCH.right - PITCH.left) * 0.55) {
    tx = goalX;
    ty = PITCH_CY + (player.y < PITCH_CY ? -52 : 52);
  }
  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = tired ? SHOT_SPEED * 0.72 : SHOT_SPEED;
  state.ball.owner = null;
  state.ball.vx = (dx / d) * speed;
  state.ball.vy = (dy / d) * speed;
  state.ball.vz = tired ? SHOT_LIFT * 0.4 : SHOT_LIFT;
  state.passTarget = null;
  state.stats.shots += 1;
  state.events.push({ type: 'kick', power: 1 });
}

function tryGoalkeeperBlocks(state) {
  // A fast shot cannot be trapped, but a goalkeeper in its path parries it
  // back into play instead of watching it fly past.
  const ball = state.ball;
  if (ball.owner) return;
  if (state.time - (ball.lastBlockAt || 0) < 1.2) return;
  if (Math.hypot(ball.vx, ball.vy) < 200) return;
  for (const p of state.players) {
    if (p.role !== 'GK') continue;
    if (dist(p.x, p.y, ball.x, ball.y) > 24) continue;
    const outward = p.team === 'home' ? 1 : -1; // back into the pitch
    ball.vx = outward * Math.abs(ball.vx) * 0.5;
    ball.vy = (ball.y - PITCH_CY) * 2.2;
    ball.vz = 150;
    ball.lastBlockAt = state.time;
    state.events.push({ type: 'bounce' });
    return;
  }
}

function tryTackles(state) {
  const ball = state.ball;
  if (!ball.owner) return;
  // Brief immunity after a player gains the ball: without it two defenders
  // steal it back and forth every frame and nobody can dribble.
  if (state.time < (ball.safeUntil || 0)) return;
  const carrier = ball.owner;
  for (const p of state.players) {
    if (p.team === carrier.team || p.tackleCooldown > 0) continue;
    if (dist(p.x, p.y, carrier.x, carrier.y) < TACKLE_RADIUS) {
      ball.owner = p;
      ball.x = carrier.x;
      ball.y = carrier.y;
      ball.safeUntil = state.time + 0.6;
      p.tackleCooldown = TACKLE_COOLDOWN;
      p.facingX = carrier.x > p.x ? 1 : -1;
      state.stats.tackles += 1;
      state.events.push({ type: 'tackle' });
      return;
    }
  }
}

function tryPickups(state) {
  const ball = state.ball;
  if (ball.owner) return;
  if (ball.z > 42) return; // a rising shot cannot be trapped out of the air
  if (Math.hypot(ball.vx, ball.vy) > 430 && state.passTarget === null) return;
  let best = null;
  let bestD = Infinity;
  for (const p of state.players) {
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < CONTROL_RADIUS && d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (best) {
    ball.owner = best;
    ball.safeUntil = state.time + 0.35;
    if (state.passTarget === best) state.passTarget = null;
    // A clean trap kills the ball's pace.
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
  }
}

function moveHuman(state, player, input, dt) {
  const dir = moveDirection(input);
  const sprinting = sprintHeld(input) && (dir.x !== 0 || dir.y !== 0) && player.stamina > STAMINA_TIRED_BELOW;
  const speed = sprinting ? SPRINT_SPEED : WALK_SPEED;
  if (sprinting) {
    player.stamina = Math.max(0, player.stamina - STAMINA_SPRINT_DRAIN * dt);
  } else {
    player.stamina = Math.min(STAMINA_MAX, player.stamina + STAMINA_REGEN * dt);
  }
  player.x = clamp(player.x + dir.x * speed * dt, PITCH.left - 4, PITCH.right + 4);
  player.y = clamp(player.y + dir.y * speed * dt, PITCH.top + 4, PITCH.bottom - 4);
  if (dir.x !== 0 || dir.y !== 0) {
    player.facingX = dir.x;
    player.facingY = dir.y;
    const len = Math.hypot(dir.x, dir.y) || 1;
    player.facingX /= len;
    player.facingY /= len;
  }
  player.vx = dir.x * speed;
  player.vy = dir.y * speed;
  player.runPulse += dt * (sprinting ? 14 : 9) * (dir.x !== 0 || dir.y !== 0 ? 1 : 0);
}

function onGoal(state, scoringTeam) {
  state.score[scoringTeam] += 1;
  state.stats.goals += 1;
  state.lastScorer = scoringTeam;
  state.phase = 'goal';
  state.goalTimer = 2.6;
  state.crowdExcitement = 1;
  state.ball.owner = null;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.vz = 0;
  state.events.push({ type: 'goal' });
}

function resultText(state) {
  const { home, away } = state.score;
  if (home > away) return 'EMBER FOXES WIN!';
  if (away > home) return 'AZURE HERONS WIN';
  return 'A HARD-FOUGHT DRAW';
}

export function updateGame(state, input, queues, dt) {
  state.time += dt;
  state.crowdExcitement = Math.max(0, state.crowdExcitement - dt * 0.35);
  state.events.length = 0;

  if (state.phase === 'goal') {
    state.goalTimer -= dt;
    updateAI(state, dt, state.controlledSlot);
    if (state.goalTimer <= 0) {
      const conceding = state.lastScorer === 'home' ? 'away' : 'home';
      resetKickoff(state, conceding);
      state.phase = 'play';
    }
    return;
  }

  if (state.phase !== 'play') return;

  state.clock -= dt;
  if (state.clock <= 0) {
    state.clock = 0;
    state.phase = 'fulltime';
    state.resultText = resultText(state);
    state.events.push({ type: 'whistle-long' });
    return;
  }

  // The human's Fox: nearest outfielder to a loose ball, the carrier when
  // the Foxes have it. Recomputed every frame so switching feels instant.
  state.controlledSlot = pickControlledSlot(state);
  const human = state.players.find((p) => p.team === 'home' && p.slot === state.controlledSlot);
  if (human) moveHuman(state, human, input, dt);
  updateAI(state, dt, state.controlledSlot);

  // Human actions, consumed once per frame.
  if (human && queues.pass && state.ball.owner === human) {
    humanPass(state, human, input.mouseX, input.mouseY);
  }
  if (human && queues.shoot && state.ball.owner === human) {
    humanShoot(state, human, input.mouseX, input.mouseY);
  }

  const scorer = stepBall(state, dt);
  if (scorer) {
    onGoal(state, scorer);
    return;
  }
  tryGoalkeeperBlocks(state);
  tryTackles(state);
  tryPickups(state);

  // Ball trail, for the motion streak the renderer draws at speed.
  const trail = state.ball.trail;
  trail.push({ x: state.ball.x, y: state.ball.y, z: state.ball.z });
  if (trail.length > 14) trail.shift();
  if (Math.hypot(state.ball.vx, state.ball.vy) < 120) trail.length = 0;

  for (const p of state.players) {
    if (p.tackleCooldown > 0) p.tackleCooldown -= dt;
    // Safety net: no player ever leaves the pitch and goal frames, whatever
    // the AI or a dive did this frame.
    p.x = clamp(p.x, PITCH.left - GOAL_DEPTH, PITCH.right + GOAL_DEPTH);
    p.y = clamp(p.y, PITCH.top, PITCH.bottom);
  }
}
