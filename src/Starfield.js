import { presets, cloudOptions, backdrop, mix, interpolate, composite, hue, sampleHue } from './scenes.js';
import { VERSION, REPO_URL } from './version.js';

/**
 * Starfield - A customizable 3D starfield scroller animation
 * @class
 */
export default class Starfield {
  /**
   * localStorage key for storing optimized star count
   * @private
   */
  static STORAGE_KEY = '@byteventures/starfield:optimized-count';
  static LEGACY_STORAGE_KEY = 'starfield-optimized-count'; // For migration
  static _versionLogged = false;

  /**
   * Default configuration options
   * @private
   */
  static defaults = {
    preset: 'classic',
    nebula: false,
    starCount: 'auto', // number or 'auto' for device detection
    targetFPS: 60,
    resizeMode: 'window',
    pixelRatio: 1,
    maxStarCount: 10000, // maximum active stars
    speed: 0.6,
    glow: 0,
    cameraDrift: 0,
    pointerParallax: 0,
    focalLength: 300,
    starColors: {
      hue: [180, 260], // hue range [min, max]
      saturation: 70,
      lightness: 90,
    },
    starSize: {
      min: 0.5,
      max: 2.0,
    },
    background: {
      type: 'radial',
      colors: [
        { stop: 0, color: '#000000' },  // Black (center) - RGB(0,0,0)
        { stop: 1, color: '#341b6f' },  // Deep purple (outer stop) - RGB(52,27,111)
      ],
    },
    trailEffect: 0.3, // relative trail length (0-1)
    autoStart: true,
    reducedMotion: 'system',
    debug: false, // enable console logging for calibration/optimization
    deviceDetection: {
      mobile: 200, // star count for mobile devices
      desktop: 500, // star count for desktop devices
    },
  };

  /**
   * Create a new Starfield instance
   * @param {HTMLCanvasElement|string} canvas - Canvas element or selector
   * @param {Object} options - Configuration options
   */
  constructor(canvas, options = {}) {
    // Resolve canvas element
    if (typeof canvas === 'string') {
      this.canvas = document.querySelector(canvas);
      if (!this.canvas) {
        throw new Error(`Canvas element not found: ${canvas}`);
      }
    } else {
      this.canvas = canvas;
    }

    if (!(this.canvas instanceof HTMLCanvasElement)) {
      throw new Error('First argument must be a canvas element or selector');
    }

    // Merge options with defaults
    if (!this._isObject(options)) throw new Error('Expected a configuration object');
    this.ctx = this.canvas.getContext('2d');
    if (!this.ctx) throw new Error('Canvas 2D context unavailable');
    this._overrides = this._patch({}, options);
    this.config = this._resolveScene(this._overrides);

    // Initialize state
    this.stars = [];
    this.exitingTrails = [];
    this.animationId = null;
    this.isRunning = false;
    this._destroyed = false;
    this._activeTime = 0;
    this._halos = null;
    this._offsetX = 0;
    this._offsetY = 0;
    this._jump = null;
    this._multiplier = 1;
    this._pointerX = this._pointerY = 0;
    this._aimX = this._aimY = 0;
    this._onPointer = event => {
      if (!this.isRunning || this._isStatic() || document.hidden) return;
      const { left, top, width, height } = this.canvas.getBoundingClientRect();
      const x = (event.clientX - left) / width;
      const y = (event.clientY - top) / height;
      if (!(x >= 0 && x <= 1 && y >= 0 && y <= 1)) return this._recenter();
      this._aimX = x * 2 - 1;
      this._aimY = y * 2 - 1;
    };
    this._recenter = () => { this._aimX = this._aimY = 0; };
    this._motionQuery = null;
    this._onPlaybackChange = () => this._syncPlayback();
    this.backgroundGradient = null; // Cached gradient object
    this.lastFrameTime = null; // For delta time calculation

    // Performance tracking for auto-optimization
    const { targetFPS } = this.config;
    const continuousOptimizationDuration = 3000;
    this.performanceStats = {
      frameTimestamps: [],
      calibrationStartTime: null,
      initialCalibrationComplete: false,
      targetFPS,
      trial: null,
      retryAt: 0,
      reduceAt: 0,
      upper: null,
      currentFPS: 0,
      measuredFPS: 0,
      // Rolling window sized to cover the longest measurement window plus headroom.
      maxFrameSamples: Math.ceil((continuousOptimizationDuration / 1000) * targetFPS) + 60,
      // Initial calibration (aggressive)
      initialCalibrationDuration: 1000, // 1 second for fast initial convergence
      initialCalibrationAttempts: 0,
      maxInitialCalibrationAttempts: 8,
      // Continuous optimization (conservative)
      lastOptimizationTime: null,
      optimizationInterval: 10000, // 10 seconds between adjustments
      continuousOptimizationDuration,
    };

    // Set up canvas and resize handler
    this._originalSize = [this.canvas.style.width, this.canvas.style.height, this.canvas.style.display, this.canvas.style.contain];
    this._boundResize = () => this.resize();
    this.resize();
    // Determine star count
    this.starCount = this._resolveStarCount(this.config.starCount);

    // Initialize stars
    for (let i = 0; i < this.starCount; i++) {
      this.stars.push(this._createStar());
    }

    window.addEventListener('resize', this._boundResize);
    document.addEventListener('visibilitychange', this._onPlaybackChange);
    this._watchMotion();
    this._watchPointer();

    if (!Starfield._versionLogged) {
      console.log(`Starfield v${VERSION} - ${REPO_URL}`);
      Starfield._versionLogged = true;
    }

    // Auto-start if configured
    if (this.config.autoStart) {
      this.start();
    }
  }

