import Starfield from '../src/webgl.js';
import { backdrop } from '../src/scenes.js';
import { scenes } from './scenes.js';

const $ = id => document.getElementById(id);
let canvas = $('starfield-canvas');
let renderer = 'canvas2d';
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const clone = value => JSON.parse(JSON.stringify(value));
let options;
let field;
let preset = 'classic';
let requested = 300;
let gradient = scenes.classic.background;

const sliders = new Map();

let poll;
function stats() {
  clearTimeout(poll);
  if (document.hidden) return;
  const reduced = options.reducedMotion === 'always' || (options.reducedMotion === 'system' && motion.matches);
  if (field.isRunning && !reduced) poll = setTimeout(stats, 500);
  $('star-count').textContent = field.getStarCount().toLocaleString('en-US');
  $('fps-display').textContent = !field.isRunning ? 'Paused' : reduced ? 'Static'
    : field.getCurrentFPS() ? field.getCurrentFPS() + ' FPS' : 'Calibrating…';
  $('warp').disabled = !field.isRunning || reduced;
  $('cancel').disabled = !field._jump;
  $('effective').textContent = 'Base ' + field.config.speed.toFixed(2) + ' · Current ' + field.effectiveSpeed.toFixed(2);
  $('pause').textContent = field.isRunning ? 'Pause' : 'Play';
  $('reduced').hidden = !reduced;
  const { width = canvas.width, height = canvas.height } = field._backend;
  const density = field.centerX ? +(width / (field.centerX * 2)).toFixed(2) : 0;
  $('resolution').textContent = width + ' × ' + height + (field.renderer === 'canvas2d' ? ' · Canvas 2D · ' : ' · WebGL 2 · ') + density + '×';
  const { trial, retryAt, reduceAt } = field.performanceStats;
  const state = !field.isRunning || reduced || field._blend || field._jump || field._settleUntil ? 'Suspended'
    : options.starCount !== 'auto' ? 'Manual start · FPS protection on'
    : trial ? 'Testing ' + field.getStarCount() + ' stars'
    : field._activeTime < Math.max(retryAt, reduceAt) ? 'Cooling down'
    : field.getStarCount() === options.maxStarCount ? 'At cap' : 'Measuring';
  $('optimizer').textContent = state + ' · Target ' + options.targetFPS + ' FPS';
  $('custom').textContent = field._blend ? Math.round(field._blend.amount * 100) + '% blended' : '';
  $('count-help').textContent = options.starCount === 'auto'
    ? field.getStarCount() === options.maxStarCount
      ? options.maxStarCount < 50000
        ? 'Auto reached your population cap. Raise it to test more stars at the same target FPS.'
        : 'Auto reached the package limit of 50,000 stars.'
      : 'Auto tests more stars while FPS is stable and rolls back if FPS drops. The population cap limits the search.'
    : 'Raise Requested stars to add stars now, up to the population cap.';
}

function recreate(reset = false, changeRenderer = false) {
  const settings = reset ? {} : field?._overrides;
  const running = field?.isRunning;
  const request = reset ? 'canvas2d' : $('renderer').value;
  const next = document.createElement('canvas');
  next.setAttribute('aria-hidden', 'true');
  next.addEventListener('starfielderror', event => { $('error').textContent = event.detail.message; });
  canvas.after(next);
  try {
    const replacement = new Starfield(next, { ...settings, renderer: request });
    field?.destroy();
    canvas.remove();
    canvas = next;
    canvas.id = 'starfield-canvas';
    field = replacement;
    renderer = request;
    if (changeRenderer) {
      if (running) field.start();
      else { field.stop(); field._render(); }
    }
    options = clone(field.config);
    stats();
    return true;
  } catch (error) {
    next.remove();
    $('error').textContent = error.message;
    return false;
  } finally {
    $('renderer').value = renderer;
  }
}
$('renderer').onchange = () => { if (recreate(false, true)) refresh(); };

// Keep the requested settings independent of the optimizer's live population.
function apply(patch) {
  try {
    field.updateConfig(patch);
    options = clone(field._blend?.to ?? field.config);
    if (!field.isRunning) field._render();
    showOverrides();
    $('error').textContent = '';
    stats();
    return true;
  } catch (error) {
    $('error').textContent = error.message;
    return false;
  }
}

