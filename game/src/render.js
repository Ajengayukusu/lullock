// Lullock's look: a deep-blue dusk sky, a soft moon, a golden dial, and the
// constellation the player is slowly building. Everything is drawn on one canvas
// with plain 2D shapes and gradients, no images, so the game loads nothing at all.
// As dusk grows the whole scene sinks toward night, while the settled stars keep
// shining through the dark.
import { CRADLE_ANGLE, PALETTE, SHARD_COUNT, SNAP_WINDOW, dialLayout } from './config.js';
import { easeInOut, lerp, wrapAngle } from './random.js';
import { SCREEN_BREATH, SCREEN_DONE, SCREEN_PLAY, SCREEN_TITLE } from './world.js';

function mix(a, b, t) {
  return [
    Math.round(lerp(a[0], b[0], t)),
    Math.round(lerp(a[1], b[1], t)),
    Math.round(lerp(a[2], b[2], t)),
  ];
}

function rgb(color) {
  return `rgb(${color[0]}, ${color[1]}, ${color[2]})`;
}

/** Draw a four-pointed star at (x, y) with outer radius `r`. */
function drawStar(ctx, x, y, r, rotation) {
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const angle = rotation + (i * Math.PI) / 4;
    const radius = i % 2 === 0 ? r : r * 0.32;
    const px = x + Math.cos(angle) * radius;
    const py = y + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export class LullockRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  resize(width, height) {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(width * ratio);
    this.canvas.height = Math.round(height * ratio);
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.width = width;
    this.height = height;
  }

  draw(world, time) {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const dusk = world.dusk;
    const layout = dialLayout(w, h);

    this.drawSky(ctx, w, h, dusk, time, world);
    this.drawMoon(ctx, layout.moon, dusk);
    this.drawHills(ctx, w, h, dusk);
    this.drawConstellation(ctx, layout, world, time);
    if (world.screen !== SCREEN_BREATH && world.screen !== SCREEN_DONE) {
      this.drawDial(ctx, layout, world, time);
    }
    this.drawDim(ctx, w, h, dusk);
    // Settled stars shine through the dimming, so the night never feels empty.
    this.drawSettledStars(ctx, layout, world, time);
    if (world.screen === SCREEN_TITLE) this.drawTitle(ctx, w, h);
    if (world.screen === SCREEN_PLAY) this.drawPlayHints(ctx, w, h, world);
    if (world.screen === SCREEN_BREATH) this.drawBreath(ctx, w, h, world);
    if (world.screen === SCREEN_DONE) this.drawGoodnight(ctx, w, h, world);
  }

  drawSky(ctx, w, h, dusk, time, world) {
    const top = mix(PALETTE.skyTopAwake, PALETTE.skyTopAsleep, dusk);
    const bottom = mix(PALETTE.skyBottomAwake, PALETTE.skyBottomAsleep, dusk);
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, rgb(top));
    sky.addColorStop(1, rgb(bottom));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    for (const star of world.starField) {
      const twinkle = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(time * star.speed + star.phase));
      ctx.globalAlpha = twinkle * (0.35 + 0.65 * (1 - dusk * 0.4));
      ctx.fillStyle = star.r > 1.6 ? PALETTE.starWarm : PALETTE.star;
      ctx.beginPath();
      ctx.arc(star.x * w, star.y * h, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawMoon(ctx, moon, dusk) {
    const glow = ctx.createRadialGradient(moon.x, moon.y, moon.r * 0.4, moon.x, moon.y, moon.r * 3.2);
    glow.addColorStop(0, PALETTE.moonGlow);
    glow.addColorStop(1, 'rgba(242, 231, 196, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(moon.x, moon.y, moon.r * 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1 - dusk * 0.25;
    ctx.fillStyle = PALETTE.moon;
    ctx.beginPath();
    ctx.arc(moon.x, moon.y, moon.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  drawHills(ctx, w, h, dusk) {
    ctx.fillStyle = PALETTE.hill;
    ctx.globalAlpha = 0.75 + dusk * 0.25;
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, h * 0.86);
    ctx.bezierCurveTo(w * 0.25, h * 0.78, w * 0.45, h * 0.9, w * 0.7, h * 0.84);
    ctx.bezierCurveTo(w * 0.85, h * 0.81, w * 0.95, h * 0.88, w, h * 0.85);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  /** Faint lines between the stars already home in the sky. */
  drawConstellation(ctx, layout, world) {
    const settled = world.shards.filter((shard) => shard.settled && !shard.drift);
    ctx.strokeStyle = 'rgba(215, 226, 255, 0.28)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 1; i < settled.length; i += 1) {
      const a = layout.constellation[settled[i - 1].index];
      const b = layout.constellation[settled[i].index];
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();
  }

  drawDial(ctx, layout, world, time) {
    const { cx, cy, radius } = layout;
    // Outer ring and face.
    ctx.strokeStyle = PALETTE.dialRing;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();
    const face = ctx.createRadialGradient(cx, cy, radius * 0.2, cx, cy, radius);
    face.addColorStop(0, '#24345c');
    face.addColorStop(1, PALETTE.dialDisc);
    ctx.fillStyle = face;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.94, 0, Math.PI * 2);
    ctx.fill();
    // Tick marks around the rim.
    ctx.strokeStyle = 'rgba(217, 179, 106, 0.5)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 24; i += 1) {
      const angle = (i / 24) * Math.PI * 2;
      const inner = radius * 0.86;
      const outer = radius * 0.94;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner);
      ctx.lineTo(cx + Math.cos(angle) * outer, cy + Math.sin(angle) * outer);
      ctx.stroke();
    }
    // The cradle: a soft golden arc at the top of the dial.
    const active = world.activeShard;
    const near = active !== null && world.activeDistance() < 0.5;
    ctx.strokeStyle = near ? 'rgba(255, 217, 138, 0.95)' : 'rgba(217, 179, 106, 0.55)';
    ctx.lineWidth = near ? 5 : 3;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 1.06, CRADLE_ANGLE - 0.22, CRADLE_ANGLE + 0.22);
    ctx.stroke();
    // A golden guide arc showing which way to turn: from the glowing star to the cradle.
    if (active !== null && world.screen === SCREEN_PLAY) {
      const delta = wrapAngle(CRADLE_ANGLE - world.shardAngle(active));
      if (Math.abs(delta) > SNAP_WINDOW) {
        const from = world.shardAngle(active);
        const guideR = radius * 1.16;
        ctx.strokeStyle = 'rgba(255, 217, 138, 0.75)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(cx, cy, guideR, from, CRADLE_ANGLE, delta < 0);
        ctx.stroke();
        const dir = Math.sign(delta);
        const tipX = cx + Math.cos(CRADLE_ANGLE) * guideR;
        const tipY = cy + Math.sin(CRADLE_ANGLE) * guideR;
        const tx = -Math.sin(CRADLE_ANGLE) * dir;
        const ty = Math.cos(CRADLE_ANGLE) * dir;
        const size = 11;
        const bx = tipX - tx * size * 0.8;
        const by = tipY - ty * size * 0.8;
        ctx.fillStyle = 'rgba(255, 217, 138, 0.9)';
        ctx.beginPath();
        ctx.moveTo(tipX + tx * size * 0.6, tipY + ty * size * 0.6);
        ctx.lineTo(bx - ty * size * 0.6, by + tx * size * 0.6);
        ctx.lineTo(bx + ty * size * 0.6, by - tx * size * 0.6);
        ctx.closePath();
        ctx.fill();
      }
    }
    // The stars riding on the dial.
    for (const shard of world.shards) {
      if (shard.settled) continue;
      const angle = world.shardAngle(shard);
      const x = cx + Math.cos(angle) * radius * 0.68;
      const y = cy + Math.sin(angle) * radius * 0.68;
      const isActive = shard === active;
      const pulse = isActive ? 1 + 0.18 * Math.sin(time * 1.6) : 1;
      const r = radius * 0.075 * pulse;
      if (isActive) {
        const glow = ctx.createRadialGradient(x, y, r * 0.2, x, y, r * 2.4);
        glow.addColorStop(0, 'rgba(255, 217, 138, 0.45)');
        glow.addColorStop(1, 'rgba(255, 217, 138, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(x, y, r * 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = isActive ? PALETTE.shard : 'rgba(217, 179, 106, 0.55)';
      drawStar(ctx, x, y, r, angle + Math.PI / 4);
      ctx.fill();
    }
    // A star mid-drift, floating from the cradle to its place in the sky.
    for (const shard of world.shards) {
      if (!shard.drift) continue;
      const from = layout.cradle;
      const to = layout.constellation[shard.index];
      const t = easeInOut(shard.drift.t);
      const x = lerp(from.x, to.x, t);
      const y = lerp(from.y, to.y, t) - Math.sin(t * Math.PI) * 60;
      const r = radius * 0.075;
      const glow = ctx.createRadialGradient(x, y, r * 0.2, x, y, r * 2.6);
      glow.addColorStop(0, 'rgba(255, 217, 138, 0.5)');
      glow.addColorStop(1, 'rgba(255, 217, 138, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, r * 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.shard;
      drawStar(ctx, x, y, r, t * Math.PI * 2);
      ctx.fill();
    }
    // Centre pin of the dial.
    ctx.fillStyle = PALETTE.dialGold;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.05, 0, Math.PI * 2);
    ctx.fill();
  }

  /** The night settles over the scene, a little deeper with every star. */
  drawDim(ctx, w, h, dusk) {
    if (dusk <= 0) return;
    ctx.fillStyle = `rgba(3, 5, 14, ${dusk * 0.5})`;
    ctx.fillRect(0, 0, w, h);
  }

  drawSettledStars(ctx, layout, world, time) {
    for (const shard of world.shards) {
      if (!shard.settled || shard.drift) continue;
      const point = layout.constellation[shard.index];
      const twinkle = 0.75 + 0.25 * Math.sin(time * 1.1 + shard.index);
      const r = 9 * twinkle;
      const glow = ctx.createRadialGradient(point.x, point.y, r * 0.2, point.x, point.y, r * 3);
      glow.addColorStop(0, 'rgba(255, 217, 138, 0.55)');
      glow.addColorStop(1, 'rgba(255, 217, 138, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(point.x, point.y, r * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffedbe';
      drawStar(ctx, point.x, point.y, r, time * 0.15);
      ctx.fill();
    }
  }

  drawTitle(ctx, w, h) {
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `300 ${Math.round(h * 0.085)}px Georgia, 'Times New Roman', serif`;
    ctx.fillText('Lullock', w / 2, h * 0.24);
    ctx.fillStyle = PALETTE.textSoft;
    ctx.font = `italic 300 ${Math.round(h * 0.026)}px Georgia, serif`;
    ctx.fillText('a bedtime puzzle that dims you to sleep', w / 2, h * 0.285);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `${Math.round(h * 0.02)}px Georgia, serif`;
    ctx.fillText('Drag the dial, or hold the arrow keys, to turn it slowly.', w / 2, h * 0.93);
    ctx.fillText('Bring the glowing star to the cradle — follow the golden arrow — then press Space.', w / 2, h * 0.955);
    ctx.fillStyle = PALETTE.dialGold;
    ctx.font = `${Math.round(h * 0.021)}px Georgia, serif`;
    ctx.fillText('Click anywhere, or press any key, to begin', w / 2, h * 0.982);
  }

  drawPlayHints(ctx, w, h, world) {
    ctx.textAlign = 'center';
    const active = world.activeShard;
    const near = active !== null && world.activeDistance() < 0.5;
    ctx.fillStyle = near ? '#ffe9b0' : PALETTE.textSoft;
    ctx.font = `${Math.round(h * 0.02)}px Georgia, serif`;
    if (near) {
      ctx.fillText('There it is. Press Space, or tap the star, to settle it.', w / 2, h * 0.94);
    } else {
      const dir = world.turnDirection();
      const way = dir > 0 ? 'right \u2192' : 'left \u2190';
      ctx.fillText(`Turn the dial ${way} — follow the golden arrow.`, w / 2, h * 0.94);
    }
    // A row of small dots: one for each star, lit as it settles. No numbers, no hurry.
    for (let i = 0; i < SHARD_COUNT; i += 1) {
      const x = w / 2 + (i - (SHARD_COUNT - 1) / 2) * 22;
      const settled = world.shards[i].settled;
      ctx.fillStyle = settled ? PALETTE.shard : 'rgba(167, 178, 204, 0.4)';
      ctx.beginPath();
      ctx.arc(x, h * 0.975, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawBreath(ctx, w, h, world) {
    const fade = world.breathFade;
    ctx.fillStyle = `rgba(3, 5, 14, ${0.45 * fade})`;
    ctx.fillRect(0, 0, w, h);
    if (fade < 0.05) return;
    const phase = world.breathPhase();
    const breathingIn = phase < 0.5;
    const through = breathingIn ? phase / 0.5 : (phase - 0.5) / 0.5;
    const eased = easeInOut(through);
    const base = Math.min(w, h) * 0.13;
    const radius = breathingIn ? lerp(base * 0.55, base, eased) : lerp(base, base * 0.55, eased);
    const cx = w / 2;
    const cy = h * 0.44;
    ctx.globalAlpha = fade;
    const glow = ctx.createRadialGradient(cx, cy, radius * 0.3, cx, cy, radius * 1.8);
    glow.addColorStop(0, 'rgba(255, 233, 176, 0.30)');
    glow.addColorStop(1, 'rgba(255, 233, 176, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 233, 176, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 233, 176, 0.18)';
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `300 ${Math.round(h * 0.032)}px Georgia, serif`;
    ctx.fillText(breathingIn ? 'Breathe in…' : 'Breathe out…', cx, h * 0.68);
    ctx.fillStyle = PALETTE.textSoft;
    ctx.font = `${Math.round(h * 0.019)}px Georgia, serif`;
    ctx.fillText(`Slow breath ${world.breathIndex() + 1} of ${3}`, cx, h * 0.72);
    ctx.globalAlpha = 1;
  }

  drawGoodnight(ctx, w, h) {
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `300 ${Math.round(h * 0.045)}px Georgia, serif`;
    ctx.fillText('Sleep well.', w / 2, h * 0.5);
    ctx.fillStyle = PALETTE.textSoft;
    ctx.font = `${Math.round(h * 0.02)}px Georgia, serif`;
    ctx.fillText('All eight stars are home. Press R to begin again, or close your eyes.', w / 2, h * 0.56);
  }
}