  /** Copy only recognized options. Replace arrays and preserve partial nested overrides. @private */
  _patch(base, patch, schema = Starfield.defaults) {
    const next = { ...base };
    for (const [key, value] of Object.entries(patch)) {
      if (value === undefined || !Object.prototype.hasOwnProperty.call(schema, key)) continue;
      if (this._isObject(value) && this._isObject(schema[key])) {
        next[key] = this._patch(base[key], value, schema[key]);
      } else if (key === 'nebula') {
        next[key] = this._isObject(value)
          ? this._patch(base[key] || {}, value, { seed: 0, opacity: 0, colors: [] })
          : value;
      } else if (Array.isArray(value)) {
        next[key] = key === 'colors' ? Array.from(value, stop =>
          this._isObject(stop) ? { stop: stop.stop, color: stop.color } : stop) : [...value];
      } else next[key] = value;
    }
    return next;
  }

  /** @private */
  _resolveScene(overrides) {
    const { preset = 'classic' } = overrides;
    if (typeof preset !== 'string' || !Object.prototype.hasOwnProperty.call(presets, preset)) {
      throw new Error('Unknown starfield preset');
    }
    const base = this._patch({}, Starfield.defaults);
    const config = this._patch(this._patch(base, presets[preset]), overrides);
    config.nebula = cloudOptions(config.nebula, this.ctx);
    this._validateConfig(config);
    return config;
  }

  /**
   * Check if value is a plain object
   * @private
   */
  _isObject(item) {
    return item && typeof item === 'object' && !Array.isArray(item);
  }

  /**
   * Validate configuration values
   * @private
   */
  _validateConfig(config) {
    if (!['system', 'always', 'never'].includes(config.reducedMotion)) {
      throw new Error("reducedMotion must be 'system', 'always' or 'never'");
    }

    for (const key of ['autoStart', 'debug']) {
      if (typeof config[key] !== 'boolean') throw new Error(`${key} must be a boolean`);
    }

    for (const key of ['starSize', 'starColors', 'deviceDetection']) {
      if (!this._isObject(config[key])) throw new Error(`${key} must be an object`);
    }
    const validate = (value, min, max, name) => {
      if (typeof value !== 'number' || !isFinite(value) || value < min || value > max) {
        throw new Error(`Invalid ${name}: must be a finite number between ${min} and ${max} (got ${value})`);
      }
    };

    for (const key of ['glow', 'cameraDrift', 'pointerParallax']) validate(config[key], 0, 1, key);
    validate(config.targetFPS, 15, 240, 'targetFPS');
    if (!['window', 'container'].includes(config.resizeMode)) throw new Error('Invalid resizeMode');
    if (config.pixelRatio !== 'device') validate(config.pixelRatio, 0.5, 3, 'pixelRatio');

    if (config.speed !== undefined) {
      validate(config.speed, 0.01, 10, 'speed');
    }

    if (config.focalLength !== undefined) {
      validate(config.focalLength, 50, 1000, 'focalLength');
    }

    if (config.trailEffect !== undefined) {
      validate(config.trailEffect, 0, 1, 'trailEffect');
    }

    if (config.starCount !== undefined && config.starCount !== 'auto') {
      validate(config.starCount, 1, 50000, 'starCount');
    }

    if (config.maxStarCount !== undefined) {
      validate(config.maxStarCount, 100, 50000, 'maxStarCount');
    }

    if (config.starSize) {
      if (config.starSize.min !== undefined) {
        validate(config.starSize.min, 0.1, 10, 'starSize.min');
      }
      if (config.starSize.max !== undefined) {
        validate(config.starSize.max, 0.1, 10, 'starSize.max');
      }
      if (config.starSize.min !== undefined && config.starSize.max !== undefined) {
        if (config.starSize.min > config.starSize.max) {
          throw new Error('starSize.min must be less than or equal to starSize.max');
        }
      }
    }

    if (config.starColors) {
      if (config.starColors.saturation !== undefined) {
        validate(config.starColors.saturation, 0, 100, 'starColors.saturation');
      }
      if (config.starColors.lightness !== undefined) {
        validate(config.starColors.lightness, 0, 100, 'starColors.lightness');
      }
      if (config.starColors.hue !== undefined) {
        if (Array.isArray(config.starColors.hue)) {
          if (config.starColors.hue.length !== 2) {
            throw new Error('starColors.hue array must contain exactly 2 values [min, max]');
          }
          validate(config.starColors.hue[0], 0, 360, 'starColors.hue[0]');
          validate(config.starColors.hue[1], 0, 360, 'starColors.hue[1]');
        } else {
          validate(config.starColors.hue, 0, 360, 'starColors.hue');
        }
      }
    }

    if (config.deviceDetection) {
      if (config.deviceDetection.mobile !== undefined) {
        validate(config.deviceDetection.mobile, 1, 10000, 'deviceDetection.mobile');
      }
      if (config.deviceDetection.desktop !== undefined) {
        validate(config.deviceDetection.desktop, 1, 10000, 'deviceDetection.desktop');
      }
    }

    if (config.background !== undefined && config.background !== false) {
      if (!this._isObject(config.background)) {
        throw new Error('background must be false or a gradient config object');
      }
      if (config.background.type !== undefined && config.background.type !== 'radial') {
        throw new Error(`Invalid background.type: only 'radial' is supported (got '${config.background.type}')`);
      }
      if (config.background.colors !== undefined) {
        if (!Array.isArray(config.background.colors) || config.background.colors.length < 2) {
          throw new Error('background.colors must be an array with at least 2 color stops');
        }
        const probe = this.ctx.createLinearGradient(0, 0, 1, 0);
        config.background.colors.forEach((cs, i) => {
          if (!this._isObject(cs)) {
            throw new Error(`background.colors[${i}] must be an object with { stop, color }`);
          }
          if (!Number.isFinite(cs.stop) || cs.stop < 0 || cs.stop > 1) {
            throw new Error(`background.colors[${i}].stop must be a number between 0 and 1`);
          }
          if (typeof cs.color !== 'string') {
            throw new Error(`background.colors[${i}].color must be a string`);
          }
          probe.addColorStop(cs.stop, cs.color);
        });
      }
    }
  }

