// Lullock's entry point: build the world, wire the sound and the controls, and
// run the slow loop. With ?shot=start|play|end in the URL it stages one screenshot
// scene instead and draws a single fixed frame, so the maker can capture exactly
// what a real session looks like at that moment.
import { LullockAudio } from './audio.js';
import { attachInput } from './input.js';
import { LullockRenderer } from './render.js';
import { stageShot } from './shots.js';
import { LullockWorld } from './world.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number(params.get('seed'));
const seed = Number.isFinite(seedParam) && seedParam > 0 ? seedParam : (Date.now() % 100000) | 0;

const world = new LullockWorld(seed);
const audio = new LullockAudio();
const renderer = new LullockRenderer(canvas);
const keys = attachInput(canvas, world, audio, beginSession);

function beginSession() {
  if (!world.begin()) return;
  audio.ensure();
  audio.startPad();
  status.textContent = 'Lullock: turn the dial slowly and settle each glowing star at the cradle.';
}

function resize() {
  renderer.resize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', resize);
resize();

// Exposed for the maker's own checks: the live world, nothing more.
window.__lullock = { world };

if (shotName) {
  stageShot(shotName, world);
  renderer.draw(world, 3.0);
  window.__lullockShotReady = true;
} else {
  let last = performance.now();
  let lastBreath = -1;
  let lastOutBreath = -1;
  function frame(now) {
    const dt = (now - last) / 1000;
    last = now;
    world.update(dt, keys);
    if (world.screen === 'breath') {
      // One soft swell as each breath begins, and a softer one as it turns to breathe out.
      const index = world.breathIndex();
      if (index !== lastBreath) {
        lastBreath = index;
        audio.breathSwell(4, 0.06);
      }
      const outIndex = world.breathPhase() >= 0.5 ? index : -1;
      if (outIndex !== -1 && outIndex !== lastOutBreath) {
        lastOutBreath = outIndex;
        audio.breathSwell(4, 0.035);
      }
    }
    renderer.draw(world, now / 1000);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
