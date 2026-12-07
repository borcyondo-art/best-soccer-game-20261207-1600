// Sunset Strikers: tuning constants and team definitions. One job only:
// every number the rest of the game reads, in one place.

export const VIEW_W = 1280;
export const VIEW_H = 800;

// The pitch, in canvas pixels. The HUD bar sits above PITCH.top and the
// crowd stands sit above and below it.
export const PITCH = { left: 60, right: 1220, top: 110, bottom: 760 };
export const PITCH_CX = (PITCH.left + PITCH.right) / 2;
export const PITCH_CY = (PITCH.top + PITCH.bottom) / 2;
export const GOAL_HALF = 78; // half the width of a goal mouth
export const GOAL_DEPTH = 26;
export const GOAL_LINE_TOLERANCE = 70; // ball height under which a crossing counts

export const MATCH_SECONDS = 120;
export const PLAYER_RADIUS = 16;
export const BALL_RADIUS = 9;
export const CONTROL_RADIUS = 24; // how close a player must be to trap a loose ball
export const TACKLE_RADIUS = 27;
export const TACKLE_COOLDOWN = 0.9;

export const WALK_SPEED = 238;
export const SPRINT_SPEED = 318;
export const AI_SPEED = 246;
export const GK_SPEED = 265;
export const DRIBBLE_SPEED = 228;

export const PASS_SPEED_MIN = 340;
export const PASS_SPEED_MAX = 560;
export const SHOT_SPEED = 720;
export const SHOT_LIFT = 300;
export const BALL_GRAVITY = 980;
export const BALL_GROUND_FRICTION = 1.55; // exponential decay per second on the ground
export const BALL_AIR_DRAG = 0.12;

export const STAMINA_MAX = 100;
export const STAMINA_SPRINT_DRAIN = 34; // per second
export const STAMINA_REGEN = 22; // per second
export const STAMINA_TIRED_BELOW = 25; // below this, sprint does nothing

// Original teams, invented for this game. No commercial club, kit or name.
export const TEAMS = {
  home: {
    key: 'home',
    name: 'Ember Foxes',
    short: 'FOX',
    kit: '#e8590c',
    kitDark: '#a63d00',
    trim: '#fff4e6',
    attacks: 1, // attacks the right-hand goal
    goalX: PITCH.left,
  },
  away: {
    key: 'away',
    name: 'Azure Herons',
    short: 'HER',
    kit: '#1971c2',
    kitDark: '#0d4a86',
    trim: '#e7f5ff',
    attacks: -1, // attacks the left-hand goal
    goalX: PITCH.right,
  },
};

// Base formation spots, as fractions across (0..1) and down (0..1) the pitch,
// written for the home team attacking right. Away spots are mirrored.
export const FORMATION = [
  { x: 0.06, y: 0.5, role: 'GK' },
  { x: 0.26, y: 0.26, role: 'DF' },
  { x: 0.26, y: 0.74, role: 'DF' },
  { x: 0.46, y: 0.5, role: 'MF' },
  { x: 0.64, y: 0.5, role: 'FW' },
];

export const PLAYER_NUMBERS = [1, 4, 5, 8, 9];

// Small deterministic RNG so the crowd and the posed screenshots are stable.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(value, lo, hi) {
  return value < lo ? lo : value > hi ? hi : value;
}

export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function formatClock(secondsLeft) {
  const total = Math.max(0, Math.ceil(secondsLeft));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}
