import Starfield from '../src/index.js';
import { presets } from '../src/scenes.js';

// Share the runtime recipes with the gallery. No preview runs its own clock.
export const scenes = Object.fromEntries(Object.entries(presets).map(([key, scene]) =>
  [key, { ...Starfield.defaults, ...scene }]));
