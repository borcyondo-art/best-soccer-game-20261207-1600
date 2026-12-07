// Sunset Strikers: posed states for the entry screenshots. One job only:
// arrange a real game state (same players, same ball, same renderer) at a
// chosen moment, then freeze the loop so the capture is a true render of
// the game's own code. ?shot=start|play|goal|end&seed=1

import { PITCH, PITCH_CY } from './config.js';
import { resetKickoff } from './state.js';

function place(state, teamKey, slot, x, y) {
  const p = state.players.find((q) => q.team === teamKey && q.slot === slot);
  p.x = x;
  p.y = y;
  p.vx = 0;
  p.vy = 0;
  p.stamina = 100;
  return p;
}

export function poseShot(state, shot) {
  state.frozen = true;
  state.time = 1.2; // fixed, so the crowd and rings render identically
  state.ball.trail = [];
  if (shot === 'start') {
    resetKickoff(state, 'home');
    state.phase = 'play';
    state.clock = 120;
    state.score.home = 0;
    state.score.away = 0;
    state.crowdExcitement = 0.25;
  } else if (shot === 'play') {
    resetKickoff(state, 'home');
    state.phase = 'play';
    state.clock = 67;
    state.score.home = 1;
    state.score.away = 0;
    // Midfield move: a Fox midfielder carries the ball up the left channel
    // with a Heron pressing and a teammate making the forward run.
    const carrier = place(state, 'home', 3, 560, 330);
    state.ball.owner = carrier;
    state.ball.x = 560;
    state.ball.y = 330;
    place(state, 'home', 4, 760, 300);
    place(state, 'home', 1, 380, 240);
    place(state, 'home', 2, 380, 560);
    place(state, 'away', 3, 610, 360);
    place(state, 'away', 4, 800, 420);
    place(state, 'away', 1, 950, 300);
    place(state, 'away', 0, 1196, PITCH_CY);
    // A pass in flight, with its trail, shows the ball travelling.
    state.ball.owner = null;
    state.ball.vx = 420;
    state.ball.vy = -60;
    state.ball.z = 0;
    state.ball.x = 640;
    state.ball.y = 318;
    state.ball.roll = 2.1;
    state.ball.trail = [
      { x: 560, y: 330, z: 0 },
      { x: 585, y: 326, z: 0 },
      { x: 610, y: 322, z: 0 },
      { x: 640, y: 318, z: 0 },
    ];
    state.crowdExcitement = 0.4;
  } else if (shot === 'goal') {
    resetKickoff(state, 'home');
    state.phase = 'goal';
    state.goalTimer = 1.4;
    state.lastScorer = 'home';
    state.clock = 42;
    state.score.home = 2;
    state.score.away = 1;
    // The ball is inside the right-hand goal; the scorer wheels away.
    state.ball.owner = null;
    state.ball.x = PITCH.right + 12;
    state.ball.y = PITCH_CY - 30;
    state.ball.z = 0;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.trail = [
      { x: 1080, y: PITCH_CY - 60, z: 12 },
      { x: 1140, y: PITCH_CY - 45, z: 6 },
      { x: 1200, y: PITCH_CY - 34, z: 0 },
      { x: PITCH.right + 12, y: PITCH_CY - 30, z: 0 },
    ];
    place(state, 'home', 4, 1060, PITCH_CY + 40);
    place(state, 'away', 0, 1206, PITCH_CY + 30);
    state.crowdExcitement = 1;
  } else if (shot === 'end') {
    resetKickoff(state, 'home');
    state.phase = 'fulltime';
    state.clock = 0;
    state.score.home = 3;
    state.score.away = 2;
    state.resultText = 'EMBER FOXES WIN!';
    state.stats.passes = 18;
    state.stats.shots = 11;
    state.stats.tackles = 7;
    state.crowdExcitement = 0.7;
  } else {
    state.frozen = false;
  }
}