  /**
   * Draw background gradient on canvas
   * @private
   */
  _drawBackgroundGradient() {
    if (this._blend) {
      const { source, target, amount } = this._blend;
      composite(this.ctx, source, target, amount, this.centerX * 2, this.centerY * 2);
      return;
    }
    if (this.config.nebula) {
      if (!this._texture) this._texture = backdrop(this.config, this.centerX * 2, this.centerY * 2);
      this.ctx.drawImage(this._texture, 0, 0, this.centerX * 2, this.centerY * 2);
      return;
    }
    if (!this.config.background) return;

    // Create and cache gradient object if not already cached
    if (!this.backgroundGradient) {
      const { type, colors } = this.config.background;

      if (type === 'radial') {
        this.backgroundGradient = this.ctx.createRadialGradient(
          this.centerX,
          this.centerY,
          0,
          this.centerX,
          this.centerY,
          2 * Math.max(this.centerX, this.centerY)
        );
      }
      // Future: add support for 'linear' and 'conic' gradients

      // Apply color stops
      colors.forEach(({ stop, color }) => {
        this.backgroundGradient.addColorStop(stop, color);
      });
    }

    // Draw the cached gradient
    this.ctx.fillStyle = this.backgroundGradient;
    this.ctx.fillRect(0, 0, this.centerX * 2, this.centerY * 2);
  }

  /**
   * Apply the active cap to explicit, cached and device-based counts.
   * @private
   */
  _resolveStarCount(count) {
    const requested = count === 'auto' ? this._detectDeviceCapability() : count;
    return Math.floor(Math.min(requested, this.config.maxStarCount));
  }

  /** Change population without rewriting the caller's requested count. @private */
  _setCount(requested) {
    this.starCount = this._resolveStarCount(requested);
    if (this.stars.length > this.starCount) this.stars.length = this.starCount;
    while (this.stars.length < this.starCount) this.stars.push(this._createStar());
  }

  /** @private */
  _storageKey() {
    const { targetFPS, resizeMode } = this.config;
    const base = targetFPS === 60 ? Starfield.STORAGE_KEY : Starfield.STORAGE_KEY + ':' + targetFPS;
    const ratio = this._ratio();
    if (resizeMode === 'window' && ratio === 1) return base;
    const pixels = this.canvas.width * this.canvas.height;
    const bucket = Math.min(7, Math.ceil(Math.log2(1 + pixels / 125000)));
    return base + ':' + resizeMode + ':' + ratio + ':' + bucket;
  }

  /** @private */
  _saveCount() {
    try {
      localStorage.setItem(this._storageKey(), String(this.starCount));
    } catch {
      // Storage is optional.
    }
  }

  /**
   * Detect device capability and return appropriate star count
   * @private
   */
  _detectDeviceCapability() {
    // Check for previously calibrated value
    try {
      // Try new namespaced key first
      let cached = localStorage.getItem(this._storageKey());

      // Fall back to legacy key for migration
      if (!cached && this._storageKey() === Starfield.STORAGE_KEY) {
        cached = localStorage.getItem(Starfield.LEGACY_STORAGE_KEY);
        if (cached) {
          // Migrate to new key
          localStorage.setItem(Starfield.STORAGE_KEY, cached);
          localStorage.removeItem(Starfield.LEGACY_STORAGE_KEY);
        }
      }

      if (cached) {
        const count = parseInt(cached, 10);
        if (!isNaN(count) && count >= 100 && count <= this.config.maxStarCount) {
          return count;
        }
      }
    } catch (e) {
      // localStorage not available
    }

    // Fall back to device detection (current simplistic approach)
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    const lowEnd =
      navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4;

    return isMobile || lowEnd
      ? this.config.deviceDetection.mobile
      : this.config.deviceDetection.desktop;
  }

  /** @private */
  _ratio() {
    return this.config.pixelRatio === 'device' ? Math.min(2, window.devicePixelRatio || 1) : this.config.pixelRatio;
  }

