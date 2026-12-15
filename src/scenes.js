// Scene data is immutable. Every instance resolves its own nested configuration.
function freeze(value) {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}

function scene(starCount, speed, trailEffect, glow, cameraDrift, hue, saturation, lightness, min, max, center, edge, nebula = false) {
  return {
    starCount, speed, trailEffect, glow, cameraDrift, nebula,
    starColors: { hue, saturation, lightness }, starSize: { min, max },
    background: { type: 'radial', colors: [{ stop: 0, color: center }, { stop: 1, color: edge }] },
  };
}

export const presets = freeze({
  classic: {},
  'deep-space': scene(1500, 0.48, 0.42, 0.42, 0.2, [195, 234], 64, 86, 0.35, 1.65,
    '#010410', '#153851', { seed: 35, opacity: 0.25, colors: ['#18549e', '#6261d9'] }),
  hyperspace: scene(850, 8, 0.96, 0.7, 0, [180, 225], 96, 79, 0.65, 2, '#00020c', '#132782'),
  aurora: scene(650, 0.75, 0.48, 0.85, 0.6, [148, 192], 85, 78, 0.6, 2.4,
    '#013a40', '#501474', { seed: 77, opacity: 0.68, colors: ['#24efae', '#9c63ff', '#31bccf'] }),
  retro: scene(480, 2.5, 0.88, 1, 0, [180, 310], 100, 68, 0.85, 2.6, '#160325', '#ac075d'),
  minimal: scene(175, 0.2, 0, 0, 0, [0, 0], 0, 84, 0.6, 1.6, '#101016', '#252530'),
  cinematic: scene(960, 1.25, 0.72, 0.78, 0.32, [26, 49], 86, 79, 0.45, 2.45,
    '#040812', '#2b4261', { seed: 161, opacity: 0.35, colors: ['#ce7b42', '#2865cb'] }),
});

export function cloudOptions(value, ctx) {
  if (value === false) return false;
  if (value !== true && (!value || typeof value !== 'object' || Array.isArray(value))) {
    throw new Error('Expected nebula options or a boolean');
  }
  const { seed = 42, opacity = 0.45, colors = ['#3675ce', '#a654da'] } = value;
  if (!Number.isSafeInteger(seed) || !Number.isFinite(opacity) || opacity < 0 || opacity > 1 ||
      !Array.isArray(colors) || !colors.length || colors.length > 8) throw new Error('Invalid nebula options');
  const probe = ctx.createLinearGradient(0, 0, 1, 0);
  for (const color of colors) {
    if (typeof color !== 'string') throw new Error('Invalid nebula color');
    probe.addColorStop(0, color);
  }
  return { seed, opacity, colors: [...colors] };
}

// Bake the backdrop into a small texture only for clouds or scene changes.
export function backdrop(config, width, height) {
  const texture = document.createElement('canvas');
  const scale = Math.min(1, 512 / Math.max(width, height));
  const w = texture.width = Math.max(1, Math.round(width * scale));
  const h = texture.height = Math.max(1, Math.round(height * scale));
  const ctx = texture.getContext('2d', { willReadFrequently: true });
  if (config.background) {
    const gradient = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h));
    for (const { stop, color } of config.background.colors) gradient.addColorStop(stop, color);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
  }
  if (config.nebula) {
    const { colors, opacity, seed } = config.nebula;
    let state = seed;
    const random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
    ctx.globalCompositeOperation = 'screen';
    for (let i = 0; i < 128; i++) {
      const t = random();
      const x = t * w;
      const y = h * (0.72 - t * 0.47 + Math.sin(t * 7 + seed) * 0.13 + (random() - 0.5) * 0.4);
      const radius = Math.max(w, h) * (0.015 + random() ** 2 * 0.19);
      const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
      glow.addColorStop(0, colors[Math.floor(random() * colors.length)]);
      glow.addColorStop(1, 'transparent');
      ctx.globalAlpha = opacity * (0.12 + random() * 0.22);
      ctx.fillStyle = glow;
      ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
  return texture;
}

export function mix(a, b, t) {
  return a + (b - a) * t;
}

export function sampleHue(scene, factor) {
  const range = scene.starColors.hue;
  if (!Array.isArray(range)) return range;
  // Split the retro palette into two bands, preserving custom hue ranges.
  if (scene.preset === 'retro' && range[0] === 180 && range[1] === 310) {
    factor = factor < 0.5 ? factor * 0.16 : 1 - (1 - factor) * 0.16;
  }
  return mix(range[0], range[1], factor);
}

export function hue(a, b, t) {
  if (a === b || t === 0) return a;
  return (a + ((b - a + 540) % 360 - 180) * t + 360) % 360;
}

export function interpolate(live, from, to, t) {
  for (const key of ['speed', 'cameraDrift', 'glow', 'trailEffect', 'focalLength']) {
    live[key] = mix(from[key], to[key], t);
  }
  for (const key of ['min', 'max']) live.starSize[key] = mix(from.starSize[key], to.starSize[key], t);
  for (const key of ['saturation', 'lightness']) {
    live.starColors[key] = mix(from.starColors[key], to.starColors[key], t);
  }
  const a = from.starColors.hue;
  const b = to.starColors.hue;
  for (let i = 0; i < 2; i++) {
    live.starColors.hue[i] = hue(Array.isArray(a) ? a[i] : a, Array.isArray(b) ? b[i] : b, t);
  }
}

// Blend premultiplied colors, including partial alpha. Flatten interruptions in place.
export function composite(ctx, source, target, amount, width, height) {
  ctx.save();
  if (ctx.canvas === source) {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.globalAlpha = amount;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, width, height);
  } else {
    ctx.globalAlpha = 1 - amount;
    ctx.drawImage(source, 0, 0, width, height);
  }
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = amount;
  ctx.drawImage(target, 0, 0, width, height);
  ctx.restore();
}