function slider(group, key, label, min, max, step) {
  const id = key === 'trailEffect' ? 'trail-effect' : key.replaceAll('.', '-');
  const box = document.createElement('div');
  box.innerHTML = '<div class="row"><label></label><input type="number"></div><input type="range">';
  const [number, range] = box.querySelectorAll('input');
  box.querySelector('label').htmlFor = id;
  box.querySelector('label').textContent = label;
  range.id = id;
  number.id = id + '-value';
  number.setAttribute('aria-label', label + ' value');
  const [name, prop, index] = key.split('.');
  function refresh() {
    if (name === 'pixelRatio' && options.pixelRatio === 'device') return;
    const value = name === 'starCount' ? requested : key.split('.').reduce((obj, k) => obj[k], options);
    number.value = range.value = value;
    number.disabled = range.disabled = name === 'starCount' && options.starCount === 'auto';
  }
  function change(input) {
    if (!input.reportValidity() || !Number.isFinite(input.valueAsNumber)) return refresh();
    const value = input.valueAsNumber;
    const patch = { [name]: value };
    if (prop) {
      patch[name] = clone(options[name]);
      if (index !== undefined) patch[name][prop][index] = value;
      else patch[name][prop] = value;
      if (name === 'starSize' && patch[name].min > patch[name].max) {
        patch[name][prop === 'min' ? 'max' : 'min'] = value;
      }
      if (name === 'deviceDetection' && options.starCount === 'auto') patch.starCount = 'auto';
    }
    if (apply(patch) && name === 'starCount') requested = value;
    syncSliders();
  }
  for (const input of [range, number]) {
    Object.assign(input, { min, max, step, required: true });
    input.addEventListener(input === range ? 'input' : 'change', () => change(input));
  }
  $(group).append(box);
  sliders.set(key, refresh);
}

function syncSliders() {
  sliders.forEach(refresh => refresh());
}

slider('pointer', 'pointerParallax', 'Pointer parallax', 0, 1, 0.01);
$('warp').onclick = () => {
  if (!$('duration').reportValidity() || !$('intensity').reportValidity()) return;
  field.warp({ duration: $('duration').valueAsNumber, intensity: $('intensity').valueAsNumber });
  stats();
};
$('cancel').onclick = () => { field.cancelWarp(); stats(); };
slider('motion-sliders', 'speed', 'Speed', 0.01, 10, 0.01);
slider('motion-sliders', 'trailEffect', 'Trail length', 0, 1, 0.01);
slider('motion-sliders', 'cameraDrift', 'Camera drift', 0, 1, 0.01);
slider('motion-sliders', 'glow', 'Glow', 0, 1, 0.01);
slider('motion-sliders', 'focalLength', 'Focal length', 50, 1000, 1);
slider('target', 'targetFPS', 'Target FPS', 15, 240, 1);
slider('star-sliders', 'starCount', 'Requested stars', 1, 50000, 1);
slider('star-sliders', 'maxStarCount', 'Population cap', 100, 50000, 1);
slider('star-sliders', 'starSize.min', 'Minimum size', 0.1, 10, 0.05);
slider('star-sliders', 'starSize.max', 'Maximum size', 0.1, 10, 0.05);
slider('star-sliders', 'starColors.hue.0', 'Hue start', 0, 360, 1);
slider('star-sliders', 'starColors.hue.1', 'Hue end', 0, 360, 1);
slider('star-sliders', 'starColors.saturation', 'Saturation', 0, 100, 1);
slider('star-sliders', 'starColors.lightness', 'Lightness', 0, 100, 1);
slider('ratio-settings', 'pixelRatio', 'Pixel ratio', 0.5, 3, 0.1);
$('fit').onchange = e => {
  $('viewport').classList.toggle('embedded', e.target.value === 'container');
  apply({ resizeMode: e.target.value });
};
$('deviceRatio').onchange = e => {
  $('ratio-settings').hidden = e.target.checked;
  apply({ pixelRatio: e.target.checked ? 'device' : 1 });
  if (!e.target.checked) syncSliders();
};
slider('device', 'deviceDetection.mobile', 'Mobile count', 1, 10000, 1);
slider('device', 'deviceDetection.desktop', 'Desktop count', 1, 10000, 1);

