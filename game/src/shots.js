// The screenshot scenes behind ?shot=start|play|end. Each one sets the world to
// a real state a session reaches, with the same seed, so the frame is what the
// game genuinely looks like at that moment: the title screen, four stars settled
// and the night half fallen, and the closing breathing cue.
import { SCREEN_BREATH } from './world.js';

/**
 * Set `world` to the named scene (start, play or end; any other name is start)
 * and return the screen to draw over it.
 */
export function stageShot(name, world) {
  world.reset(1);
  if (name === 'play') {
    world.begin();
    for (let i = 0; i < 4; i += 1) world.settleInstant(world.shards[i]);
    world.dialAngle = 0.9;
    return world.screen;
  }
  if (name === 'end') {
    world.begin();
    for (let i = 0; i < 8; i += 1) world.settleInstant(world.shards[i]);
    world.beginBreath();
    world.breathTime = 2.0;
    world.breathFade = 1;
    return SCREEN_BREATH;
  }
  return world.screen;
}
