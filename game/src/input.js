// Keyboard, mouse and touch input. WASD / arrow keys hold a direction,
// Shift sprints, C drops chalk, H spends a golden-thread hint, P pauses,
// M mutes, R restarts the wing. Clicking or tapping a corridor walks the
// surveyor there along the shortest open route; right-click chalks a cell.

const KEY_DIRECTIONS = {
  ArrowUp: 'north', KeyW: 'north',
  ArrowRight: 'east', KeyD: 'east',
  ArrowDown: 'south', KeyS: 'south',
  ArrowLeft: 'west', KeyA: 'west',
};

export function createInput(canvas, hooks) {
  const held = [];
  const input = {
    direction: null,
    sprinting: false,
    paused: false,
  };

  function refresh() {
    input.direction = held.length > 0 ? held[held.length - 1] : null;
  }

  window.addEventListener('keydown', (event) => {
    const dir = KEY_DIRECTIONS[event.code];
    if (dir) {
      event.preventDefault();
      if (!held.includes(dir)) held.push(dir);
      refresh();
      hooks.onFirstInput();
      return;
    }
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') input.sprinting = true;
    if (event.repeat) return;
    switch (event.code) {
      case 'KeyC': hooks.onChalkKey(); break;
      case 'KeyH': hooks.onHint(); break;
      case 'KeyM': hooks.onMute(); break;
      case 'KeyR': hooks.onRestart(); break;
      case 'KeyP': case 'Escape': input.paused = !input.paused; hooks.onPause(input.paused); break;
      case 'Enter': case 'Space': event.preventDefault(); hooks.onConfirm(); break;
      default: break;
    }
  });

  window.addEventListener('keyup', (event) => {
    const dir = KEY_DIRECTIONS[event.code];
    if (dir) {
      const i = held.indexOf(dir);
      if (i >= 0) held.splice(i, 1);
      refresh();
    }
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') input.sprinting = false;
  });

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  canvas.addEventListener('pointerdown', (event) => {
    hooks.onFirstInput();
    const point = canvasPoint(event);
    if (event.button === 2) hooks.onChalkAt(point);
    else hooks.onTap(point);
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('touchmove', (event) => event.preventDefault(), { passive: false });

  return input;
}