function renderStops() {
  $('stops').replaceChildren();
  gradient.colors.forEach(({ stop, color }, i) => {
    const row = document.createElement('div');
    row.className = 'stop';
    row.innerHTML = '<input type="color"><input type="text"><input type="number" min="0" max="1" step=".01"><input type="number" min="0" max="100" step="1"><button>×</button>';
    const [picker, hex, pos, alpha, remove] = row.children;
    ['Color', 'Hex color', 'Position', 'Opacity percent', 'Remove'].forEach((label, j) => {
      row.children[j].setAttribute('aria-label', label + ' stop ' + (i + 1));
      row.children[j].title = label;
    });
    hex.value = picker.value = color.slice(0, 7);
    pos.value = stop;
    alpha.value = Math.round(parseInt(color.slice(7) || 'ff', 16) / 2.55);
    function commit() {
      if (!/^#[a-f0-9]{6}$/i.test(hex.value) || !pos.value || !alpha.value ||
          !pos.reportValidity() || !alpha.reportValidity()) {
        $('error').textContent = 'Use #RRGGBB, a position from 0 to 1 and opacity from 0 to 100.';
        return;
      }
      const next = clone(gradient);
      const opacity = Math.round(Number(alpha.value) * 255 / 100).toString(16).padStart(2, '0');
      next.colors[i] = { stop: Number(pos.value), color: hex.value + (opacity === 'ff' ? '' : opacity) };
      if (apply({ background: next })) {
        picker.value = hex.value;
        gradient = next;
      }
    }
    picker.oninput = () => { hex.value = picker.value; commit(); };
    hex.onchange = pos.onchange = alpha.onchange = commit;
    remove.disabled = gradient.colors.length <= 2;
    remove.onclick = () => {
      const next = clone(gradient);
      next.colors.splice(i, 1);
      if (apply({ background: next })) { gradient = next; renderStops(); }
    };
    $('stops').append(row);
  });
}

$('add').onclick = () => {
  const next = clone(gradient);
  next.colors.push({ stop: 0.5, color: '#253256' });
  next.colors.sort((a, b) => a.stop - b.stop);
  if (apply({ background: next })) { gradient = next; renderStops(); }
};
$('gradient').onchange = e => {
  apply({ background: e.target.checked ? gradient : false });
  $('gradient-editor').hidden = !e.target.checked;
};
$('grid').onchange = e => document.body.classList.toggle('grid', e.target.checked);
$('overlay').onchange = e => { $('sample').hidden = !e.target.checked; };
$('auto').onchange = e => { apply({ starCount: e.target.checked ? 'auto' : requested }); syncSliders(); };
$('motion').onchange = e => apply({ reducedMotion: e.target.value });
for (const key of ['debug', 'autoStart']) $(key).onchange = e => apply({ [key]: e.target.checked });
$('restart').onclick = () => { if (recreate()) refresh(); };
$('pause').onclick = () => { if (field.isRunning) field.stop(); else field.start(); stats(); };
$('flyby').onclick = () => { apply({ speed: 4, trailEffect: 0.85 }); syncSliders(); };
$('disable').onclick = () => {
  apply({ glow: 0, cameraDrift: 0, speed: scenes[preset].speed, trailEffect: scenes[preset].trailEffect });
  syncSliders();
};

function showOverrides() {
  const box = $('overrides');
  box.replaceChildren();
  for (const key of ['speed', 'glow', 'cameraDrift', 'starSize', 'starColors', 'starCount',
    'background', 'nebula', 'trailEffect', 'focalLength']) {
    if (!(key in field._overrides)) continue;
    const button = document.createElement('button');
    button.textContent = key + ' ×';
    button.title = 'Restore ' + key + ' from the preset';
    button.onclick = () => {
      field.clearOverride(key);
      if (!field.isRunning) field._render();
      refresh();
    };
    box.append(button);
  }
  if (box.childElementCount) box.prepend('Retained edits ');
}

