// Lullock's rules: one slow turning dial, eight stars to settle, then a breathing
// cue. There is no score, no timer and no fail state. The dial turns only as fast
// as the player turns it, and the night (dusk) deepens one eighth with every star
// that finds its place in the sky.
import {
  BREATH_CYCLES,
  BREATH_FADE_SECONDS,
  BREATH_IN_SECONDS,
  BREATH_OUT_SECONDS,
  CRADLE_ANGLE,
  DRIFT_SECONDS,
  MAX_SPIN,
  SHARD_COUNT,
  SNAP_WINDOW,
  TURN_SPEED,
} from './config.js';
import { mulberry32, wrapAngle } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_BREATH = 'breath';
export const SCREEN_DONE = 'done';

/** Build one shard: its seat on the dial, and where it will shine in the sky. */
function makeShard(index, random) {
  const spread = (2 * Math.PI) / SHARD_COUNT;
  const jitter = (random() - 0.5) * spread * 0.5;
  return {
    index,
    baseAngle: index * spread + jitter,
    settled: false,
    drift: null,
  };
}

export class LullockWorld {
  constructor(seed) {
    this.reset(seed);
  }

  reset(seed) {
    this.seed = seed;
    const random = mulberry32(seed);
    this.screen = SCREEN_TITLE;
    this.dialAngle = 0;
    this.spin = 0;
    this.dragging = false;
    this.dusk = 0;
    this.duskTarget = 0;
    this.breathTime = 0;
    this.breathFade = 0;
    this.shards = [];
    for (let i = 0; i < SHARD_COUNT; i += 1) this.shards.push(makeShard(i, random));
    this.starField = [];
    for (let i = 0; i < 90; i += 1) {
      this.starField.push({
        x: random(),
        y: random() * 0.62,
        r: 0.6 + random() * 1.5,
        phase: random() * Math.PI * 2,
        speed: 0.4 + random() * 0.9,
      });
    }
    this.settleFlash = 0;
    // Start with the first star a short turn from the cradle, so the opening
    // asks for one gentle movement, never a long search around the dial.
    this.dialAngle = CRADLE_ANGLE - 0.6 - this.shards[0].baseAngle;
  }

  /** The star the player is working on: the first one not yet settled. */
  get activeShard() {
    return this.shards.find((shard) => !shard.settled) ?? null;
  }

  get settledCount() {
    return this.shards.filter((shard) => shard.settled).length;
  }

  /** Angle of a shard on the dial, in the sky's frame. */
  shardAngle(shard) {
    return shard.baseAngle + this.dialAngle;
  }

  /** How far the active star sits from the cradle, in radians. */
  activeDistance() {
    const active = this.activeShard;
    if (!active) return Infinity;
    return Math.abs(wrapAngle(this.shardAngle(active) - CRADLE_ANGLE));
  }

  /** Which way the dial must turn to bring the active star to the cradle: -1 is left, +1 is right, 0 when it is there. */
  turnDirection() {
    const active = this.activeShard;
    if (!active) return 0;
    const delta = wrapAngle(CRADLE_ANGLE - this.shardAngle(active));
    if (Math.abs(delta) <= SNAP_WINDOW) return 0;
    return Math.sign(delta);
  }

  /** Leave the title screen and start the session. Returns true on first begin. */
  begin() {
    if (this.screen !== SCREEN_TITLE) return false;
    this.screen = SCREEN_PLAY;
    return true;
  }

  /** Turn the dial by `delta` radians, never faster than the gentle cap. */
  rotateBy(delta) {
    const capped = Math.max(-MAX_SPIN * 0.05, Math.min(MAX_SPIN * 0.05, delta));
    this.dialAngle += capped;
  }

  /** Settle the active star if it rests near the cradle. Returns true if it did. */
  trySettle() {
    if (this.screen !== SCREEN_PLAY) return false;
    const active = this.activeShard;
    if (!active || this.activeDrift()) return false;
    if (this.activeDistance() > SNAP_WINDOW) return false;
    this.settleShard(active);
    return true;
  }

  /** A star is mid-drift up into the sky. */
  activeDrift() {
    return this.shards.some((shard) => shard.drift !== null);
  }

  /** Lift a star off the dial and let it drift to its place in the constellation. */
  settleShard(shard) {
    shard.drift = { t: 0 };
    shard.settled = true;
    this.settleFlash = 1;
    this.duskTarget = this.settledCount / SHARD_COUNT;
  }

  /** Place a star straight into the sky, with no animation (screenshots). */
  settleInstant(shard) {
    shard.settled = true;
    shard.drift = null;
    this.dusk = this.settledCount / SHARD_COUNT;
    this.duskTarget = this.dusk;
  }

  /** Open the breathing cue once every star is home. */
  beginBreath() {
    if (this.screen !== SCREEN_PLAY) return;
    this.screen = SCREEN_BREATH;
    this.breathTime = 0;
    this.breathFade = 0;
  }

  /** One breath cycle lasts this many seconds, in and out together. */
  breathCycleSeconds() {
    return BREATH_IN_SECONDS + BREATH_OUT_SECONDS;
  }

  /** 0 to 1 through the current breath: under 0.5 is breathing in. */
  breathPhase() {
    const cycle = this.breathTime % this.breathCycleSeconds();
    return cycle / this.breathCycleSeconds();
  }

  /** Which slow breath the session is on, starting at 0. */
  breathIndex() {
    return Math.floor(this.breathTime / this.breathCycleSeconds());
  }

  /** True while the breathing cue is running its slow circles. */
  get breathing() {
    return this.screen === SCREEN_BREATH && this.breathIndex() < BREATH_CYCLES;
  }

  /** Advance the world by `dt` seconds. `keys` holds the held arrow keys. */
  update(dt, keys) {
    const step = Math.min(dt, 0.05);
    // The night deepens smoothly toward where the settled stars have brought it.
    this.dusk += (this.duskTarget - this.dusk) * Math.min(1, step * 0.8);
    if (this.settleFlash > 0) this.settleFlash = Math.max(0, this.settleFlash - step * 0.7);

    if (this.screen === SCREEN_PLAY) {
      if (!this.dragging) {
        if (keys.left) this.dialAngle -= TURN_SPEED * step;
        if (keys.right) this.dialAngle += TURN_SPEED * step;
        if (this.spin !== 0) {
          this.dialAngle += this.spin * step;
          this.spin *= Math.pow(0.12, step);
          if (Math.abs(this.spin) < 0.02) this.spin = 0;
        }
      }
      for (const shard of this.shards) {
        if (shard.drift) {
          shard.drift.t += step / DRIFT_SECONDS;
          if (shard.drift.t >= 1) shard.drift = null;
        }
      }
      if (this.settledCount === SHARD_COUNT && !this.activeDrift()) {
        this.beginBreath();
      }
    }

    if (this.screen === SCREEN_BREATH) {
      this.breathTime += step;
      this.breathFade = Math.min(1, this.breathFade + step / BREATH_FADE_SECONDS);
      if (this.breathIndex() >= BREATH_CYCLES) {
        this.screen = SCREEN_DONE;
      }
    }
  }

  /** Start over from the title screen, with a fresh night. */
  restart() {
    this.reset(this.seed + 1);
  }
}
