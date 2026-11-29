// Lullock's controls: drag the dial with the mouse, hold the arrow keys to turn
// it, press Space (or tap the glowing star) to settle it. Everything is slow on
// purpose: drags are capped, keys turn at a gentle pace, and there is no way to
// hurry the session.
import { dialLayout } from './config.js';
import { wrapAngle } from './random.js';
import { SCREEN_DONE, SCREEN_PLAY, SCREEN_TITLE } from './world.js';

/** Pointer angle around the dial centre, for turning the dial by dragging. */
function pointerAngle(event, canvas, layout) {
  const rect = canvas.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  return Math.atan2(y - layout.cy, x - layout.cx);
}

export function attachInput(canvas, world, audio, onBegin) {
  const keys = { left: false, right: false };
  let lastAngle = null;
  let lastMoveAt = 0;
  let lastDelta = 0;

  function layout() {
    return dialLayout(canvas.clientWidth, canvas.clientHeight);
  }

  canvas.addEventListener('pointerdown', (event) => {
    audio.ensure();
    if (world.screen === SCREEN_TITLE) {
      onBegin();
      return;
    }
    if (world.screen !== SCREEN_PLAY) return;
    world.dragging = true;
    lastAngle = pointerAngle(event, canvas, layout());
    lastMoveAt = performance.now();
    canvas.setPointerCapture(event.pointerId);
  });

  canvas.addEventListener('pointermove', (event) => {
    if (!world.dragging || lastAngle === null) return;
    const angle = pointerAngle(event, canvas, layout());
    const delta = wrapAngle(angle - lastAngle);
    const now = performance.now();
    const dt = Math.max((now - lastMoveAt) / 1000, 0.001);
    lastDelta = delta / dt;
    lastMoveAt = now;
    lastAngle = angle;
    world.rotateBy(delta);
  });

  function endDrag() {
    if (!world.dragging) return;
    world.dragging = false;
    // A gentle coast after a flick, never a spin.
    world.spin = Math.max(-0.8, Math.min(0.8, lastDelta * 0.25));
    lastAngle = null;
  }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  canvas.addEventListener('click', () => {
    if (world.screen === SCREEN_PLAY && world.activeDistance() < 0.5) {
      settle();
    }
  });

  function settle() {
    if (!world.trySettle()) return;
    audio.chime(world.settledCount - 1);
    audio.setDusk(world.duskTarget);
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat && event.code !== 'ArrowLeft' && event.code !== 'ArrowRight') return;
    if (world.screen === SCREEN_TITLE) {
      audio.ensure();
      onBegin();
      return;
    }
    if (event.code === 'ArrowLeft' || event.code === 'KeyA') keys.left = true;
    if (event.code === 'ArrowRight' || event.code === 'KeyD') keys.right = true;
    if (event.code === 'Space' || event.code === 'Enter') {
      event.preventDefault();
      if (world.screen === SCREEN_PLAY) settle();
    }
    if (event.code === 'KeyR' && world.screen === SCREEN_DONE) world.restart();
  });
  window.addEventListener('keyup', (event) => {
    if (event.code === 'ArrowLeft' || event.code === 'KeyA') keys.left = false;
    if (event.code === 'ArrowRight' || event.code === 'KeyD') keys.right = false;
  });

  return keys;
}
