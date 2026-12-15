import Base from './Starfield.js';
import { backdrop } from './scenes.js';

// One oriented quad per head and its streak, or per detached tail.
const vertices = `#version 300 es
layout(location=0) in vec4 path;
layout(location=1) in vec4 style;
uniform vec2 viewport;
uniform float glow;
out vec2 local;
flat out vec4 paint;
flat out float distanceToTail;
void main() {
  vec2 direction = path.zw - path.xy;
  distanceToTail = length(direction);
  vec2 axis = distanceToTail > 0. ? direction / distanceToTail : vec2(1., 0.);
  float margin = style.x * (glow > 0. && style.w > 0. ? 6. : 1.) + 1.;
  local = vec2((gl_VertexID & 1) == 0 ? -margin : distanceToTail + margin,
               gl_VertexID < 2 ? -margin : margin);
  vec2 position = path.xy + local.x * axis + local.y * vec2(-axis.y, axis.x);
  gl_Position = vec4(position / viewport * vec2(2., -2.) + vec2(-1., 1.), 0., 1.);
  paint = style;
}`;

const fragments = `#version 300 es
precision highp float;
in vec2 local;
flat in vec4 paint;
flat in float distanceToTail;
uniform vec2 palette;
uniform float glow;
out vec4 pixel;
vec3 hsl(float hue, float light) {
  vec3 wave = abs(mod(hue / 60. + vec3(0., 4., 2.), 6.) - 3.) - 1.;
  return light + palette.x * min(light, 1. - light) * (2. * clamp(wave, 0., 1.) - 1.);
}
void main() {
  float r = paint.x;
  float d = length(local);
  float aa = max(fwidth(d), 0.001);
  vec3 rgb = hsl(paint.z, palette.y);
  float trail = 0.;
  if (distanceToTail > r && local.x >= 0. && local.x < distanceToTail) {
    trail = (1. - local.x / distanceToTail) * clamp((r - abs(local.y)) / aa + 0.5, 0., 1.);
  }
  pixel = vec4(rgb, 1.) * (trail * paint.y);
  if (paint.w > 0.) {
    if (glow > 0.) {
      float t = d / (6. * r);
      float halo = paint.y * glow * max(0., t < 0.4 ? 1. - 1.625 * t : (1. - t) * 0.35 / 0.6);
      pixel = mix(pixel, vec4(hsl(round(paint.z / 10.) * 10., 0.8), 1.), halo);
    }
    float head = paint.y * clamp((r - d) / aa + 0.5, 0., 1.);
    pixel = mix(pixel, vec4(rgb, 1.), head);
  }
}`;

const screen = `#version 300 es
out vec2 uv;
void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  uv = vec2(corner.x, 1. - corner.y);
  gl_Position = vec4(corner * 2. - 1., 0., 1.);
}`;

const background = `#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D first;
uniform sampler2D second;
uniform float amount;
out vec4 pixel;
void main() {
  pixel = mix(texture(first, uv), texture(second, uv), amount);
}`;

function program(gl, vertex, fragment, names) {
  const id = gl.createProgram();
  if (!id) throw new Error('Cannot allocate shader program');
  try {
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      if (!shader) throw new Error('Cannot allocate shader');
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(id, shader);
      gl.deleteShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    }
    gl.linkProgram(id);
    if (!gl.getProgramParameter(id, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(id));
    const result = { id };
    for (const name of names) result[name] = gl.getUniformLocation(id, name);
    return result;
  } catch (error) {
    gl.deleteProgram(id);
    throw error;
  }
}

class WebGLRenderer {
  constructor(gl, field) {
    this.name = 'webgl2';
    this.gl = gl;
    this.init();
    this.fail = reason => {
      this.lost = true;
      field._syncPlayback();
      gl.canvas.dispatchEvent(new CustomEvent('starfielderror', {
        detail: new Error('WebGL unavailable. Recreate with a fresh Canvas 2D element. ' + reason),
      }));
    };
    this.onLoss = event => {
      event.preventDefault();
      clearTimeout(this.timeout);
      this.timeout = setTimeout(() => this.fail('Recovery timed out.'), 10000);
      this.lost = true;
      field._syncPlayback();
    };
    this.onRestore = () => {
      clearTimeout(this.timeout);
      try {
        this.init();
        this.lost = false;
        this.resize();
        field._syncPlayback();
        if (!field.isRunning && field._painted) field._render();
      } catch (error) {
        this.fail(error.message);
      }
    };
    gl.canvas.addEventListener('webglcontextlost', this.onLoss);
    gl.canvas.addEventListener('webglcontextrestored', this.onRestore);
  }

