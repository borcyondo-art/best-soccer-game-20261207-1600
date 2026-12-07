// Sunset Strikers: wiring. One job only: boot the canvas, run the frame
// loop, turn queued actions into sounds and phase changes, and host the
// ?shot= and ?autotest= modes the screenshots and tests use.

import { VIEW_W, VIEW_H } from './config.js';
import { createState, resetKickoff } from './state.js';
import { createInput, consumeQueues } from './input.js';
import { updateGame } from './update.js';
import { drawGame } from './render.js';
import { poseShot } from './shots.js';
import { runAutoTest } from './autotest.js';
import {
  unlockAudio,
  toggleMute,
  isMuted,
  playKick,
  playBounce,
  playWhistle,
  playClick,
  playTackle,
  startCheer,
} from './audio.js';

const params = new URLSearchParams(window.location.search);
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);
const state = createState();

function drainEvents() {
  for (const event of state.events) {
    if (event.type === 'kick') playKick(event.power || 0.6);
    if (event.type === 'bounce') playBounce();
    if (event.type === 'tackle') playTackle();
    if (event.type === 'whistle-long') playWhistle(true);
    if (event.type === 'goal') {
      playWhistle(false);
      startCheer();
    }
  }
  state.events.length = 0;
}

function applyQueues(queues) {
  if (queues.mute) toggleMute();
  if (queues.restart && (state.phase === 'fulltime' || state.phase === 'paused' || state.phase === 'play')) {
    const fresh = createState();
    fresh.phase = 'play';
    Object.assign(state, fresh);
    playClick();
    return;
  }
  if (state.phase === 'title' && queues.start) {
    state.phase = 'play';
    unlockAudio();
    playWhistle(false);
    playClick();
    return;
  }
  if (state.phase === 'fulltime' && queues.start) {
    const fresh = createState();
    fresh.phase = 'play';
    Object.assign(state, fresh);
    playClick();
    return;
  }
  if (state.phase === 'play' && queues.pause) {
    state.phase = 'paused';
    state.phaseBeforePause = 'play';
    playClick();
    return;
  }
  if (state.phase === 'paused' && queues.pause) {
    state.phase = 'play';
    playClick();
  }
}

// Screenshot pose mode: arrange the state, then render it frozen.
const shot = params.get('shot');
if (shot) {
  poseShot(state, shot);
  drawGame(ctx, state, input, isMuted());
  document.title = `Sunset Strikers — ${shot}`;
} else if (params.has('autotest')) {
  // Headless self-test: run the real loop, publish plain numbers.
  const report = runAutoTest();
  const el = document.getElementById('autotest-result');
  if (el) el.textContent = JSON.stringify(report);
  document.title = 'AUTOTEST DONE';
  drawGame(ctx, state, input, isMuted());
} else {
  let last = performance.now();
  canvas.addEventListener('pointerdown', unlockAudio, { once: false });
  window.addEventListener('keydown', unlockAudio, { once: false });

  function frame(now) {
    const dt = Math.min((now - last) / 1000, 1 / 30);
    last = now;
    const queues = consumeQueues(input);
    applyQueues(queues);
    if (state.phase === 'play' || state.phase === 'goal') {
      updateGame(state, input, queues, dt);
      drainEvents();
    } else {
      // Idle animation on the title / full-time screens.
      state.time += dt;
      state.events.length = 0;
    }
    drawGame(ctx, state, input, isMuted());
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

void VIEW_W;
void VIEW_H;
void resetKickoff;
