// Preview recipes use only the public options supported by this build.
function scene(starCount, speed, trailEffect, glow, cameraDrift, hue, saturation, lightness, min, max, center, edge) {
  return {
    starCount, speed, trailEffect, glow, cameraDrift, focalLength: 300,
    starColors: { hue, saturation, lightness }, starSize: { min, max },
    background: { type: 'radial', colors: [{ stop: 0, color: center }, { stop: 1, color: edge }] },
  };
}

export const scenes = {
  Classic: scene(300, 0.6, 0.3, 0, 0, [180, 260], 70, 90, 0.5, 2, '#000000', '#341b6f'),
  'Deep space': scene(1500, 0.48, 0.42, 0.42, 0.2, [195, 234], 64, 86, 0.35, 1.65, '#010410', '#153851'),
  Hyperspace: scene(850, 8, 0.96, 0.7, 0, [180, 225], 96, 79, 0.65, 2, '#00020c', '#132782'),
  Aurora: scene(650, 0.75, 0.48, 0.85, 0.6, [148, 192], 85, 78, 0.6, 2.4, '#013a40', '#501474'),
  Retro: scene(480, 2.5, 0.88, 1, 0, [172, 190], 100, 68, 0.85, 2.6, '#160325', '#ac075d'),
  Minimal: scene(175, 0.2, 0, 0, 0, [0, 0], 0, 84, 0.6, 1.6, '#101016', '#252530'),
  Cinematic: scene(960, 1.25, 0.72, 0.78, 0.32, [26, 49], 86, 79, 0.45, 2.45, '#040812', '#2b4261'),
};
