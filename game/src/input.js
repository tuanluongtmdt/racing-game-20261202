// Keyboard input: arrows and WASD drive, Enter confirms, P pauses,
// R recovers a car that has gone off into the trees.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RECOVER = 4;

const KEY_ACTIONS = {
  Enter: ACTION_CONFIRM,
  ' ': ACTION_CONFIRM,
  p: ACTION_PAUSE,
  P: ACTION_PAUSE,
  r: ACTION_RECOVER,
  R: ACTION_RECOVER,
};

export function createInput() {
  const held = new Set();
  let queuedActions = 0;

  function onKeyDown(event) {
    const action = KEY_ACTIONS[event.key];
    if (action !== undefined) queuedActions |= action;
    // Arrow keys and Space scroll the page by default; the game owns them.
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
      event.preventDefault();
    }
    held.add(event.key.toLowerCase());
  }

  function onKeyUp(event) {
    held.delete(event.key.toLowerCase());
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  function down(...keys) {
    return keys.some((key) => held.has(key));
  }

  return {
    // Driving input for this frame: throttle -1..1, steer -1..1, brake flag.
    drive() {
      return {
        throttle: down('arrowup', 'w') ? 1 : down('arrowdown', 's') ? -1 : 0,
        steer: down('arrowleft', 'a') ? -1 : down('arrowright', 'd') ? 1 : 0,
        brake: down(' '),
      };
    },
    takeActions() {
      const actions = queuedActions;
      queuedActions = 0;
      return actions;
    },
  };
}
