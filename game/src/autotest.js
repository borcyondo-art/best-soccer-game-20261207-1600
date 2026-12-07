// Sunset Strikers: headless self-test (?autotest=1). One job only: drive the
// real update loop through a full AI-vs-AI match and a scripted shot on
// goal, and report plain numbers the test runner can read from the page.
// No rendering, no sound, no network.

import { PITCH, PITCH_CY, MATCH_SECONDS } from './config.js';
import { createState, resetKickoff } from './state.js';
import { updateGame } from './update.js';

function stubInput() {
  return {
    keys: new Set(),
    mouseX: 640,
    mouseY: 400,
    mouseDown: false,
    passQueued: false,
    shootQueued: false,
    startQueued: false,
    pauseQueued: false,
    restartQueued: false,
    muteQueued: false,
  };
}

function noQueues() {
  return { pass: false, shoot: false, start: false, pause: false, restart: false, mute: false };
}

export function runAutoTest() {
  const input = stubInput();
  const queues = noQueues();
  const report = {
    fullMatchSteps: 0,
    fullMatchPhase: '',
    fullMatchScore: null,
    fullMatchClock: null,
    ballOutOfBounds: 0,
    playerOutOfBounds: 0,
    scriptedGoalScored: false,
    scriptedGoalSteps: 0,
    errors: [],
  };
  try {
    // Scenario 1: a full match, AI driving both teams, fixed 60 Hz steps.
    const state = createState();
    state.aiBoth = true;
    state.phase = 'play';
    const dt = 1 / 60;
    const maxSteps = Math.ceil(MATCH_SECONDS * 60) + 60 * 60; // goal celebrations do not tick the clock
    for (let i = 0; i < maxSteps; i++) {
      updateGame(state, input, queues, dt);
      report.fullMatchSteps += 1;
      const ball = state.ball;
      if (
        ball.x < PITCH.left - 30 || ball.x > PITCH.right + 30 ||
        ball.y < PITCH.top - 4 || ball.y > PITCH.bottom + 4
      ) {
        report.ballOutOfBounds += 1;
      }
      for (const p of state.players) {
        if (
          p.x < PITCH.left - 30 || p.x > PITCH.right + 30 ||
          p.y < PITCH.top - 4 || p.y > PITCH.bottom + 4
        ) {
          report.playerOutOfBounds += 1;
        }
      }
      if (state.phase === 'fulltime') break;
    }
    report.fullMatchPhase = state.phase;
    report.fullMatchScore = { ...state.score };
    report.fullMatchClock = state.clock;
    report.fullMatchStats = { ...state.stats };

    // Scenario 2: scripted shots on goal. A Fox forward carries the ball
    // near the Herons' goal and shoots for the far corner; the keeper
    // rightly saves a shot straight at him, so aim wide and allow a
    // second attempt from the other corner.
    const s2 = createState();
    s2.aiBoth = false;
    s2.phase = 'play';
    let scored = false;
    let totalSteps = 0;
    const corners = [-58, 58];
    for (let attempt = 0; attempt < corners.length && !scored; attempt++) {
      resetKickoff(s2, 'home');
      s2.phase = 'play';
      s2.clock = MATCH_SECONDS;
      const shooter = s2.players.find((p) => p.team === 'home' && p.slot === 4);
      shooter.x = PITCH.right - 170;
      shooter.y = PITCH_CY - corners[attempt];
      shooter.facingX = 1;
      shooter.facingY = 0;
      s2.ball.owner = shooter;
      // One settle step so the ball snaps to the carrier's feet before the
      // shot: teleporting the carrier leaves the ball at its old spot
      // until the carry branch runs, and a shot from the stale spot
      // would fly from the wrong place.
      updateGame(s2, input, noQueues(), dt);
      for (let i = 0; i < 150; i++) {
        const q = { ...noQueues(), shoot: s2.ball.owner === shooter };
        // Aim the scripted shot at the far corner, away from the keeper.
        input.mouseX = PITCH.right;
        input.mouseY = PITCH_CY + corners[attempt];
        const before = s2.score.home;
        updateGame(s2, input, q, dt);
        totalSteps += 1;
        if (s2.score.home > before) {
          scored = true;
          break;
        }
        if (s2.phase !== 'play') break;
      }
    }
    report.scriptedGoalScored = scored;
    report.scriptedGoalSteps = totalSteps;
  } catch (err) {
    report.errors.push(String(err && err.message ? err.message : err));
  }
  return report;
}
