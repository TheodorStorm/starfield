import Base, { type StarfieldOptions } from './index.js';
export type { StarfieldOptions, StarfieldPreset, NebulaOptions } from './index.js';

export interface RendererOptions extends StarfieldOptions {
  /** Construction only. Defaults to Canvas 2D. */
  renderer?: 'canvas2d' | 'auto' | 'webgl2';
}

export class Starfield extends Base {
  constructor(canvas: HTMLCanvasElement | string, options?: RendererOptions);
}
export default Starfield;
