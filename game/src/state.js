// Sunset Strikers: match state. One job only: build a fresh match and reset
// it for a kickoff after a goal.

import {
  PITCH,
  MATCH_SECONDS,
  FORMATION,
  PLAYER_NUMBERS,
  TEAMS,
  mulberry32,
} from './config.js';

function formationPoint(teamKey, slot, ballX) {
  const f = FORMATION[slot];
  // The whole shape leans toward the ball, so the match reads as a team
  // moving together instead of five dots standing on spots.
  const lean = (ballX - (PITCH.left + PITCH.right) / 2) / (PITCH.right - PITCH.left);
  const fx = teamKey === 'home' ? f.x : 1 - f.x;
  const x = PITCH.left + (fx + lean * 0.14) * (PITCH.right - PITCH.left);
  const y = PITCH.top + f.y * (PITCH.bottom - PITCH.top);
  return { x, y };
}

export function makePlayer(teamKey, slot) {
  const spot = formationPoint(teamKey, slot, (PITCH.left + PITCH.right) / 2);
  return {
    team: teamKey,
    slot,
    role: FORMATION[slot].role,
    number: PLAYER_NUMBERS[slot],
    x: spot.x,
    y: spot.y,
    vx: 0,
    vy: 0,
    facingX: teamKey === 'home' ? 1 : -1,
    facingY: 0,
    stamina: 100,
    tackleCooldown: 0,
    decisionCooldown: 0,
    dive: 0, // goalkeeper lunge timer
    diveX: 0,
    diveY: 0,
    runPulse: 0,
  };
}

export function createState() {
  const players = [];
  for (const teamKey of ['home', 'away']) {
    for (let slot = 0; slot < 5; slot++) players.push(makePlayer(teamKey, slot));
  }
  const rng = mulberry32(20261207);
  const crowd = [];
  for (let i = 0; i < 520; i++) {
    crowd.push({
      x: rng(),
      y: rng(),
      hue: rng(),
      phase: rng() * Math.PI * 2,
      stand: i % 2, // 0 = top stand, 1 = bottom stand
    });
  }
  const state = {
    players,
    ball: { x: (PITCH.left + PITCH.right) / 2, y: (PITCH.top + PITCH.bottom) / 2, z: 0, vx: 0, vy: 0, vz: 0, owner: null, roll: 0, trail: [], safeUntil: 0 },
    score: { home: 0, away: 0 },
    clock: MATCH_SECONDS,
    phase: 'title', // title | play | goal | fulltime | paused
    phaseBeforePause: 'play',
    goalTimer: 0,
    lastScorer: null,
    time: 0,
    crowd,
    crowdExcitement: 0,
    controlledSlot: 4, // the Fox the human drives; recomputed as play moves
    passTarget: null, // the teammate a pass is travelling to
    stats: { passes: 0, shots: 0, tackles: 0, goals: 0 },
    events: [], // drained once per frame by the loop (sounds, banners)
    frozen: false, // posed screenshot mode: render, never update
    aiBoth: false, // automated test mode: the AI drives both teams
    resultText: '',
  };
  resetKickoff(state, 'home');
  state.phase = 'title';
  return state;
}

// Put everyone on their formation spots and give the named team the ball at
// the centre spot. Used at kickoff and after every goal.
export function resetKickoff(state, possessingTeam) {
  const cx = (PITCH.left + PITCH.right) / 2;
  const cy = (PITCH.top + PITCH.bottom) / 2;
  for (const p of state.players) {
    const spot = formationPoint(p.team, p.slot, cx);
    p.x = spot.x;
    p.y = spot.y;
    p.vx = 0;
    p.vy = 0;
    p.facingX = p.team === 'home' ? 1 : -1;
    p.facingY = 0;
    p.tackleCooldown = 0;
    p.dive = 0;
    // The possessing team's forward starts on the ball; the other team's
    // forward waits in its own half, outside the centre circle.
    if (p.slot === 4) {
      const attackDir = p.team === 'home' ? 1 : -1;
      if (p.team === possessingTeam) {
        p.x = cx - attackDir * 16;
        p.y = cy;
      } else {
        p.x = cx - attackDir * 150;
        p.y = cy + 26;
      }
    }
  }
  const carrier = state.players.find((p) => p.team === possessingTeam && p.slot === 4);
  state.ball.owner = carrier;
  state.ball.x = cx;
  state.ball.y = cy;
  state.ball.z = 0;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.vz = 0;
  state.ball.trail = [];
  state.ball.safeUntil = state.time + 1.2; // kickoff grace: the possessing team gets a moment to play out
  state.passTarget = null;
  state.controlledSlot = 4;
}

export function teamOf(state, teamKey) {
  return state.players.filter((p) => p.team === teamKey);
}

export function teamName(teamKey) {
  return TEAMS[teamKey].name;
}
