// Sunset Strikers: the ball. One job only: integrate the ball, keep it on
// the pitch, bounce it off the boards and goal frames, and report goals.
// The ball carries a height (z) so shots visibly rise and fall.

import {
  PITCH,
  PITCH_CY,
  GOAL_HALF,
  GOAL_DEPTH,
  BALL_RADIUS,
  BALL_GRAVITY,
  BALL_GROUND_FRICTION,
  BALL_AIR_DRAG,
  GOAL_LINE_TOLERANCE,
  clamp,
} from './config.js';

// Where the ball sits while a player dribbles it: just ahead of the carrier.
export function carryPosition(player) {
  return {
    x: player.x + player.facingX * 21,
    y: player.y + player.facingY * 21,
  };
}

export function stepBall(state, dt) {
  const ball = state.ball;
  if (ball.owner) {
    const carrier = ball.owner;
    const pos = carryPosition(carrier);
    ball.x = clamp(pos.x, PITCH.left - GOAL_DEPTH, PITCH.right + GOAL_DEPTH);
    ball.y = clamp(pos.y, PITCH.top, PITCH.bottom);
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    return null;
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z > 0) {
    ball.vz -= BALL_GRAVITY * dt;
    ball.vx *= Math.exp(-BALL_AIR_DRAG * dt);
    ball.vy *= Math.exp(-BALL_AIR_DRAG * dt);
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
      state.events.push({ type: 'bounce' });
    }
  } else {
    ball.z = 0;
    ball.vz = 0;
    const decay = Math.exp(-BALL_GROUND_FRICTION * dt);
    ball.vx *= decay;
    ball.vy *= decay;
    if (Math.hypot(ball.vx, ball.vy) < 6) {
      ball.vx = 0;
      ball.vy = 0;
    }
  }

  // Rolling angle, for the spinning pattern the renderer draws.
  ball.roll += Math.hypot(ball.vx, ball.vy) * dt / BALL_RADIUS;

  // Goal detection first: a crossing inside the mouth, low enough, is a goal
  // even though the goal frame would otherwise bounce the ball back.
  if (ball.z < GOAL_LINE_TOLERANCE) {
    if (ball.x < PITCH.left - 2 && Math.abs(ball.y - PITCH_CY) < GOAL_HALF) {
      return 'away'; // the Herons (attacking left) scored
    }
    if (ball.x > PITCH.right + 2 && Math.abs(ball.y - PITCH_CY) < GOAL_HALF) {
      return 'home'; // the Foxes (attacking right) scored
    }
  }

  // Side boards: the ball bounces back so play never stalls on throw-ins.
  if (ball.y < PITCH.top + BALL_RADIUS) {
    ball.y = PITCH.top + BALL_RADIUS;
    ball.vy = Math.abs(ball.vy) * 0.6;
    state.events.push({ type: 'bounce' });
  }
  if (ball.y > PITCH.bottom - BALL_RADIUS) {
    ball.y = PITCH.bottom - BALL_RADIUS;
    ball.vy = -Math.abs(ball.vy) * 0.6;
    state.events.push({ type: 'bounce' });
  }

  // Goal lines outside the mouth, and the back of the goal frame: bounce.
  const inMouth = Math.abs(ball.y - PITCH_CY) < GOAL_HALF + BALL_RADIUS;
  const leftBound = inMouth ? PITCH.left - GOAL_DEPTH : PITCH.left;
  const rightBound = inMouth ? PITCH.right + GOAL_DEPTH : PITCH.right;
  if (ball.x < leftBound + BALL_RADIUS) {
    ball.x = leftBound + BALL_RADIUS;
    ball.vx = Math.abs(ball.vx) * 0.55;
    state.events.push({ type: 'bounce' });
  }
  if (ball.x > rightBound - BALL_RADIUS) {
    ball.x = rightBound - BALL_RADIUS;
    ball.vx = -Math.abs(ball.vx) * 0.55;
    state.events.push({ type: 'bounce' });
  }

  ball.x = clamp(ball.x, PITCH.left - GOAL_DEPTH, PITCH.right + GOAL_DEPTH);
  ball.y = clamp(ball.y, PITCH.top, PITCH.bottom);
  return null;
}

export function ballSpeed(state) {
  return Math.hypot(state.ball.vx, state.ball.vy);
}
