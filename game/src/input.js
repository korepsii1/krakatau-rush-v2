// Keyboard and mouse, in one place. Driving is arrows or WASD, Space is the
// handbrake, P pauses, M mutes, Enter confirms. The mouse clicks the menu cards
// (track and car picks) and any button; the renderer tells this module where the
// clickable regions are each frame, and this module reports which one was hit.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_LEFT = 8;
export const ACTION_RIGHT = 16;

/** Fresh input state, bound to `canvas`. */
export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let clicked = null;
  let mouse = { x: 0, y: 0 };
  /** { x, y, width, height, id } regions the renderer registered this frame. */
  let regions = [];

  function keyName(event) {
    return event.key.length === 1 ? event.key.toLowerCase() : event.key;
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();
    if (event.repeat) return;
    keys.add(keyName(event));
    if (event.key === 'Enter' || event.key === ' ') actions |= ACTION_CONFIRM;
    if (event.key === 'p' || event.key === 'P' || event.key === 'Escape') actions |= ACTION_PAUSE;
    if (event.key === 'm' || event.key === 'M') actions |= ACTION_MUTE;
    if (event.key === 'ArrowLeft' || event.key === 'a') actions |= ACTION_LEFT;
    if (event.key === 'ArrowRight' || event.key === 'd') actions |= ACTION_RIGHT;
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(keyName(event));
  });
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse = {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  });
  canvas.addEventListener('click', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    for (const region of regions) {
      if (x >= region.x && x <= region.x + region.width && y >= region.y && y <= region.y + region.height) {
        clicked = region.id;
        return;
      }
    }
    clicked = 'canvas';
  });

  /** The driving input for this frame: throttle -1..1, steer -1..1, handbrake. */
  function drive() {
    const up = keys.has('ArrowUp') || keys.has('w');
    const down = keys.has('ArrowDown') || keys.has('s');
    const left = keys.has('ArrowLeft') || keys.has('a');
    const right = keys.has('ArrowRight') || keys.has('d');
    return {
      throttle: up ? 1 : down ? -1 : 0,
      steer: (left ? -1 : 0) + (right ? 1 : 0),
      handbrake: keys.has(' '),
    };
  }

  /** Actions queued since the last call; each is reported once. */
  function takeActions() {
    const taken = actions;
    actions = 0;
    return taken;
  }

  /** The id of the region clicked since the last call, or null. */
  function takeClick() {
    const taken = clicked;
    clicked = null;
    return taken;
  }

  /** The renderer calls this every frame with the clickable regions it drew. */
  function setRegions(next) {
    regions = next;
  }

  return { drive, takeActions, takeClick, setRegions, mouse: () => mouse };
}