function clouds() {
  $('cloud').checked = !!options.nebula;
  $('cloud-settings').hidden = !options.nebula;
  if (!options.nebula) return;
  $('seed').value = options.nebula.seed;
  $('opacity').value = options.nebula.opacity;
  $('palette').value = options.nebula.colors.join(' ');
}
$('cloud').onchange = e => { apply({ nebula: e.target.checked }); clouds(); };
for (const key of ['seed', 'opacity', 'palette']) {
  $(key).onchange = () => {
    const colors = $('palette').value.trim().split(/\s+/);
    if (!colors.every(value => /^#[0-9a-f]{6}$/i.test(value))) {
      $('error').textContent = 'Use six-digit hex colors separated by spaces.';
    } else {
      apply({ nebula: { seed: $('seed').valueAsNumber, opacity: $('opacity').valueAsNumber, colors } });
    }
    clouds();
  };
}

function refresh() {
  options = clone(field._blend?.to ?? field.config);
  preset = options.preset;
  if (options.starCount !== 'auto') requested = options.starCount;
  gradient = options.background || scenes[preset].background;
  $('gradient-editor').hidden = !options.background;
  $('gradient').checked = !!options.background;
  $('auto').checked = options.starCount === 'auto';
  showOverrides();
  clouds();
  $('motion').value = options.reducedMotion;
  $('fit').value = options.resizeMode;
  $('deviceRatio').checked = $('ratio-settings').hidden = options.pixelRatio === 'device';
  for (const key of ['debug', 'autoStart']) $(key).checked = options[key];
  for (const button of $('presets').children) button.setAttribute('aria-pressed', button.dataset.preset === preset);
  $('error').textContent = '';
  syncSliders();
  renderStops();
  stats();
}

// Use a small, static preview for each recipe. No additional animation loops.
const preview = document.createElement('canvas');
preview.width = 168;
preview.height = 108;
const ctx = preview.getContext('2d');
for (const [name, scene] of Object.entries(scenes)) {
  const button = document.createElement('button');
  button.dataset.preset = name;
  button.textContent = name[0].toUpperCase() + name.slice(1).replace('-', ' ');
  button.onclick = () => {
    if (!$('transition').reportValidity()) return;
    try {
      field.transitionTo(name, field.isRunning ? $('transition').valueAsNumber : 0);
      if (!field.isRunning) field._render();
      refresh();
    } catch (error) {
      $('error').textContent = error.message;
    }
  };
  ctx.drawImage(backdrop(scene, 168, 108), 0, 0);
  ctx.strokeStyle = 'hsl(' + scene.starColors.hue[0] + ' ' + scene.starColors.saturation + '% 82%)';
  for (let i = 1; i < Math.min(140, (scene.starCount === 'auto' ? 500 : scene.starCount) / 6); i++) {
    const x = (i * 73.1) % 168 - 84;
    const y = (i * i * 19.17) % 108 - 54;
    ctx.globalAlpha = 0.22 + (i % 5) * 0.18;
    ctx.lineWidth = 0.8 + (i % 4) * 0.35;
    ctx.beginPath();
    ctx.moveTo(x + 84, y + 54);
    const k = 1.02 + scene.speed * scene.trailEffect * 0.046;
    ctx.lineTo(x * k + 84, y * k + 54);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  button.style.backgroundImage = 'linear-gradient(transparent, #030515b0), url(' + preview.toDataURL() + ')';
  $('presets').append(button);
}
$('reset').onclick = () => {
  $('transition').value = 1000;
  requested = 300;
  $('duration').value = 3000;
  $('intensity').value = 8;
  $('viewport').classList.remove('embedded');
  $('overlay').checked = $('grid').checked = false;
  document.body.classList.remove('grid');
  $('sample').hidden = true;
  recreate(true);
  refresh();
};

for (const tab of document.querySelectorAll('nav button')) {
  tab.onclick = () => {
    for (const other of document.querySelectorAll('nav button')) {
      other.setAttribute('aria-pressed', tab === other);
      $(other.dataset.section).hidden = other !== tab;
    }
  };
}
function togglePanel(visible) {
  $('panel').hidden = !visible;
  $('open').hidden = visible;
  $(visible ? 'hide' : 'open').focus();
}
$('hide').onclick = () => togglePanel(false);
$('open').onclick = () => togglePanel(true);
const dialog = document.querySelector('dialog');
const snippet = dialog.querySelector('textarea');
$('code').onclick = () => {
  const optional = renderer !== 'canvas2d';
  const settings = { preset, ...field._overrides, ...(optional ? { renderer } : {}) };
  snippet.value = [
    '<style>body { margin: 0; overflow: hidden; } canvas { display: block; }</style>',
    options.resizeMode === 'container'
      ? '<div style="width: 100%; height: 60vh"><canvas id="stars"></canvas></div>'
      : '<canvas id="stars"></canvas>',
    '<script type="module">',
    "  import Starfield from '@byteventures/starfield" + (optional ? '/webgl' : '') + "';",
    "  const field = new Starfield('#stars', " + JSON.stringify(settings, null, 2).replaceAll('\n', '\n  ') + ');',
    ...(options.autoStart ? [] : ['  // Call field.start() when ready.']),
    '</script>',
  ].join('\n');
  $('copied').textContent = '';
  dialog.showModal();
};
$('close').onclick = () => dialog.close();
$('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(snippet.value);
    $('copied').textContent = 'Copied';
  } catch {
    snippet.select();
    $('copied').textContent = 'Select Copy in your browser.';
  }
};
recreate();
refresh();
motion.addEventListener('change', stats);
window.addEventListener('resize', () => requestAnimationFrame(stats));
document.addEventListener('visibilitychange', stats);

// Compare an identical frame on separate canvases. No second simulation or cache writes.
async function measureFrame(backend) {
  const preview = document.createElement('canvas');
  canvas.after(preview);
  let sample;
  try {
    sample = new Starfield(preview, {
      ...options, renderer: backend, autoStart: false, starCount: 1, pointerParallax: 0,
    });
    sample.stars = field.stars;
    sample.exitingTrails = field.exitingTrails.slice();
    sample._offsetX = field._offsetX;
    sample._offsetY = field._offsetY;
    sample._multiplier = field._multiplier;
    const intervals = [];
    const submissions = [];
    let last;
    for (let frame = 0; frame < 75; frame++) {
      const now = await new Promise(requestAnimationFrame);
      if (interrupted || sample._backend.lost || preview.width !== canvas.width || preview.height !== canvas.height) {
        throw new Error('Comparison interrupted or resolution mismatch. Try again with a stable viewport.');
      }
      const start = performance.now();
      sample._render();
      if (frame >= 15) {
        submissions.push(performance.now() - start);
        intervals.push(now - last);
      }
      last = now;
    }
    const p95 = values => values.sort((a, b) => a - b)[56];
    return { interval: p95(intervals), draw: p95(submissions) };
  } finally {
    sample?.destroy();
    preview.remove();
  }
}

let interrupted;
$('compare').onclick = async () => {
  const result = $('comparison');
  if (field._blend) {
    result.textContent = 'Finish the transition before comparing renderers.';
    return;
  }
  const running = field.isRunning;
  const count = field.getStarCount();
  const interrupt = () => { interrupted = true; };
  interrupted = false;
  window.addEventListener('resize', interrupt);
  document.addEventListener('visibilitychange', interrupt);
  $('panel').inert = true;
  field.stop();
  canvas.style.display = 'none';
  try {
    result.textContent = 'Measuring Canvas 2D…';
    const cpu = await measureFrame('canvas2d');
    result.textContent = 'Measuring WebGL 2…';
    const gpu = await measureFrame('webgl2');
    const format = row => row.interval.toFixed(1) + ' / ' + row.draw.toFixed(1) + ' ms';
    const verdict = gpu.interval < cpu.interval * 0.9 ? 'WebGL 2 had smoother pacing.'
      : cpu.interval < gpu.interval * 0.9 ? 'Canvas 2D had smoother pacing.' : 'Similar frame pacing.';
    result.textContent = count + ' stars · ' + verdict + ' P95 frame interval / draw submission — Canvas 2D '
      + format(cpu) + ', WebGL 2 ' + format(gpu) + '.';
  } catch (error) {
    result.textContent = error.message;
  } finally {
    window.removeEventListener('resize', interrupt);
    document.removeEventListener('visibilitychange', interrupt);
    canvas.style.display = 'block';
    $('panel').inert = false;
    if (running) field.start();
    else field._render();
    $('compare').focus();
    stats();
  }
};
