// Sunset Strikers: keyboard + mouse input. One job only: collect the current
// held keys, the mouse position in canvas pixels, and one-shot action queues
// the game loop consumes (pass, shoot, start, pause, restart, mute).

export function createInput(canvas) {
  const input = {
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

  function canvasPoint(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  window.addEventListener('keydown', (event) => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    input.keys.add(key);
    if (key === 'j') input.passQueued = true;
    if (key === 'k') input.shootQueued = true;
    if (key === 'Enter') input.startQueued = true;
    if (key === 'p' || key === 'P') input.pauseQueued = true;
    if (key === 'r' || key === 'R') input.restartQueued = true;
    if (key === 'm' || key === 'M') input.muteQueued = true;
  });

  window.addEventListener('keyup', (event) => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    input.keys.delete(key);
  });

  window.addEventListener('blur', () => {
    input.keys.clear();
    input.mouseDown = false;
  });

  canvas.addEventListener('mousemove', (event) => {
    const p = canvasPoint(event.clientX, event.clientY);
    input.mouseX = p.x;
    input.mouseY = p.y;
  });

  canvas.addEventListener('mousedown', (event) => {
    const p = canvasPoint(event.clientX, event.clientY);
    input.mouseX = p.x;
    input.mouseY = p.y;
    input.mouseDown = true;
    if (event.button === 0) input.passQueued = true;
    if (event.button === 2) input.shootQueued = true;
  });

  window.addEventListener('mouseup', () => {
    input.mouseDown = false;
  });

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  // Tapping / clicking anywhere on the title screen also kicks off.
  canvas.addEventListener('click', () => {
    input.startQueued = true;
  });

  return input;
}

// Held movement direction, normalised. WASD and arrow keys both work.
export function moveDirection(input) {
  let x = 0;
  let y = 0;
  if (input.keys.has('a') || input.keys.has('ArrowLeft')) x -= 1;
  if (input.keys.has('d') || input.keys.has('ArrowRight')) x += 1;
  if (input.keys.has('w') || input.keys.has('ArrowUp')) y -= 1;
  if (input.keys.has('s') || input.keys.has('ArrowDown')) y += 1;
  if (x !== 0 && y !== 0) {
    const len = Math.hypot(x, y);
    x /= len;
    y /= len;
  }
  return { x, y };
}

export function sprintHeld(input) {
  return input.keys.has(' ') || input.keys.has('Shift');
}

export function consumeQueues(input) {
  const queues = {
    pass: input.passQueued,
    shoot: input.shootQueued,
    start: input.startQueued,
    pause: input.pauseQueued,
    restart: input.restartQueued,
    mute: input.muteQueued,
  };
  input.passQueued = false;
  input.shootQueued = false;
  input.startQueued = false;
  input.pauseQueued = false;
  input.restartQueued = false;
  input.muteQueued = false;
  return queues;
}
