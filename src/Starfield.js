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
    starCount: 'auto', // number or 'auto' for device detection
    maxStarCount: 10000, // maximum active stars
    speed: 0.6,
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
    this.config = this._mergeDeep(Starfield.defaults, options);

    // Validate configuration
    this._validateConfig(this.config);

    // Initialize state
    this.ctx = this.canvas.getContext('2d');
    this.stars = [];
    this.exitingTrails = [];
    this.animationId = null;
    this.isRunning = false;
    this.backgroundGradient = null; // Cached gradient object
    this.lastFrameTime = null; // For delta time calculation

    // Performance tracking for auto-optimization
    const targetFPS = 60;
    const continuousOptimizationDuration = 3000;
    this.performanceStats = {
      frameTimestamps: [],
      calibrationStartTime: null,
      initialCalibrationComplete: false,
      targetFPS,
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

    // Determine star count
    this.starCount = this._resolveStarCount(this.config.starCount);

    // Initialize stars
    for (let i = 0; i < this.starCount; i++) {
      this.stars.push(this._createStar());
    }

    // Set up canvas and resize handler
    this._setupCanvas();
    this._boundResize = () => this.resize();
    window.addEventListener('resize', this._boundResize);

    if (!Starfield._versionLogged) {
      console.log(`Starfield v${VERSION} - ${REPO_URL}`);
      Starfield._versionLogged = true;
    }

    // Auto-start if configured
    if (this.config.autoStart) {
      this.start();
    }
  }

  /**
   * Deep merge utility for configuration objects
   * @private
   */
  _mergeDeep(target, source) {
    const output = { ...target };
    if (this._isObject(target) && this._isObject(source)) {
      Object.keys(source).forEach((key) => {
        // Handle explicit false/null to allow overriding defaults
        if (source[key] === false || source[key] === null) {
          output[key] = source[key];
        } else if (this._isObject(source[key])) {
          if (!(key in target)) {
            Object.assign(output, { [key]: source[key] });
          } else {
            output[key] = this._mergeDeep(target[key], source[key]);
          }
        } else {
          Object.assign(output, { [key]: source[key] });
        }
      });
    }
    return output;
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
    const validate = (value, min, max, name) => {
      if (typeof value !== 'number' || !isFinite(value) || value < min || value > max) {
        throw new Error(`Invalid ${name}: must be a finite number between ${min} and ${max} (got ${value})`);
      }
    };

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
        });
      }
    }
  }

  /**
   * Setup canvas with background gradient if configured
   * @private
   */
  _setupCanvas() {
    this.resize();
  }

  /**
   * Draw background gradient on canvas
   * @private
   */
  _drawBackgroundGradient() {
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
          Math.max(this.canvas.width, this.canvas.height)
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
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
  }

  /**
   * Apply the active cap to explicit, cached and device-based counts.
   * @private
   */
  _resolveStarCount(count) {
    const requested = count === 'auto' ? this._detectDeviceCapability() : count;
    return Math.floor(Math.min(requested, this.config.maxStarCount));
  }

  /**
   * Detect device capability and return appropriate star count
   * @private
   */
  _detectDeviceCapability() {
    // Check for previously calibrated value
    try {
      // Try new namespaced key first
      let cached = localStorage.getItem(Starfield.STORAGE_KEY);

      // Fall back to legacy key for migration
      if (!cached) {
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

  /**
   * Resize canvas to match window size
   */
  resize() {
    this.exitingTrails.length = 0;
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
    this.centerX = this.canvas.width / 2;
    this.centerY = this.canvas.height / 2;
    // Invalidate cached gradient since canvas size changed
    // Next _drawBackgroundGradient() call will recreate with new dimensions
    this.backgroundGradient = null;
  }

  /**
   * Randomize a star's position, size, and hue in place.
   * @private
   */
  _resetStar(star) {
    const { starSize, starColors } = this.config;
    const [minHue, maxHue] = Array.isArray(starColors.hue)
      ? starColors.hue
      : [starColors.hue, starColors.hue];

    star.x = (Math.random() - 0.5) * 2000;
    star.y = (Math.random() - 0.5) * 2000;
    // A ray through the exact center never crosses a screen edge.
    if (star.x === 0 && star.y === 0) star.x = 1;
    star.z = Math.random() * 2000;
    star.startZ = star.z;
    star.baseSize = starSize.min + Math.random() * (starSize.max - starSize.min);
    star.hue = minHue + Math.random() * (maxHue - minHue);
    return star;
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
  _project(x, y, z) {
    const scale = this.config.focalLength / (this.config.focalLength + z);
    return {
      x: this.centerX + x * scale,
      y: this.centerY + y * scale,
      scale: scale,
    };
  }

  /**
   * Update star positions with delta time compensation
   * @private
   * @param {number} deltaTime - Time elapsed since last frame in milliseconds
   */
  _update(deltaTime) {
    const { speed, focalLength, trailEffect } = this.config;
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
      const margin = 2 * star.baseSize;
      const exitZ = focalLength * (Math.max(
        Math.abs(star.x) / (this.centerX + margin),
        Math.abs(star.y) / (this.centerY + margin)
      ) - 1);
      if (star.z > exitZ) continue;

      // Account for the part of this frame already spent outside the viewport.
      const age = (exitZ - star.z) / speed;
      if (previousZ > exitZ && age < lifetime && exitZ > -focalLength) {
        this.exitingTrails.push({ ...star, z: exitZ, age, lifetime, speed });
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

  /**
   * Draw a projected star or the remaining segment of an exiting trail.
   * @private
   */
  _drawStar(star, trailDepth, opacity = 1, trailOnly = false) {
    const { focalLength, starColors } = this.config;
    const ctx = this.ctx;
    const p = this._project(star.x, star.y, star.z);
    if (!Number.isFinite(p.scale) || p.scale <= 0) return;

    // Limit growth near the camera without limiting outward motion.
    const size = star.baseSize * Math.min(2, p.scale);
    const brightness = Math.min(1, p.scale * 0.7) * opacity;
    const color = `hsla(${star.hue}, ${starColors.saturation}%, ${starColors.lightness}%, ${brightness})`;
    const depth = Math.min(trailDepth, star.startZ - star.z);
    if (depth > 0) {
      const fraction = depth / (focalLength + star.z + depth);
      const dx = (p.x - this.centerX) * fraction;
      const dy = (p.y - this.centerY) * fraction;
      if (dx * dx + dy * dy > size * size) {
        const x = p.x - dx;
        const y = p.y - dy;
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
    // Redraw from geometry so rounding cannot preserve old pixels.
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this._drawBackgroundGradient();

    for (const trail of this.exitingTrails) {
      const remaining = trail.lifetime - trail.age;
      this._drawStar(trail, remaining * trail.speed, remaining / trail.lifetime, true);
    }
    const trailDepth = this.config.speed * this._trailFrames(this.config.trailEffect);
    for (const star of this.stars) this._drawStar(star, trailDepth);
  }

  /**
   * Animation loop
   * @private
   */
  _animate() {
    if (!this.isRunning) return;

    // Track frame timestamp for FPS measurement and delta time
    const now = performance.now();
    const deltaTime = this.lastFrameTime ? now - this.lastFrameTime : 1000 / 60;
    this.lastFrameTime = now;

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
    if (!this.performanceStats.calibrationStartTime) {
      this.performanceStats.calibrationStartTime = now;
    }

    // Run optimization (both initial calibration and continuous optimization)
    this._runOptimization(now);

    this._update(deltaTime);
    this._render();
    this.animationId = requestAnimationFrame(() => this._animate());
  }

  /**
   * Run FPS optimization (both initial calibration and continuous optimization)
   * @private
   */
  _runOptimization(now) {
    const stats = this.performanceStats;
    const isInitialPhase = !stats.initialCalibrationComplete;

    // Determine measurement duration based on phase
    const measurementDuration = isInitialPhase
      ? stats.initialCalibrationDuration
      : stats.continuousOptimizationDuration;

    const elapsed = now - stats.calibrationStartTime;

    // Wait for measurement period to complete
    if (elapsed < measurementDuration) {
      return;
    }

    // For continuous optimization, enforce minimum interval between adjustments
    if (!isInitialPhase) {
      if (stats.lastOptimizationTime && (now - stats.lastOptimizationTime) < stats.optimizationInterval) {
        // Reset timer for next measurement window
        stats.calibrationStartTime = now;
        return;
      }
    }

    if (stats.frameTimestamps.length < 10) return;

    const measuredFPS = stats.measuredFPS;
    const targetFPS = stats.targetFPS;
    const fpsRatio = measuredFPS / targetFPS;
    const maxStars = Math.floor(this.config.maxStarCount);

    if (isInitialPhase) {
      // INITIAL CALIBRATION (aggressive)

      // Check if we've reached max attempts or are within acceptable range
      const isWithinRange = fpsRatio >= 0.9 && fpsRatio <= 1.5;
      const maxAttemptsReached = stats.initialCalibrationAttempts >= stats.maxInitialCalibrationAttempts;

      if (isWithinRange || maxAttemptsReached) {
        // Mark initial calibration complete
        stats.initialCalibrationComplete = true;
        stats.lastOptimizationTime = now;

        if (this.config.debug) {
          if (maxAttemptsReached && !isWithinRange) {
            console.log(
              `Initial calibration: Max attempts reached (${stats.maxInitialCalibrationAttempts}). Final: ${measuredFPS.toFixed(1)} FPS with ${this.starCount} stars. Switching to continuous optimization.`
            );
          } else {
            console.log(
              `Initial calibration complete: ${measuredFPS.toFixed(1)} FPS, ${this.starCount} stars. Continuous optimization active.`
            );
          }
        }

        // Store final value in localStorage for future sessions
        try {
          localStorage.setItem(Starfield.STORAGE_KEY, this.starCount.toString());
        } catch (e) {
          // localStorage not available
        }

        // Reset timer for continuous optimization
        stats.calibrationStartTime = now;
        return;
      }

      // Continue initial calibration - adjust star count
      stats.initialCalibrationAttempts++;

      // Dynamic multiplier: more aggressive when further from target
      // Formula: 0.75 + (min(fpsRatio, 4) / 20)
      // Results: 1.5x→0.825, 2x→0.85, 3x→0.90, 4x+→0.95
      const aggressiveness = 0.75 + (Math.min(fpsRatio, 4) / 20);
      const newStarCount = Math.round(this.starCount * (fpsRatio * aggressiveness));
      const clampedCount = Math.max(100, Math.min(maxStars, newStarCount));

      // Check if we've hit max stars and can't increase further
      if (clampedCount === maxStars && this.starCount === maxStars && fpsRatio > 1.5) {
        stats.initialCalibrationComplete = true;
        stats.lastOptimizationTime = now;
        if (this.config.debug) {
          console.log(
            `Initial calibration complete: Max star count reached (${maxStars}), ${measuredFPS.toFixed(1)} FPS. Continuous optimization active.`
          );
        }
        try {
          localStorage.setItem(Starfield.STORAGE_KEY, maxStars.toString());
        } catch (e) {
          // localStorage not available
        }
        stats.calibrationStartTime = now;
        return;
      }

      if (this.config.debug) {
        console.log(
          `Initial calibration (${stats.initialCalibrationAttempts}/${stats.maxInitialCalibrationAttempts}): ${measuredFPS.toFixed(1)} FPS, adjusting ${this.starCount} → ${clampedCount} stars`
        );
      }

      // Reset calibration timer for next measurement (keep timestamps for rolling window)
      stats.calibrationStartTime = now;

      // Apply the adjustment in the current frame.
      this.updateConfig({ starCount: clampedCount });

    } else {
      // CONTINUOUS OPTIMIZATION (conservative)

      // Wider acceptable range for continuous mode (51-78 FPS for 60 target)
      const isWithinRange = fpsRatio >= 0.85 && fpsRatio <= 1.3;

      if (isWithinRange) {
        // Performance is acceptable, no adjustment needed
        stats.calibrationStartTime = now;
        return;
      }

      // Calculate adjustment with conservative multiplier
      const conservativeMultiplier = 0.9;
      let newStarCount = Math.round(this.starCount * (fpsRatio * conservativeMultiplier));

      // Limit adjustment to ±20% per step to avoid oscillation
      const maxChange = Math.round(this.starCount * 0.2);
      const minStars = this.starCount - maxChange;
      const maxStarsThisStep = this.starCount + maxChange;
      newStarCount = Math.max(minStars, Math.min(maxStarsThisStep, newStarCount));

      const clampedCount = Math.max(100, Math.min(maxStars, newStarCount));

      // Skip if change is too small (< 5%)
      const changePercent = Math.abs((clampedCount - this.starCount) / this.starCount);
      if (changePercent < 0.05) {
        stats.calibrationStartTime = now;
        return;
      }

      if (this.config.debug) {
        console.log(
          `Continuous optimization: ${measuredFPS.toFixed(1)} FPS, adjusting ${this.starCount} → ${clampedCount} stars`
        );
      }

      // Update timers
      stats.calibrationStartTime = now;
      stats.lastOptimizationTime = now;

      // Store updated value
      try {
        localStorage.setItem(Starfield.STORAGE_KEY, clampedCount.toString());
      } catch (e) {
        // localStorage not available
      }

      // Apply adjustment
      this.updateConfig({ starCount: clampedCount });
    }
  }

  /**
   * Start the animation
   */
  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this._animate();
  }

  /**
   * Stop the animation
   */
  stop() {
    this.isRunning = false;
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }
    this.lastFrameTime = null; // Reset for clean restart
  }

  /**
   * Update configuration. Safe to call while running; the animation loop
   * picks up the new state on the next frame without resetting delta time.
   * @param {Object} newConfig - New configuration options
   */
  updateConfig(newConfig) {
    // Validate new config before merging
    this._validateConfig(newConfig);

    // A disabled gradient has no settings to merge a partial patch into.
    const base = this.config.background === false && this._isObject(newConfig.background)
      ? { ...this.config, background: Starfield.defaults.background }
      : this.config;
    this.config = this._mergeDeep(base, newConfig);

    if (newConfig.starCount !== undefined || newConfig.maxStarCount !== undefined) {
      const oldStarCount = this.starCount;
      const requested = newConfig.starCount !== undefined ? newConfig.starCount : oldStarCount;
      this.starCount = this._resolveStarCount(requested);

      if (this.starCount > oldStarCount) {
        const starsToAdd = this.starCount - oldStarCount;
        for (let i = 0; i < starsToAdd; i++) {
          this.stars.push(this._createStar());
        }
      } else if (this.starCount < oldStarCount) {
        this.stars.splice(this.starCount);
      }
    }

    if (newConfig.starColors || newConfig.starSize) {
      const { starSize, starColors } = this.config;
      const [minHue, maxHue] = Array.isArray(starColors.hue)
        ? starColors.hue
        : [starColors.hue, starColors.hue];

      this.stars.forEach((star) => {
        if (newConfig.starSize) {
          star.baseSize = starSize.min + Math.random() * (starSize.max - starSize.min);
        }
        if (newConfig.starColors && newConfig.starColors.hue !== undefined) {
          star.hue = minHue + Math.random() * (maxHue - minHue);
        }
      });
    }

    if (newConfig.trailEffect === 0 || newConfig.focalLength !== undefined) {
      this.exitingTrails.length = 0;
    }

    // Invalidate gradient cache if background changed
    if (newConfig.background !== undefined) {
      this.backgroundGradient = null;
    }
  }

  /**
   * Clean up and destroy the starfield instance
   */
  destroy() {
    this.stop();
    window.removeEventListener('resize', this._boundResize);
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.stars = [];
    this.exitingTrails.length = 0;
  }

  /**
   * Get current measured FPS from the rolling timestamp window
   * @returns {number} Current FPS (0 if fewer than 10 frames collected)
   */
  getCurrentFPS() {
    return this.performanceStats.currentFPS;
  }
}
