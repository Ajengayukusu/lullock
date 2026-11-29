// Lullock tuning: palette, pacing and geometry in one place, so the whole session
// can be retuned here without touching the rules or the drawing.
export const SHARD_COUNT = 8;
/** The cradle sits at the top of the dial: the angle a star must reach to settle. */
export const CRADLE_ANGLE = -Math.PI / 2;
/** Radians of slack around the cradle inside which a star may settle. */
export const SNAP_WINDOW = 0.38;
/** Radians per second the dial turns while an arrow key is held. */
export const TURN_SPEED = 0.5;
/** Fastest the dial is ever allowed to spin, however the player drags it. */
export const MAX_SPIN = 0.9;
/** Seconds a settled star takes to drift from the cradle up into the sky. */
export const DRIFT_SECONDS = 1.4;
/** Seconds the scene takes to fade into the breathing cue. */
export const BREATH_FADE_SECONDS = 2.0;
export const BREATH_CYCLES = 3;
export const BREATH_IN_SECONDS = 4;
export const BREATH_OUT_SECONDS = 4;
/** One soft chime per settled star, climbing a gentle pentatonic ladder. */
export const CHIME_NOTES = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

export const PALETTE = {
  skyTopAwake: [38, 58, 96],
  skyBottomAwake: [16, 24, 48],
  skyTopAsleep: [8, 12, 30],
  skyBottomAsleep: [4, 6, 16],
  moon: '#f2e7c4',
  moonGlow: 'rgba(242, 231, 196, 0.20)',
  star: '#d7e2ff',
  starWarm: '#ffe9b0',
  dialRing: '#33456e',
  dialDisc: '#1c2947',
  dialGold: '#d9b36a',
  shard: '#ffd98a',
  text: '#e9edf6',
  textSoft: '#a7b2cc',
  hill: '#0d1526',
};

/**
 * Where everything sits on a canvas of `width` by `height`: the dial near the
 * bottom, the cradle at its top, and the constellation arc across the upper sky.
 * All positions are in canvas pixels, so the layout follows any window size.
 */
export function dialLayout(width, height) {
  const cx = width * 0.5;
  const cy = height * 0.64;
  const radius = Math.min(width, height) * 0.26;
  const constellation = [];
  for (let i = 0; i < SHARD_COUNT; i += 1) {
    const t = i / (SHARD_COUNT - 1);
    constellation.push({
      x: width * (0.14 + 0.58 * t),
      y: height * (0.13 + 0.07 * Math.sin(t * Math.PI)),
    });
  }
  return {
    cx,
    cy,
    radius,
    cradle: { x: cx, y: cy - radius },
    constellation,
    moon: { x: width * 0.85, y: height * 0.15, r: Math.min(width, height) * 0.045 },
  };
}
