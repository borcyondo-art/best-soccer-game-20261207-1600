// Sunset Strikers: everything drawn. One job only: paint the stadium, the
// marked pitch, the two goals, the teams, the ball and the scoreboard, plus
// the title, goal, pause and full-time overlays, from the state alone.

import {
  VIEW_W,
  VIEW_H,
  PITCH,
  PITCH_CX,
  PITCH_CY,
  GOAL_HALF,
  GOAL_DEPTH,
  PLAYER_RADIUS,
  BALL_RADIUS,
  TEAMS,
  formatClock,
  clamp,
} from './config.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCrowd(ctx, state) {
  const excitement = state.crowdExcitement;
  for (const stand of [0, 1]) {
    const top = stand === 0 ? 6 : VIEW_H - 34;
    ctx.fillStyle = stand === 0 ? '#1d2733' : '#232b36';
    ctx.fillRect(0, top, VIEW_W, 30);
    for (const dot of state.crowd) {
      if (dot.stand !== stand) continue;
      const jump = Math.sin(state.time * 9 + dot.phase) * excitement * 5;
      const x = 14 + dot.x * (VIEW_W - 28);
      const y = top + 5 + dot.y * 20 + jump;
      ctx.fillStyle = dot.hue < 0.33 ? '#f1c27d' : dot.hue < 0.66 ? '#e8590c' : '#74c0fc';
      ctx.beginPath();
      ctx.arc(x, y, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Advertising boards between the stands and the pitch.
  ctx.fillStyle = '#0b7285';
  ctx.fillRect(0, 76, VIEW_W, 22);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('★ SUNSET STRIKERS CUP ★   •   PLAYED UNDER THE LIGHTS   •   FOXES v HERONS', VIEW_W / 2, 87);
}

function drawPitch(ctx) {
  // Mow stripes.
  const stripes = 10;
  const stripeW = (PITCH.right - PITCH.left) / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2b8a3e';
    ctx.fillRect(PITCH.left + i * stripeW, PITCH.top, stripeW + 1, PITCH.bottom - PITCH.top);
  }
  // Surround.
  ctx.fillStyle = '#237032';
  ctx.fillRect(0, 98, VIEW_W, PITCH.top - 98);
  ctx.fillRect(0, PITCH.bottom, VIEW_W, VIEW_H - PITCH.bottom - 34);
  ctx.fillRect(0, PITCH.top, PITCH.left - GOAL_DEPTH, PITCH.bottom - PITCH.top);
  ctx.fillRect(PITCH.right + GOAL_DEPTH, PITCH.top, VIEW_W - PITCH.right - GOAL_DEPTH, PITCH.bottom - PITCH.top);
  // Repaint the pitch over the surround edges so the stripes stay clean.
  ctx.fillStyle = '#2f9e44';
  ctx.fillRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
  for (let i = 0; i < stripes; i++) {
    if (i % 2 === 1) {
      ctx.fillStyle = '#2b8a3e';
      ctx.fillRect(PITCH.left + i * stripeW, PITCH.top, stripeW + 1, PITCH.bottom - PITCH.top);
    }
  }

  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH_CX, PITCH.top);
  ctx.lineTo(PITCH_CX, PITCH.bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH_CX, PITCH_CY, 92, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH_CX, PITCH_CY, 5, 0, Math.PI * 2);
  ctx.fill();
  // Boxes, six-yard boxes, penalty spots, corner arcs.
  for (const side of [-1, 1]) {
    const gx = side === -1 ? PITCH.left : PITCH.right;
    const dir = -side;
    const boxW = 150;
    const boxH = 300;
    ctx.strokeRect(Math.min(gx, gx + dir * boxW), PITCH_CY - boxH / 2, boxW, boxH);
    const sixW = 58;
    const sixH = 170;
    ctx.strokeRect(Math.min(gx, gx + dir * sixW), PITCH_CY - sixH / 2, sixW, sixH);
    ctx.beginPath();
    ctx.arc(gx + dir * 108, PITCH_CY, 5, 0, Math.PI * 2);
    ctx.fill();
    // Penalty arc.
    ctx.beginPath();
    ctx.arc(gx + dir * 108, PITCH_CY, 92, side === -1 ? -0.9 : Math.PI - 0.9, side === -1 ? 0.9 : Math.PI + 0.9);
    ctx.stroke();
  }
  for (const [cx, cy, a0, a1] of [
    [PITCH.left, PITCH.top, 0, Math.PI / 2],
    [PITCH.right, PITCH.top, Math.PI / 2, Math.PI],
    [PITCH.right, PITCH.bottom, Math.PI, Math.PI * 1.5],
    [PITCH.left, PITCH.bottom, Math.PI * 1.5, Math.PI * 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 12, a0, a1);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  for (const side of [-1, 1]) {
    const gx = side === -1 ? PITCH.left : PITCH.right;
    const backX = gx - side * GOAL_DEPTH;
    // Net: faint mesh behind the goal line.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    const x0 = Math.min(gx, backX);
    ctx.fillRect(x0, PITCH_CY - GOAL_HALF, GOAL_DEPTH, GOAL_HALF * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const x = x0 + (i / 4) * GOAL_DEPTH;
      ctx.beginPath();
      ctx.moveTo(x, PITCH_CY - GOAL_HALF);
      ctx.lineTo(x, PITCH_CY + GOAL_HALF);
      ctx.stroke();
    }
    for (let i = 0; i <= 6; i++) {
      const y = PITCH_CY - GOAL_HALF + (i / 6) * GOAL_HALF * 2;
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x0 + GOAL_DEPTH, y);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(gx, PITCH_CY - GOAL_HALF);
    ctx.lineTo(backX, PITCH_CY - GOAL_HALF);
    ctx.lineTo(backX, PITCH_CY + GOAL_HALF);
    ctx.lineTo(gx, PITCH_CY + GOAL_HALF);
    ctx.stroke();
  }
}

function drawPlayer(ctx, player, state) {
  const team = TEAMS[player.team];
  const isHuman = player.team === 'home' && player.slot === state.controlledSlot && state.phase === 'play';
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(player.x + 2, player.y + PLAYER_RADIUS - 2, PLAYER_RADIUS * 0.9, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled-player ring and arrow.
  if (isHuman) {
    const pulse = 1 + Math.sin(state.time * 6) * 0.08;
    ctx.strokeStyle = '#ffd43b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y, (PLAYER_RADIUS + 7) * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd43b';
    ctx.beginPath();
    ctx.moveTo(player.x, player.y - PLAYER_RADIUS - 20);
    ctx.lineTo(player.x - 7, player.y - PLAYER_RADIUS - 30);
    ctx.lineTo(player.x + 7, player.y - PLAYER_RADIUS - 30);
    ctx.closePath();
    ctx.fill();
  }
  // Body: kit circle with a darker belt, white number, facing tick.
  const bob = Math.sin(player.runPulse) * 1.5 * (Math.hypot(player.vx, player.vy) > 40 ? 1 : 0);
  ctx.fillStyle = team.kit;
  ctx.beginPath();
  ctx.arc(player.x, player.y + bob * 0.3, PLAYER_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.kitDark;
  ctx.beginPath();
  ctx.arc(player.x, player.y + bob * 0.3, PLAYER_RADIUS * 0.62, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.trim;
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), player.x, player.y + bob * 0.3 + 1);
  // Facing tick.
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(player.x, player.y);
  ctx.lineTo(player.x + player.facingX * (PLAYER_RADIUS + 5), player.y + player.facingY * (PLAYER_RADIUS + 5));
  ctx.stroke();
  // Goalkeeper gloves: white cuffs.
  if (player.role === 'GK') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(player.x - 12, player.y - PLAYER_RADIUS - 4, 7, 5);
    ctx.fillRect(player.x + 5, player.y - PLAYER_RADIUS - 4, 7, 5);
  }
  if (isHuman) {
    ctx.fillStyle = '#ffd43b';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('YOU', player.x, player.y - PLAYER_RADIUS - 34);
  }
  // Stamina arc under the human player.
  if (isHuman) {
    const frac = clamp(player.stamina / 100, 0, 1);
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER_RADIUS + 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = frac > 0.25 ? '#69db7c' : '#ff6b6b';
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER_RADIUS + 12, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
    ctx.stroke();
  }
}

function drawBall(ctx, state) {
  const ball = state.ball;
  const lift = ball.z;
  const shadowScale = clamp(1 - lift / 220, 0.45, 1);
  const drawY = ball.y - lift * 0.55;
  // Motion trail: a fading streak behind a fast ball.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 260 && ball.trail.length > 1) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(ball.trail[0].x, ball.trail[0].y - ball.trail[0].z * 0.55);
    for (const t of ball.trail) ctx.lineTo(t.x, t.y - t.z * 0.55);
    ctx.stroke();
  }
  // Shadow shrinks as the ball rises.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + BALL_RADIUS - 2, BALL_RADIUS * shadowScale, 4 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  // Ball: white with dark patches that spin with the roll.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, drawY, BALL_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#212529';
  for (let i = 0; i < 5; i++) {
    const a = ball.roll + (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(a) * 5.5, drawY + Math.sin(a) * 5.5, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#212529';
  ctx.beginPath();
  ctx.arc(ball.x, drawY, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(ball.x, drawY, BALL_RADIUS, 0, Math.PI * 2);
  ctx.stroke();
}

function drawScoreboard(ctx, state, muted) {
  ctx.fillStyle = 'rgba(10,16,24,0.88)';
  roundRect(ctx, 300, 8, 680, 56, 10);
  ctx.fill();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = TEAMS.home.kit;
  ctx.fillRect(312, 22, 18, 18);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('FOXES', 338, 32);
  ctx.fillStyle = TEAMS.away.kit;
  ctx.fillRect(312, 42, 18, 18);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('HERONS', 338, 52);
  // Scores.
  ctx.textAlign = 'center';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillStyle = '#ffd43b';
  ctx.fillText(`${state.score.home}  –  ${state.score.away}`, 530, 37);
  // Clock.
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(formatClock(state.clock), 668, 37);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#adb5bd';
  ctx.fillText('MATCH CLOCK', 668, 55);
  // Stamina of the controlled player.
  const human = state.players.find((p) => p.team === 'home' && p.slot === state.controlledSlot);
  const stamina = human ? human.stamina : 100;
  ctx.textAlign = 'left';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = '#adb5bd';
  ctx.fillText('STAMINA', 770, 22);
  ctx.fillStyle = '#343a40';
  ctx.fillRect(770, 30, 130, 10);
  ctx.fillStyle = stamina > 25 ? '#69db7c' : '#ff6b6b';
  ctx.fillRect(770, 30, 130 * clamp(stamina / 100, 0, 1), 10);
  ctx.fillStyle = '#adb5bd';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(muted ? 'M: SOUND OFF' : 'M: SOUND ON', 770, 55);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#adb5bd';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('SUNSET CUP', 968, 37);
}

function drawHintBar(ctx) {
  ctx.fillStyle = 'rgba(10,16,24,0.72)';
  roundRect(ctx, 240, VIEW_H - 32, 800, 24, 8);
  ctx.fill();
  ctx.fillStyle = '#e9ecef';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('WASD / ARROWS move  •  CLICK or J pass  •  RIGHT-CLICK or K shoot  •  SPACE sprint / press  •  P pause  •  R restart', VIEW_W / 2, VIEW_H - 20);
}

function drawAim(ctx, state, input) {
  if (state.phase !== 'play') return;
  const carrier = state.ball.owner;
  if (!carrier || carrier.team !== 'home') return;
  const human = state.players.find((p) => p.team === 'home' && p.slot === state.controlledSlot);
  if (carrier !== human) return;
  ctx.strokeStyle = 'rgba(255,212,59,0.55)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(carrier.x, carrier.y);
  ctx.lineTo(input.mouseX, input.mouseY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(255,212,59,0.9)';
  ctx.beginPath();
  ctx.arc(input.mouseX, input.mouseY, 5, 0, Math.PI * 2);
  ctx.fill();
}

function overlay(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(6,10,16,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = 'rgba(10,16,24,0.92)';
  roundRect(ctx, 340, 210, 600, 330, 16);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = accent;
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(title, VIEW_W / 2, 268);
  ctx.fillStyle = '#f1f3f5';
  ctx.font = '19px system-ui, sans-serif';
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 322 + i * 32));
}

export function drawGame(ctx, state, input, muted) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#13202e';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawCrowd(ctx, state);
  drawPitch(ctx);
  drawGoals(ctx);
  // Players sorted by y so nearer players overlap correctly.
  const ordered = [...state.players].sort((a, b) => a.y - b.y);
  for (const p of ordered) drawPlayer(ctx, p, state);
  drawBall(ctx, state);
  drawAim(ctx, state, input);
  drawScoreboard(ctx, state, muted);
  drawHintBar(ctx);

  if (state.phase === 'title') {
    overlay(ctx, 'SUNSET STRIKERS', [
      'Ember Foxes vs Azure Herons — a 2-minute cup tie under the lights.',
      'Dribble, pass, shoot. First whistle to full time, no throw-ins:',
      'the boards keep the ball in play so every second counts.',
      '',
      'Press ENTER or CLICK to kick off',
    ], '#ffd43b');
  } else if (state.phase === 'goal') {
    const scorer = TEAMS[state.lastScorer];
    ctx.fillStyle = 'rgba(6,10,16,0.35)';
    ctx.fillRect(0, 250, VIEW_W, 150);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd43b';
    ctx.font = 'bold 76px system-ui, sans-serif';
    ctx.fillText('GOAL!', VIEW_W / 2, 308);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(`${scorer.name} score — ${state.score.home} : ${state.score.away}`, VIEW_W / 2, 366);
  } else if (state.phase === 'paused') {
    overlay(ctx, 'PAUSED', ['Take a breath. The clock is stopped.', '', 'P to resume  •  R to restart the match'], '#74c0fc');
  } else if (state.phase === 'fulltime') {
    overlay(ctx, 'FULL TIME', [
      state.resultText,
      `Final score — Foxes ${state.score.home} : ${state.score.away} Herons`,
      `Passes ${state.stats.passes}  •  Shots ${state.stats.shots}  •  Tackles ${state.stats.tackles}`,
      '',
      'Press R or CLICK to play again',
    ], '#ffd43b');
  }
}
