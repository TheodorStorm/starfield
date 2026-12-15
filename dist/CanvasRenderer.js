import { backdrop, composite } from './scenes.js';

export default class CanvasRenderer {
  constructor(canvas) {
    this.name = 'canvas2d';
    this.ctx = canvas.getContext('2d');
    if (!this.ctx) throw new Error('Canvas 2D context unavailable');
  }

  resize(width, height) {
    const { canvas } = this.ctx;
    if (width && height) this.ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
  }

  destroy() {
    const { canvas } = this.ctx;
    this.ctx.resetTransform();
    this.ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  /**
   * Draw background gradient on canvas
   * @private
   */
  _drawBackgroundGradient(field) {
    if (field._blend) {
      const { source, target, amount } = field._blend;
      composite(this.ctx, source, target, amount, field.centerX * 2, field.centerY * 2);
      return;
    }
    if (field.config.nebula) {
      if (!field._texture) field._texture = backdrop(field.config, field.centerX * 2, field.centerY * 2);
      this.ctx.drawImage(field._texture, 0, 0, field.centerX * 2, field.centerY * 2);
      return;
    }
    if (!field.config.background) return;

    // Create and cache gradient object if not already cached
    if (!field.backgroundGradient) {
      const { centerX, centerY } = field;
      const { colors } = field.config.background;
      field.backgroundGradient = this.ctx.createRadialGradient(
        centerX, centerY, 0, centerX, centerY, 2 * Math.max(centerX, centerY)
      );
      colors.forEach(({ stop, color }) => {
        field.backgroundGradient.addColorStop(stop, color);
      });
    }

    // Draw the cached gradient
    this.ctx.fillStyle = field.backgroundGradient;
    this.ctx.fillRect(0, 0, field.centerX * 2, field.centerY * 2);
  }

  /** Draw a soft halo from at most 36 tinted sprites per instance. @private */
  _drawHalo(field, hue, x, y, radius, alpha) {
    if (!field._halos) field._halos = new Map();
    const tint = Math.round(hue / 10) * 10 % 360;
    let sprite = field._halos.get(tint);
    if (!sprite) {
      sprite = document.createElement('canvas');
      sprite.width = sprite.height = 48;
      const ctx = sprite.getContext('2d', { willReadFrequently: true });
      const gradient = ctx.createRadialGradient(24, 24, 0, 24, 24, 24);
      const color = `${tint}, ${field.config.starColors.saturation}%, 80%`;
      gradient.addColorStop(0, `hsla(${color}, 1)`);
      gradient.addColorStop(0.4, `hsla(${color}, .35)`);
      gradient.addColorStop(1, `hsla(${color}, 0)`);
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 48, 48);
      field._halos.set(tint, sprite);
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
  _drawStar(field, star, trailDepth, opacity = 1, trailOnly = false) {
    const { starColors } = field.config;
    const ctx = this.ctx;
    const offsetX = trailOnly ? star.offsetX : field._offsetX;
    const offsetY = trailOnly ? star.offsetY : field._offsetY;
    const p = field._project(star.x, star.y, star.z, offsetX, offsetY);
    if (!Number.isFinite(p.scale) || p.scale <= 0) return;

    // Limit growth near the camera without limiting outward motion.
    const size = star.baseSize * Math.min(2, p.scale);
    const brightness = Math.min(1, p.scale * 0.7) * opacity;
    const color = `hsla(${star.hue}, ${starColors.saturation}%, ${starColors.lightness}%, ${brightness})`;
    const depth = Math.min(trailDepth, star.startZ - star.z);
    if (depth > 0) {
      const tail = field._project(star.x, star.y, star.z + depth, offsetX, offsetY);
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
    if (field.config.glow) this._drawHalo(field, star.hue, p.x, p.y, size * 6, brightness * field.config.glow);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, size, 0, Math.PI * 2);
    ctx.fill();
  }

  /**
   * Render stars to canvas
   * @private
   */
  draw(field) {
    // Redraw from geometry so rounding cannot preserve old pixels.
    this.ctx.clearRect(0, 0, field.centerX * 2, field.centerY * 2);
    this._drawBackgroundGradient(field);

    for (const trail of field.exitingTrails) {
      const remaining = trail.lifetime - trail.age;
      this._drawStar(field, trail, remaining * trail.speed, remaining / trail.lifetime, true);
    }
    const trailDepth = field.effectiveSpeed * field._trailFrames(field.config.trailEffect);
    for (const star of field.stars) this._drawStar(field, star, trailDepth);
  }
}