  /** Match the selected CSS viewport. Keep simulation coordinates in CSS pixels. */
  resize() {
    if (this._destroyed) return;
    const embedded = this.config.resizeMode === 'container';
    const parent = embedded ? this.canvas.parentElement : null;
    if (this._parent !== parent) {
      this._observer?.disconnect();
      this._parent = parent;
      if (parent && typeof ResizeObserver === 'function') {
        this._observer = new ResizeObserver(([entry]) => {
          if (this._parent !== parent) return;
          const { width, height } = entry.contentRect;
          if (width !== this.centerX * 2 || height !== this.centerY * 2) this.resize();
        });
        this._observer.observe(parent);
      }
    }
    let width = window.innerWidth;
    let height = window.innerHeight;
    if (embedded) {
      width = height = 0;
      if (parent?.isConnected) {
        const css = getComputedStyle(parent);
        width = Math.max(0, parent.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight));
        height = Math.max(0, parent.clientHeight - parseFloat(css.paddingTop) - parseFloat(css.paddingBottom));
      }
    }
    if (this._densityQuery) {
      this._densityQuery.removeEventListener('change', this._boundResize);
      this._densityQuery = null;
    }
    if (this.config.pixelRatio === 'device' && window.matchMedia) {
      const query = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
      if (query.addEventListener) {
        this._densityQuery = query;
        query.addEventListener('change', this._boundResize);
      }
    }
    const ratio = this._ratio();
    const hasSize = width > 0 && height > 0;
    const changed = this._hasSize !== hasSize;
    this._hasSize = hasSize;
    this.exitingTrails.length = 0;
    this._previousPose = null;
    this._restartSearch();
    const style = this.canvas.style;
    if (embedded) {
      // Ignore intrinsic bitmap dimensions in auto-sized parents.
      style.display = 'block';
      style.contain = 'size';
      style.width = style.height = '100%';
    } else if (ratio !== 1) {
      style.display = this._originalSize[2];
      style.contain = this._originalSize[3];
      this.canvas.style.width = width + 'px';
      this.canvas.style.height = height + 'px';
    } else {
      [this.canvas.style.width, this.canvas.style.height, this.canvas.style.display, this.canvas.style.contain] = this._originalSize;
    }
    this.canvas.width = hasSize ? Math.max(1, Math.round(width * ratio)) : 0;
    this.canvas.height = hasSize ? Math.max(1, Math.round(height * ratio)) : 0;
    this.centerX = width / 2;
    this.centerY = height / 2;
    if (hasSize) this.ctx.setTransform(this.canvas.width / width, 0, 0, this.canvas.height / height, 0, 0);
    this._updateCamera();
    this._texture = null;
    if (this._blend && hasSize) {
      const blend = this._blend;
      if (!blend.flattened) blend.source = backdrop(blend.from, width, height);
      blend.target = backdrop(blend.to, width, height);
    }
    this.backgroundGradient = null;
    if (this.isRunning && (changed || this._isStatic())) this._syncPlayback();
    else if (!this.isRunning && this._painted && hasSize && !document.hidden) this._render();
  }

  /**
   * Randomize a star's position, size, and hue in place.
   * @private
   */
  _resetStar(star) {
    star.x = (Math.random() - 0.5) * 2000;
    star.y = (Math.random() - 0.5) * 2000;
    // A ray through the exact center never crosses a screen edge.
    if (star.x === 0 && star.y === 0) star.x = 1;
    star.z = Math.random() * 2000;
    star.startZ = star.z;
    star.sizeFactor = Math.random();
    star.hueFactor = Math.random();
    if (this._blend) star.fromHue = sampleHue(this._blend.from, star.hueFactor);
    this._styleStar(star);
    return star;
  }

  /** Reuse a star's position within the size and hue ranges during scene changes. @private */
  _styleStar(star) {
    const { starSize } = this.config;
    star.baseSize = mix(starSize.min, starSize.max, star.sizeFactor);
    const blend = this._blend;
    const target = sampleHue(blend ? blend.to : this.config, star.hueFactor);
    star.hue = blend ? hue(star.fromHue, target, blend.amount) : target;
  }

  /**
   * Create a new star object
   * @private
   */
  _createStar() {
    return this._resetStar({});
  }

  /**
   * Project 3D coordinates to 2D canvas space
   * @private
   */
  _project(x, y, z, offsetX = this._offsetX, offsetY = this._offsetY) {
    const scale = this.config.focalLength / (this.config.focalLength + z);
    // Lateral camera movement diminishes with distance. Cap it near the lens.
    const parallax = Math.min(1, scale);
    return {
      x: this.centerX + offsetX * parallax + x * scale,
      y: this.centerY + offsetY * parallax + y * scale,
      scale: scale,
    };
  }

  /** Invert the two projection regions at the padded screen edge. @private */
  _edgeRatio(position, offset, bound) {
    const far = Math.abs(position + offset);
    if (far >= bound) return far / bound;
    return Math.abs(position) / (bound - Math.sign(position) * offset);
  }

  /** @private */
  _watchPointer() {
    const enabled = this.config.pointerParallax && !this._destroyed;
    const method = enabled ? 'addEventListener' : 'removeEventListener';
    window[method]('pointermove', this._onPointer, { passive: true });
    window[method]('blur', this._recenter);
    document[method]('pointerleave', this._recenter);
    if (!enabled) {
      this._recenter();
      this._pointerX = this._pointerY = 0;
    }
  }

  /** @private */
  _updateCamera(deltaTime = 0) {
    const radius = this._isStatic() ? 0 : this.config.cameraDrift * Math.min(this.centerX, this.centerY) * 0.1;
    this._offsetX = radius ? Math.sin(this._activeTime * 0.00029) * radius * 0.8 : 0;
    this._offsetY = radius ? Math.sin(this._activeTime * 0.00043) * radius * 0.6 : 0;
    if (this.config.pointerParallax && !this._isStatic()) {
      const weight = 1 - Math.exp(-deltaTime / 160);
      this._pointerX += (this._aimX - this._pointerX) * weight;
      this._pointerY += (this._aimY - this._pointerY) * weight;
      const bound = Math.min(this.centerX, this.centerY) * 0.2;
      const x = this._offsetX + bound * this.config.pointerParallax * this._pointerX;
      const y = this._offsetY + bound * this.config.pointerParallax * this._pointerY;
      const scale = bound / Math.max(bound, Math.hypot(x, y), 1);
      this._offsetX = x * scale;
      this._offsetY = y * scale;
    }
  }

  /**
   * Update star positions with delta time compensation
   * @private
   * @param {number} deltaTime - Time elapsed since last frame in milliseconds
   */
  _update(deltaTime) {
    const oldX = this._previousPose?.x ?? this._offsetX;
    const oldY = this._previousPose?.y ?? this._offsetY;
    const oldGlow = this._previousPose?.glow ?? this.config.glow;
    this._previousPose = null;
    this._updateCamera(deltaTime);
    const { focalLength, trailEffect } = this.config;
    const speed = this.config.speed * this._advanceWarp(deltaTime);
    const steps = deltaTime * 60 / 1000;
    const distance = speed * steps;
    const lifetime = this._trailFrames(trailEffect);

    // Advance detached tails independently of their recycled stars.
    let live = 0;
    for (const trail of this.exitingTrails) {
      trail.age += steps;
      if (trail.age < trail.lifetime) this.exitingTrails[live++] = trail;
    }
    this.exitingTrails.length = live;

    for (const star of this.stars) {
      const previousZ = star.z;
      star.z -= distance;

      // Solve for the depth where the entire disc has passed either edge.
      // The projection denominator is focalLength + z, so z=0 is still visible.
      const margin = 2 * star.baseSize * (this.config.glow ? 6 : 1);
      const exitZ = focalLength * (Math.max(
        this._edgeRatio(star.x, this._offsetX, this.centerX + margin),
        this._edgeRatio(star.y, this._offsetY, this.centerY + margin)
      ) - 1);
      if (star.z > exitZ) continue;

      // Interpolate the signed distance to the edge, including camera travel.
      const oldMargin = 2 * star.baseSize * (oldGlow ? 6 : 1);
      const oldExit = oldX === this._offsetX && oldY === this._offsetY && oldMargin === margin ? exitZ :
        focalLength * (Math.max(
          this._edgeRatio(star.x, oldX, this.centerX + oldMargin),
          this._edgeRatio(star.y, oldY, this.centerY + oldMargin)
        ) - 1);
      if (previousZ > oldExit && lifetime > 0) {
        const outside = exitZ - star.z;
        const fraction = outside / (previousZ - oldExit + outside);
        const age = fraction * steps;
        const z = oldExit === exitZ ? exitZ : star.z + fraction * distance;
        if (age < lifetime && z > -focalLength) {
          this.exitingTrails.push({ ...star, z, age, lifetime, speed,
            offsetX: this._offsetX + fraction * (oldX - this._offsetX),
            offsetY: this._offsetY + fraction * (oldY - this._offsetY) });
        }
      }
      this._resetStar(star);
    }
  }

  /**
   * Trail duration in 60 Hz frame units, capped at half a second.
   * @private
   */
  _trailFrames(strength) {
    return 30 * strength / (10 - 9 * strength);
  }

  /** Draw a soft halo from at most 36 tinted sprites per instance. @private */
  _drawHalo(hue, x, y, radius, alpha) {
    if (!this._halos) this._halos = new Map();
    const tint = Math.round(hue / 10) * 10 % 360;
    let sprite = this._halos.get(tint);
    if (!sprite) {
      sprite = document.createElement('canvas');
      sprite.width = sprite.height = 48;
      const ctx = sprite.getContext('2d', { willReadFrequently: true });
      const gradient = ctx.createRadialGradient(24, 24, 0, 24, 24, 24);
      const color = `${tint}, ${this.config.starColors.saturation}%, 80%`;
      gradient.addColorStop(0, `hsla(${color}, 1)`);
      gradient.addColorStop(0.4, `hsla(${color}, .35)`);
      gradient.addColorStop(1, `hsla(${color}, 0)`);
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 48, 48);
      this._halos.set(tint, sprite);
    }
    const previous = this.ctx.globalAlpha;
    this.ctx.globalAlpha = previous * alpha;
    this.ctx.drawImage(sprite, x - radius, y - radius, radius * 2, radius * 2);
    this.ctx.globalAlpha = previous;
  }

  /**
   * Draw a projected star or the remaining segment of an exiting trail.
   * @private
   */
  _drawStar(star, trailDepth, opacity = 1, trailOnly = false) {
    const { focalLength, starColors } = this.config;
    const ctx = this.ctx;
    const offsetX = trailOnly ? star.offsetX : this._offsetX;
    const offsetY = trailOnly ? star.offsetY : this._offsetY;
    const p = this._project(star.x, star.y, star.z, offsetX, offsetY);
    if (!Number.isFinite(p.scale) || p.scale <= 0) return;

    // Limit growth near the camera without limiting outward motion.
    const size = star.baseSize * Math.min(2, p.scale);
    const brightness = Math.min(1, p.scale * 0.7) * opacity;
    const color = `hsla(${star.hue}, ${starColors.saturation}%, ${starColors.lightness}%, ${brightness})`;
    const depth = Math.min(trailDepth, star.startZ - star.z);
    if (depth > 0) {
      const tail = this._project(star.x, star.y, star.z + depth, offsetX, offsetY);
      const dx = p.x - tail.x;
      const dy = p.y - tail.y;
      if (dx * dx + dy * dy > size * size) {
        const { x, y } = tail;
        const fade = ctx.createLinearGradient(x, y, p.x, p.y);
        fade.addColorStop(0, 'transparent');
        fade.addColorStop(1, color);
        ctx.strokeStyle = fade;
        ctx.lineWidth = size * 2;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }
    }

    if (trailOnly) return;
    if (this.config.glow) this._drawHalo(star.hue, p.x, p.y, size * 6, brightness * this.config.glow);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, size, 0, Math.PI * 2);
    ctx.fill();
  }

  /**
   * Render stars to canvas
   * @private
   */
  _render() {
    if (!this._hasSize) return;
    this._painted = true;
    // Redraw from geometry so rounding cannot preserve old pixels.
    this.ctx.clearRect(0, 0, this.centerX * 2, this.centerY * 2);
    this._drawBackgroundGradient();

    for (const trail of this.exitingTrails) {
      const remaining = trail.lifetime - trail.age;
      this._drawStar(trail, remaining * trail.speed, remaining / trail.lifetime, true);
    }
    const trailDepth = this.effectiveSpeed * this._trailFrames(this.config.trailEffect);
    for (const star of this.stars) this._drawStar(star, trailDepth);
  }

  /**
   * Animation loop
   * @private
   */
  _animate() {
    if (!this.isRunning || !this._hasSize || document.hidden || this._isStatic()) return;

    // Track frame timestamp for FPS measurement and delta time
    const timestamp = performance.now();
    const deltaTime = this.lastFrameTime === null ? 0 : timestamp - this.lastFrameTime;
    this.lastFrameTime = timestamp;
    this._activeTime += deltaTime;
    const now = this._activeTime;

    this.performanceStats.frameTimestamps.push(now);

    // Cap rolling window to cover the longest measurement duration, plus headroom.
    if (this.performanceStats.frameTimestamps.length > this.performanceStats.maxFrameSamples) {
      this.performanceStats.frameTimestamps.shift();
    }

    if (this.performanceStats.frameTimestamps.length >= 10) {
      const timestamps = this.performanceStats.frameTimestamps;
      const avgInterval = (timestamps[timestamps.length - 1] - timestamps[0]) / (timestamps.length - 1);
      this.performanceStats.measuredFPS = 1000 / avgInterval;
      this.performanceStats.currentFPS = Math.round(this.performanceStats.measuredFPS);
    }

    // Start calibration timer on first frame
    if (this.performanceStats.calibrationStartTime === null) {
      this.performanceStats.calibrationStartTime = now;
    }

    // Run optimization (both initial calibration and continuous optimization)
    if (!this._jump && !this._blend) {
      if (this._settleUntil) {
        if (now >= this._settleUntil) {
          this._settleUntil = 0;
          this._resetSamples();
        }
      } else this._runOptimization(now);
    }

    // Even a zero-distance update would recycle stars outside the viewport.
    if (this._blend) this._advanceScene(deltaTime);
    if (deltaTime > 0) this._update(deltaTime);
    this._render();
    const id = requestAnimationFrame(() => {
      if (this.animationId === id) this._animate();
    });
    this.animationId = id;
  }

  /** Discard mixed-workload measurements while retaining the last displayed FPS. @private */
  _resetSamples() {
    this.performanceStats.frameTimestamps.length = 0;
    this.performanceStats.calibrationStartTime = null;
  }

  /** A change in rendering cost invalidates both sides of the comparison. @private */
  _restartSearch() {
    const stats = this.performanceStats;
    if (stats.trial) this._setCount(stats.trial.count);
    stats.trial = null;
    stats.upper = null;
    stats.retryAt = 0;
    stats.reduceAt = 0;
    stats.savedCount = null;
    this._resetSamples();
    if (this.lastFrameTime !== null) stats.calibrationStartTime = this._activeTime;
  }

  /** Grow quickly with bounded steps, then bisect good and bad counts. @private */
  _optimizeAuto(now) {
    const stats = this.performanceStats;
    const trial = stats.trial;
    const fps = stats.measuredFPS;
    const ratio = fps / stats.targetFPS;
    const elapsed = now - stats.calibrationStartTime;
    const growing = trial && this.starCount > trial.count;
    // Abort a clearly overloaded trial early. Allow ordinary frame jitter to settle.
    const windowMs = growing && ratio < 0.8 ? 250 : 750;
    if (elapsed < windowMs || stats.frameTimestamps.length < 10) return;
    this._resetSamples();

    if (trial) {
      stats.trial = null;
      const failed = ratio < 0.95 && (growing || fps <= trial.fps * 1.03);
      if (failed) {
        if (growing) stats.upper = this.starCount;
        else {
          stats.upper = null;
          stats.reduceAt = now + 30000;
        }
        this._setCount(trial.count);
        if (this.config.debug) console.log('Restored count', trial.count);
        // Verify recovery at the last good count before another increase.
        return;
      }
    }

    const count = this.starCount;
    const cap = Math.floor(this.config.maxStarCount);
    let next = count;
    if (ratio < 0.95 && count > 100 && now >= stats.reduceAt) {
      stats.upper = count;
      next = Math.max(100, Math.floor(count * (ratio < 0.85 ? 0.5 : 0.9)));
    } else if (ratio >= 0.97 && count < cap && now >= stats.retryAt) {
      if (stats.upper === null) next = Math.min(cap, count + Math.min(count, 4000));
      else if (stats.upper - count > Math.max(1, count * 0.05)) {
        next = Math.floor((count + stats.upper) / 2);
      } else {
        stats.retryAt = now + 30000;
        stats.upper = null;
      }
    }
    if (next !== count) {
      stats.trial = { count, fps };
      this._setCount(next);
      if (this.config.debug) console.log('Testing count', next, 'at', fps.toFixed(1), 'FPS');
    } else if (ratio >= 0.95 && stats.savedCount !== count && count >= 100) {
      this._saveCount();
      stats.savedCount = count;
    }
  }

  /**
   * Run FPS optimization (both initial calibration and continuous optimization)
   * @private
   */
  _runOptimization(now) {
    if (this.config.starCount === 'auto') return this._optimizeAuto(now);
    const stats = this.performanceStats;
    const initial = !stats.initialCalibrationComplete;
    const windowMs = initial ? stats.initialCalibrationDuration : stats.continuousOptimizationDuration;
    if (now - stats.calibrationStartTime < windowMs || stats.frameTimestamps.length < 10) return;
    // Keep only the boundary timestamp so the next window starts at this frame.
    stats.frameTimestamps.length = 1;
    stats.frameTimestamps[0] = now;
    stats.calibrationStartTime = now;
    if (!initial && now - stats.lastOptimizationTime < stats.optimizationInterval) return;

    const count = this.starCount;
    const limit = Math.floor(this.config.maxStarCount);
    const ratio = stats.measuredFPS / stats.targetFPS;
    const floor = Math.min(count, 100);
    let next;
    if (initial) {
      const stable = ratio >= 0.9 && ratio <= 1.5;
      if (stable || stats.initialCalibrationAttempts >= stats.maxInitialCalibrationAttempts ||
          (ratio > 1.5 && count === limit) || (ratio < 0.9 && count === floor)) {
        stats.initialCalibrationComplete = true;
        stats.lastOptimizationTime = now;
        this._saveCount();
        return;
      }
      stats.initialCalibrationAttempts++;
      next = Math.round(count * ratio * (0.75 + Math.min(ratio, 4) / 20));
    } else {
      if (ratio >= 0.85 && ratio <= 1.3) return;
      const change = Math.round(count * 0.2);
      next = Math.max(count - change, Math.min(count + change, Math.round(count * ratio * 0.9)));
    }
    next = Math.max(floor, Math.min(limit, next));
    if (next === count || (!initial && Math.abs(next - count) < count * 0.05)) return;
    if (this.config.debug) console.log('Adjusting stars', count, '→', next, 'at', stats.currentFPS, 'FPS');
    this._setCount(next);
    this._resetSamples();
    if (!initial) {
      stats.lastOptimizationTime = now;
      this._saveCount();
    }
  }

  /**
   * Subscribe only while the system owns the motion preference.
   * @private
   */
  _watchMotion() {
    if (this._motionQuery) {
      if (this._motionQuery.removeEventListener) {
        this._motionQuery.removeEventListener('change', this._onPlaybackChange);
      } else {
        this._motionQuery.removeListener(this._onPlaybackChange);
      }
      this._motionQuery = null;
    }
    if (!this._destroyed && this.config.reducedMotion === 'system' &&
        typeof window.matchMedia === 'function') {
      this._motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
      if (this._motionQuery.addEventListener) {
        this._motionQuery.addEventListener('change', this._onPlaybackChange);
      } else {
        this._motionQuery.addListener(this._onPlaybackChange);
      }
    }
  }

  /** @private */
  _isStatic() {
    return this.config.reducedMotion === 'always' || this._motionQuery?.matches === true;
  }

  /**
   * Reconcile playback intent with visibility and motion preferences.
   * Preserve the last FPS and active-time cooldown across suspensions.
   * @private
   */
  _syncPlayback() {
    if (this._isStatic()) {
      this.cancelWarp();
      if (this._blend) this._advanceScene(this._blend.duration);
      this._recenter();
      this._pointerX = this._pointerY = 0;
    }
    this._updateCamera();
    const visible = this.isRunning && this._hasSize && !document.hidden;
    if (visible && !this._isStatic()) {
      if (this.animationId === null) this._animate();
      return;
    }
    if (this.animationId !== null) cancelAnimationFrame(this.animationId);
    this.animationId = null;
    this.lastFrameTime = null;
    this._resetSamples();
    if (visible) this._render();
  }

  /** Current travel speed, including any active warp. */
  get effectiveSpeed() {
    return this.config.speed * this._multiplier;
  }

  /** Start or smoothly retarget a timed warp while playing. */
  warp(options = {}) {
    if (!this._isObject(options)) throw new Error('Expected warp options');
    const { duration = 3000, intensity = 8 } = options;
    if (!Number.isFinite(duration) || duration < 100 || duration > 15000 ||
        !Number.isFinite(intensity) || intensity < 1 || intensity > 12) {
      throw new Error('Expected duration 100–15000 ms and intensity 1–12');
    }
    if (!this.isRunning || this._destroyed || this._isStatic()) return;
    this._jump = { duration, intensity, start: this._multiplier, elapsed: 0 };
  }

  /** Restore the latest base speed and start a fresh measurement window. */
  cancelWarp() {
    if (!this._jump) return;
    this._jump = null;
    this._multiplier = 1;
    // Detached streaks still cost draw time after cancellation.
    let remaining = 0;
    for (const trail of this.exitingTrails) remaining = Math.max(remaining, trail.lifetime - trail.age);
    this._settleUntil = remaining ? this._activeTime + remaining * 1000 / 60 : 0;
    this._resetSamples();
  }

  /** Integrate the smoothstep ramps exactly, even across a phase boundary. @private */
  _advanceWarp(deltaTime) {
    if (!this._jump || !deltaTime) return this._multiplier;
    const { start, intensity, duration, elapsed } = this._jump;
    const integral = t => {
      const head = Math.min(1, t / 0.25);
      const tail = Math.max(0, Math.min(1, (t - 0.7) / 0.3));
      const area = x => x ** 3 * (1 - 0.5 * x);
      return intensity * Math.min(t, 1) + Math.max(0, t - 1)
        + (start - intensity) * 0.25 * (head - area(head))
        + (1 - intensity) * 0.3 * area(tail);
    };
    this._jump.elapsed += deltaTime;
    const t = this._jump.elapsed / duration;
    const ease = x => x * x * (3 - 2 * x);
    if (t >= 1 - 1e-10) this.cancelWarp();
    else if (t < 0.25) this._multiplier = start + (intensity - start) * ease(t / 0.25);
    else if (t <= 0.7) this._multiplier = intensity;
    else this._multiplier = intensity + (1 - intensity) * ease((t - 0.7) / 0.3);
    return (integral(t) - integral(elapsed / duration)) * duration / deltaTime;
  }

  /**
   * Start the animation
   */
  start() {
    if (this.isRunning || this._destroyed) return;
    this.isRunning = true;
    this._syncPlayback();
  }

  /**
   * Stop the animation
   */
  stop() {
    this.isRunning = false;
    this._syncPlayback();
  }

  /**
   * Update configuration. Safe to call while running; the animation loop
   * picks up the new state on the next frame without resetting delta time.
   * @param {Object} newConfig - New configuration options
   */
  updateConfig(newConfig) {
    if (this._destroyed) return;
    if (!this._isObject(newConfig)) throw new Error('Expected a configuration object');

    const patch = { ...newConfig };
    this._applyScene(this._patch(this._overrides, patch), patch);
  }

  /** Blend toward a named preset on the playback clock. */
  transitionTo(preset, duration = 1000) {
    if (this._destroyed) return;
    if (typeof preset !== 'string' || !Number.isFinite(duration) || duration < 0 || duration > 30000) {
      throw new Error('Expected a preset and a duration of 0–30000 ms');
    }
    this._applyScene({ ...this._overrides, preset }, { preset }, null, duration);
  }

  /** @private */
  _beginScene(from, to, duration) {
    const width = this.centerX * 2;
    const height = this.centerY * 2;
    const old = this._blend;
    let source = this._texture;
    this._texture = null;
    if (old?.source && old.target) {
      source = old.source;
      composite(source.getContext('2d'), source, old.target, old.amount, source.width, source.height);
      old.target = null;
    }
    this._blend = null;
    for (const star of this.stars) star.fromHue = star.hue;
    if (this._hasSize && !source) source = backdrop(from, width, height);
    const target = this._hasSize ? backdrop(to, width, height) : null;
    this._blend = {
      from, to, duration, elapsed: 0, amount: 0, source, target, flattened: !!old?.source,
      startCount: this.starCount, endCount: this._resolveStarCount(to.starCount),
    };
    this._syncScene();
  }

  /** Keep animated values separate from the immutable destination. @private */
  _syncScene() {
    const { to } = this._blend;
    this.config = { ...to, starSize: { ...to.starSize }, starColors: { ...to.starColors, hue: [0, 0] } };
    this._advanceScene(0);
  }

  /** @private */
  _advanceScene(delta) {
    const blend = this._blend;
    blend.elapsed += delta;
    const t = Math.min(1, blend.elapsed / blend.duration);
    const amount = blend.amount = t * t * (3 - 2 * t);
    if (t === 1) {
      this.config = blend.to;
      this._texture = blend.to.nebula ? blend.target : null;
      this._blend = null;
      this._resetSamples();
      this._halos = null;
      if (!this.config.trailEffect) this.exitingTrails.length = 0;
    } else interpolate(this.config, blend.from, blend.to, amount);
    const count = Math.round(mix(blend.startCount, blend.endCount, amount));
    if (count !== this.starCount) this._setCount(count);
    for (const star of this.stars) this._styleStar(star);
  }

  /** Restore a visual setting from the current preset. */
  clearOverride(key) {
    if (this._destroyed) return;
    if (!['starCount', 'speed', 'glow', 'cameraDrift', 'starSize', 'starColors',
      'background', 'nebula', 'trailEffect', 'focalLength'].includes(key)) {
      throw new Error('Expected a visual option');
    }
    const overrides = { ...this._overrides };
    delete overrides[key];
    this._applyScene(overrides, { [key]: true }, key);
  }

  /** @private */
  _applyScene(overrides, newConfig, cleared, duration = 0) {
    const candidate = this._resolveScene(overrides);
    this._overrides = overrides;
    const selecting = newConfig.preset !== undefined;
    if (selecting) newConfig = { ...newConfig, ...candidate };
    const previous = this.config;
    const continuing = this._blend && !selecting;
    if (this._isStatic()) duration = 0;
    if (cleared) newConfig[cleared] = candidate[cleared];
    const sizeChanged = candidate.resizeMode !== this.config.resizeMode || candidate.pixelRatio !== this.config.pixelRatio;
    const motionChanged = candidate.reducedMotion !== this.config.reducedMotion;
    if (candidate.cameraDrift !== this.config.cameraDrift ||
        candidate.pointerParallax !== this.config.pointerParallax || !!candidate.glow !== !!this.config.glow) {
      if (!this._previousPose) {
        this._previousPose = { x: this._offsetX, y: this._offsetY, glow: this.config.glow };
      }
    }
    this.config = candidate;
    if (previous.pointerParallax !== candidate.pointerParallax) this._watchPointer();
    this._restartSearch();
    if (!candidate.glow || newConfig.starColors) this._halos = null;

    if (newConfig.starCount !== undefined || newConfig.maxStarCount !== undefined ||
        newConfig.targetFPS !== undefined) {
      const stats = this.performanceStats;
      stats.targetFPS = candidate.targetFPS;
      stats.maxFrameSamples = Math.ceil(3 * candidate.targetFPS) + 60;
      stats.initialCalibrationComplete = false;
      stats.initialCalibrationAttempts = 0;
      stats.lastOptimizationTime = null;
      this._setCount(newConfig.starCount === undefined || (duration && selecting) ? this.starCount : candidate.starCount);
    }

    const backgroundChanged = newConfig.background !== undefined || newConfig.nebula !== undefined;
    if (continuing) {
      const blend = this._blend;
      blend.to = candidate;
      blend.from = this._patch(blend.from, newConfig);
      if (newConfig.starColors?.hue !== undefined) {
        for (const star of this.stars) star.fromHue = sampleHue(candidate, star.hueFactor);
      }
      if (newConfig.starCount !== undefined) blend.startCount = this.starCount;
      blend.endCount = this._resolveStarCount(candidate.starCount);
      if (backgroundChanged) {
        if (newConfig.nebula !== undefined) blend.from.nebula = candidate.nebula;
        if (newConfig.background !== undefined) blend.from.background = candidate.background;
        blend.flattened = false;
        if (this._hasSize) {
          blend.source = backdrop(blend.from, this.centerX * 2, this.centerY * 2);
          blend.target = backdrop(candidate, this.centerX * 2, this.centerY * 2);
        }
      }
      this._syncScene();
    } else if (duration) {
      this._beginScene(previous, candidate, duration);
    } else {
      this._blend = null;
      if (newConfig.starColors || newConfig.starSize) {
        for (const star of this.stars) this._styleStar(star);
      }
      if (newConfig.trailEffect === 0 || newConfig.focalLength !== undefined) this.exitingTrails.length = 0;
    }
    if (backgroundChanged) {
      this._texture = null;
      this.backgroundGradient = null;
    }
    if (newConfig.cameraDrift !== undefined || newConfig.pointerParallax !== undefined) this._updateCamera();
    if (motionChanged) this._watchMotion();
    if (sizeChanged) this.resize();
    if (motionChanged || (!sizeChanged && this._isStatic())) this._syncPlayback();
  }

  /**
   * Clean up and destroy the starfield instance
   */
  destroy() {
    if (this._destroyed) return;
    this._destroyed = true;
    this._blend = null;
    this._texture = null;
    this.cancelWarp();
    this._watchPointer();
    this._halos = null;
    this.stop();
    document.removeEventListener('visibilitychange', this._onPlaybackChange);
    this._watchMotion();
    window.removeEventListener('resize', this._boundResize);
    this._observer?.disconnect();
    this._densityQuery?.removeEventListener('change', this._boundResize);
    this._parent = null;
    [this.canvas.style.width, this.canvas.style.height, this.canvas.style.display, this.canvas.style.contain] = this._originalSize;
    this.ctx.clearRect(0, 0, this.centerX * 2, this.centerY * 2);
    this.stars = [];
    this.exitingTrails.length = 0;
  }

  /**
   * Get the current star population, excluding detached trails.
   * @returns {number} Active stars, or zero after destruction
   */
  getStarCount() {
    return this.stars.length;
  }

  /**
   * Get current measured FPS from the rolling timestamp window.
   * @returns {number} Last measured FPS, initially zero
   */
  getCurrentFPS() {
    return this.performanceStats.currentFPS;
  }
}
