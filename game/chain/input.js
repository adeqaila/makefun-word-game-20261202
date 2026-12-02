// Keyboard and pointer input. Held keys are not needed here (typing is the game);
// one-shot presses are queued as bit flags and taken once by the loop, so a press
// between two frames is never lost and never counted twice. Pointer clicks hit the
// buttons the renderer drew last frame (their rects are handed in each frame).
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_HINT = 4;
export const ACTION_PRESS_ON = 8;

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['Escape']);
// NOTE: hint / press-on must NEVER be letter keys: typing a word that contains
// the letter would fire the action mid-word (typing "process" once armed PRESS ON
// and broke 2 planks). Digits cannot be typed as letters, so they are safe.
const HINT = new Set(['Digit1']);
const PRESS_ON = new Set(['Digit2']);

export function createInput(canvas, getButtons) {
  let actions = 0;
  let typed = '';
  let onType = null;
  let onBackspace = null;
  let onPlace = null;

  window.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
      event.preventDefault();
    } else if (HINT.has(event.code)) {
      if (!event.repeat) actions |= ACTION_HINT;
      event.preventDefault();
    } else if (PRESS_ON.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PRESS_ON;
      event.preventDefault();
    } else if (event.code === 'Backspace') {
      if (onBackspace) onBackspace();
      event.preventDefault();
    } else if (/^Key[A-Z]$/.test(event.code) && onType) {
      onType(event.code.slice(3).toLowerCase());
      event.preventDefault();
    }
  });

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = (event.clientX - rect.left) * scaleX;
    const y = (event.clientY - rect.top) * scaleY;
    // Buttons are drawn in the 1280x720 logical field; convert the click into it.
    const fieldX = x / (canvas.width / 1280);
    const fieldY = y / (canvas.height / 720);
    const buttons = getButtons();
    for (const button of buttons) {
      if (fieldX >= button.x && fieldX <= button.x + button.w &&
          fieldY >= button.y && fieldY <= button.y + button.h) {
        if (button.id === 'place' && onPlace) onPlace();
        else if (button.id === 'hint') actions |= ACTION_HINT;
        else if (button.id === 'pressOn') actions |= ACTION_PRESS_ON;
        else if (button.id === 'confirm') actions |= ACTION_CONFIRM;
        else if (button.id.startsWith('hintword:') && onPlace) onPlace(button.id.slice(9));
        return;
      }
    }
    // Clicking anywhere else on the play screen is a confirm (start / restart).
    actions |= ACTION_CONFIRM;
  });

  return {
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    setHandlers(handlers) {
      onType = handlers.onType ?? null;
      onBackspace = handlers.onBackspace ?? null;
      onPlace = handlers.onPlace ?? null;
    },
  };
}
