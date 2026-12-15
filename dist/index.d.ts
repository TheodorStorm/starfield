/**
 * Configuration for star colors
 */
export interface StarColors {
  /**
   * Hue value(s) for stars. Can be a single number or [min, max] range
   * @default [180, 260]
   */
  hue: number | [number, number];

  /**
   * Saturation percentage (0-100)
   * @default 70
   */
  saturation: number;

  /**
   * Lightness percentage (0-100)
   * @default 90
   */
  lightness: number;
}

/**
 * Configuration for star size
 */
export interface StarSize {
  /**
   * Minimum star size
   * @default 0.5
   */
  min: number;

  /**
   * Maximum star size
   * @default 2.0
   */
  max: number;
}

/**
 * Color stop for background gradient
 */
export interface BackgroundColorStop {
  /**
   * Finite position from 0 (center) to 1 (one full longer canvas dimension from center)
   */
  stop: number;

  /**
   * Color at this stop (hex, rgb, rgba, or named CSS color)
   */
  color: string;
}

/**
 * Configuration for background gradient
 * @since 2.0.0 - Breaking change: replaced CSS gradient string with object structure
 */
export interface Background {
  /**
   * Gradient type
   * @default 'radial'
   */
  type: 'radial';

  /**
   * Color stops for the gradient
   * @default [{ stop: 0, color: '#000000' }, { stop: 1, color: '#341b6f' }]
   */
  colors: BackgroundColorStop[];
}

/**
 * Device-specific star count configuration
 */
export interface DeviceDetection {
  /**
   * Star count for mobile devices
   * @default 200
   */
  mobile: number;

  /**
   * Star count for desktop devices
   * @default 500
   */
  desktop: number;
}

export type StarfieldPreset = 'classic' | 'deep-space' | 'hyperspace' | 'aurora' | 'retro' | 'minimal' | 'cinematic';

export interface NebulaOptions {
  seed?: number;
  opacity?: number;
  colors?: string[];
}

/**
 * Starfield configuration options
 */
export interface StarfieldOptions {
  preset?: StarfieldPreset;
  nebula?: boolean | NebulaOptions;
  /** Depth-dependent pointer steering, 0 to 1. Defaults to 0. */
  pointerParallax?: number;
  /** Follow the window or the parent content box. Defaults to window. */
  resizeMode?: 'window' | 'container';
  /** Backing pixels per CSS pixel, 0.5–3 or device density capped at 2. */
  pixelRatio?: number | 'device';
  /** Target for adaptive density, 15–240 FPS. Defaults to 60. */
  targetFPS?: number;
  /** Halo strength from 0 to 1. Defaults to 0. */
  glow?: number;
  /** Camera movement from 0 to 1. Defaults to 0. */
  cameraDrift?: number;
  /**
   * Initial count (1–50,000) or 'auto' for cached or device-based selection.
   * Both modes respect maxStarCount and allow FPS adjustments.
   * @default 'auto'
   */
  starCount?: number | 'auto';

  /**
   * Animation speed (higher = faster)
   * @default 0.6
   */
  speed?: number;

  /**
   * 3D perspective focal length
   * @default 300
   */
  focalLength?: number;

  /**
   * Star color configuration
   */
  starColors?: Partial<StarColors>;

  /**
   * Star size range
   */
  starSize?: Partial<StarSize>;

  /**
   * Set false to disable. A partial update after false uses gradient defaults.
   */
  background?: Partial<Background> | false;

  /**
   * Trail length from 0 (off) to 1 (longest). Trails fade for up to 500 ms after exit.
   * @default 0.3
   */
  trailEffect?: number;

  /**
   * Whether to start animation automatically
   * @default true
   */
  autoStart?: boolean;

  /**
   * Follow the system preference, always render a static field, or always animate.
   * Hidden documents suspend playback in all three modes.
   * @default 'system'
   */
  reducedMotion?: 'system' | 'always' | 'never';

  /**
   * Device-specific star count configuration
   */
  deviceDetection?: Partial<DeviceDetection>;

  /**
   * Enable debug logging for performance optimization
   * @default false
   */
  debug?: boolean;

  /**
   * Maximum active stars (100–50,000). Lowering the cap takes effect immediately.
   * @default 10000
   */
  maxStarCount?: number;
}

/**
 * A customizable 3D starfield scroller animation
 */
export default class Starfield {
  /**
   * The canvas element being rendered to
   */
  readonly canvas: HTMLCanvasElement;

  /** The active renderer, selected at construction. */
  readonly renderer: 'canvas2d' | 'webgl2';

  /**
   * Current configuration
   */
  readonly config: Readonly<Required<StarfieldOptions>> & {
    readonly starSize: Readonly<StarSize>;
    readonly starColors: Readonly<StarColors>;
    readonly deviceDetection: Readonly<DeviceDetection>;
    readonly background: false | Readonly<Background>;
  };

  /**
   * Whether playback is requested, including hidden and static states
   */
  readonly isRunning: boolean;

  /**
   * Create a new Starfield instance
   * @param canvas - Canvas element or CSS selector string
   * @param options - Configuration options
   * @throws Error if canvas element is not found or invalid
   */
  constructor(canvas: HTMLCanvasElement | string, options?: StarfieldOptions);

  /**
   * Resize to the window or the current parent content box.
   * Called automatically on window resize
   */
  resize(): void;

  /**
   * Start the animation
   * Safe to call multiple times (won't create duplicate animations)
   */
  start(): void;

  /** Timed jump during playback. Duration is in milliseconds. */
  warp(options?: { duration?: number; intensity?: number }): void;
  cancelWarp(): void;
  readonly effectiveSpeed: number;
  transitionTo(preset: StarfieldPreset, duration?: number): void;
  clearOverride(key: 'starCount' | 'speed' | 'glow' | 'cameraDrift' | 'starSize' | 'starColors' |
    'background' | 'nebula' | 'trailEffect' | 'focalLength'): void;

  /**
   * Stop the animation
   * Safe to call multiple times
   */
  stop(): void;

  /**
   * Apply a partial configuration without restarting playback
   * @param newConfig - Partial configuration to merge with current config
   */
  updateConfig(newConfig: Partial<StarfieldOptions>): void;

  /**
   * Get the current population after capping and optimization.
   * Excludes detached trails and returns zero after destruction.
   */
  getStarCount(): number;

  /**
   * Get current frames per second (FPS)
   * Returns rolling average FPS based on recent frame times
   * @returns Initially zero. Retains the last reading until ten fresh samples after resume.
   */
  getCurrentFPS(): number;

  /**
   * Clean up and destroy the starfield instance
   * Removes event listeners and clears canvas
   */
  destroy(): void;
}

export { Starfield };