  init() {
    const gl = this.gl;
    this.limit = Math.min(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE), ...gl.getParameter(gl.MAX_VIEWPORT_DIMS));
    this.heads = program(gl, vertices, fragments, ['viewport', 'glow', 'palette']);
    try {
      this.sky = program(gl, screen, background, ['first', 'second', 'amount']);
    } catch (error) {
      gl.deleteProgram(this.heads.id);
      throw error;
    }
    this.textures = [];
    this.buffer = gl.createBuffer();
    this.data = new Float32Array(0);
    this.vao = gl.createVertexArray();
    const texture = gl.createTexture();
    if (texture) this.textures.push({ id: texture });
    if (!this.buffer || !this.vao || !texture) {
      this.dispose();
      throw new Error('Cannot allocate WebGL resources');
    }
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    for (const i of [0, 1]) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16);
      gl.vertexAttribDivisor(i, 1);
    }
    gl.bindVertexArray(null);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  }

  resize() {
    const gl = this.gl;
    this.width = gl.drawingBufferWidth;
    this.height = gl.drawingBufferHeight;
    this.pixels = this.width * this.height;
    gl.viewport(0, 0, this.width, this.height);
  }

  trimTextures(count) {
    while (this.textures.length > count) this.gl.deleteTexture(this.textures.pop().id);
  }

  upload(unit, image, key) {
    const gl = this.gl;
    const slot = this.textures[unit] ?? (this.textures[unit] = { id: gl.createTexture() });
    if (!slot.id) throw new Error('Cannot allocate backdrop texture');
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, slot.id);
    if (key === slot.key && image === slot.image) return;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    if (gl.getError() && !gl.isContextLost()) throw new Error('Cannot upload backdrop');
    slot.key = key;
    slot.image = image;
  }

  drawSky(field) {
    const gl = this.gl;
    const blend = field._blend;
    if (!blend && !field.config.background && !field.config.nebula) return this.trimTextures(0);
    if (blend) {
      this.upload(0, blend.source, blend);
      this.upload(1, blend.target, blend.target);
    } else {
      this.trimTextures(1);
      if (!field._texture) field._texture = backdrop(field.config, field.centerX * 2, field.centerY * 2);
      this.upload(0, field._texture, field._texture);
    }
    gl.useProgram(this.sky.id);
    gl.uniform1i(this.sky.first, 0);
    gl.uniform1i(this.sky.second, blend ? 1 : 0);
    gl.uniform1f(this.sky.amount, blend ? blend.amount : 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  write(field, star, i, depth, opacity, head) {
    const x = head ? field._offsetX : star.offsetX;
    const y = head ? field._offsetY : star.offsetY;
    const p = field._project(star.x, star.y, star.z, x, y);
    const length = Math.min(depth, star.startZ - star.z);
    const tail = length > 0 ? field._project(star.x, star.y, star.z + length, x, y) : p;
    const data = this.data;
    data[i] = p.x;
    data[i + 1] = p.y;
    data[i + 2] = tail.x;
    data[i + 3] = tail.y;
    data[i + 4] = star.baseSize * Math.min(2, p.scale);
    data[i + 5] = Math.min(1, p.scale * 0.7) * opacity;
    data[i + 6] = star.hue;
    data[i + 7] = head;
  }

  draw(field) {
    const gl = this.gl;
    gl.clear(gl.COLOR_BUFFER_BIT);
    this.drawSky(field);
    gl.useProgram(this.heads.id);
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    const count = field.stars.length + field.exitingTrails.length;
    if (this.data.length < count * 8 || this.data.length > Math.max(1024, count * 32)) {
      this.data = new Float32Array(Math.max(128, 2 ** Math.ceil(Math.log2(count))) * 8);
      gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
      if (gl.getError() && !gl.isContextLost()) throw new Error('Cannot allocate star buffer');
    }
    let i = 0;
    for (const trail of field.exitingTrails) {
      const left = trail.lifetime - trail.age;
      this.write(field, trail, i, left * trail.speed, left / trail.lifetime, 0);
      i += 8;
    }
    const depth = field.effectiveSpeed * field._trailFrames(field.config.trailEffect);
    for (const star of field.stars) {
      this.write(field, star, i, depth, 1, 1);
      i += 8;
    }
    const { starColors, glow } = field.config;
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, i);
    gl.uniform2f(this.heads.viewport, field.centerX * 2, field.centerY * 2);
    gl.uniform2f(this.heads.palette, starColors.saturation / 100, starColors.lightness / 100);
    gl.uniform1f(this.heads.glow, glow);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
    gl.bindVertexArray(null);
  }

  destroy() {
    const gl = this.gl;
    gl.canvas.removeEventListener('webglcontextlost', this.onLoss);
    gl.canvas.removeEventListener('webglcontextrestored', this.onRestore);
    clearTimeout(this.timeout);
    if (!gl.isContextLost()) this.dispose();
    this.textures = [];
    this.data = null;
  }

  dispose() {
    const gl = this.gl;
    this.trimTextures(0);
    gl.useProgram(null);
    gl.deleteProgram(this.heads.id);
    gl.deleteProgram(this.sky.id);
    gl.deleteVertexArray(this.vao);
    gl.deleteBuffer(this.buffer);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }
}

function context(canvas) {
  return canvas.getContext('webgl2', { antialias: false, depth: false });
}

export class Starfield extends Base {
  _createRenderer(request) {
    if (!request || request === 'canvas2d') return super._createRenderer();
    if (request === 'auto') {
      const probe = context(document.createElement('canvas'));
      if (!probe) return super._createRenderer();
      try {
        new WebGLRenderer(probe, this).destroy();
      } catch {
        return super._createRenderer();
      } finally {
        probe.getExtension('WEBGL_lose_context')?.loseContext();
      }
    }
    const gl = context(this.canvas);
    if (!gl && request === 'auto') return super._createRenderer();
    if (!gl) throw new Error('WebGL 2 unavailable on this canvas');
    try {
      return new WebGLRenderer(gl, this);
    } catch (error) {
      throw new Error('WebGL initialization failed. Use a fresh Canvas 2D element. ' + error.message);
    }
  }
}

export default Starfield;
