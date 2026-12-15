# @byteventures/starfield

A customizable, performant 3D starfield scroller animation for web projects. Creates a beautiful space-like background effect with stars moving towards the viewer in 3D space.

## Features

- 🚀 **Lightweight** - Pure JavaScript, no dependencies
- 🎨 **Highly Customizable** - Colors, speed, density, and more
- 📱 **Responsive** - Automatic device detection and optimization
- 🎯 **Framework Agnostic** - Works with any framework or vanilla JS
- 💪 **TypeScript Support** - Full type definitions included
- ⚡ **Performant** - Uses requestAnimationFrame and canvas optimization

Version 2.6.0 adds seven presets, scene transitions, warp, pointer steering, adaptive density and an optional experimental WebGL 2 renderer. See the [release notes](https://github.com/TheodorStorm/starfield/releases/tag/v2.6.0).

[Try the latest stable demo](https://theodorstorm.github.io/starfield/). The local playground may include features awaiting release.

## Installation

```bash
npm install @byteventures/starfield
```

Or install locally (for development):

```bash
npm install /path/to/packages/@byteventures/starfield
```

## Quick Start

### ES Modules (Vite, webpack, etc.)

```javascript
import Starfield from '@byteventures/starfield';

// Simple usage with defaults
const starfield = new Starfield('#myCanvas');
```

### HTML + Module Script

```html
<!DOCTYPE html>
<html>
<head>
  <style>
    body { margin: 0; overflow: hidden; }
    #starfield {
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
    }
  </style>
</head>
<body>
  <canvas id="starfield"></canvas>

  <script type="module">
    import Starfield from './node_modules/@byteventures/starfield/dist/index.js';
    new Starfield('#starfield');
  </script>
</body>
</html>
```

## Migration Guide

### Upgrading from v1.x to v2.x

**Breaking Change: Background Gradient Configuration**

Version 2.0.0 changed the background gradient configuration from CSS-based to canvas-native API for proper interaction with the trail effect.

#### Migration Steps:

**If using default gradient:**
No changes needed! Just update the package and the new default gradient will be applied automatically.

**If using custom gradient:**

1. **Old (v1.x):**
```javascript
new Starfield('#canvas', {
  background: {
    gradient: 'radial-gradient(ellipse at center, #ff0000 0%, #0000ff 100%)'
  }
});
```

2. **New (v2.0.0+):**
```javascript
new Starfield('#canvas', {
  background: {
    type: 'radial',
    colors: [
      { stop: 0, color: '#ff0000' },  // center (was 0% in CSS)
      { stop: 1, color: '#0000ff' }   // outer gradient stop
    ]
  }
});
```

#### Key Changes:
- `gradient` property replaced with `type` and `colors` structure
- Color stops use decimal values (0-1) instead of percentages (0%-100%)
- Default gradient changed from blue-tinted (#001018 → #000) to purple-tinted (#000000 → #341b6f)

#### If disabling background:
```javascript
// Still works the same in v2.x
background: false
```

For more details, see [CHANGELOG.md](./CHANGELOG.md).

## Configuration Options

All options are optional. The defaults create a colorful starfield with blue-purple stars and a black-to-purple gradient background, optimized for most use cases.

```javascript
const starfield = new Starfield('#myCanvas', {
  // Initial count (1–50,000) or 'auto' for cached or device-based selection
  starCount: 'auto', // 'auto' | number (default: 'auto')
  targetFPS: 60, // 15–240

  // Animation speed (higher = faster)
  speed: 0.6, // number (default: 0.6)

  // 3D perspective depth
  focalLength: 300, // number (default: 300)

  // Star colors
  starColors: {
    hue: [180, 260],      // [min, max] or single number (default: [180, 260])
    saturation: 70,       // 0-100 (default: 70)
    lightness: 90,        // 0-100 (default: 90)
  },

  // Star size range
  starSize: {
    min: 0.5,            // minimum size (default: 0.5)
    max: 2.0,            // maximum size (default: 2.0)
  },

  // Background gradient (v2.0.0+ format)
  background: {
    type: 'radial',                    // gradient type (default: 'radial')
    colors: [
      { stop: 0, color: '#000000' },   // center color (default: black)
      { stop: 1, color: '#341b6f' },   // outer gradient stop (deep purple)
    ],
  },
  // Or disable background:
  // background: false,

  // Motion blur effect (0-1, higher = more trail)
  trailEffect: 0.3, // number (default: 0.3)

  glow: 0,
  cameraDrift: 0,

  // Auto-start animation
  autoStart: true, // boolean (default: true)

  // Follow the system preference, always reduce motion, or never reduce it
  reducedMotion: 'system', // 'system' | 'always' | 'never'

  // Device-specific star counts when using 'auto'
  deviceDetection: {
    mobile: 200,         // star count for mobile (default: 200)
    desktop: 500,        // star count for desktop (default: 500)
  },

  // Enable debug logging for performance optimization
  debug: false, // boolean (default: false)

  // Maximum active stars at startup and during playback (100–50,000)
  maxStarCount: 10000, // 100–50,000 (default 10,000)
});
```

The radial gradient starts at the canvas center. Stop 1 is a full canvas width or height away, whichever is larger, so it falls beyond the visible corners. On a landscape canvas, stop 0.5 reaches the left and right edges at mid-height. Stop positions must be finite numbers from 0 to 1.

## Light and motion

Try the [playground](./demo.html) with the development server. Choose a preset, tune Motion, Stars, Backdrop, Warp and Setup, then select **Get code**. The snippet includes the preset and your explicit overrides. The live population can differ from the requested count as calibration runs.

```js
starfield.updateConfig({ glow: 0.65, cameraDrift: 0.25 });
starfield.updateConfig({ speed: 4, trailEffect: 0.85 }); // Close flybys
```

`glow` and `cameraDrift` take numbers from 0 to 1. Glow adds a soft halo beneath each star. Nearby stars shift more than distant stars as the camera moves. At full strength the displacement is at most 5% of the shorter viewport dimension. Reduced motion keeps glow and removes drift. The [night sky example](./examples/night-sky.html) shows atmospheric twinkle and meteors separately.

## Playback and reduced motion

By default, Starfield follows the system's reduced-motion preference and responds when it changes. Use `reducedMotion: 'always'` for a static field or `'never'` for animation regardless of that preference. If the browser cannot detect motion preferences, `'system'` allows animation.

With playback enabled, a static field draws once and repaints on resize or configuration changes. It consumes no continuous animation frames and skips FPS optimization. Hidden tabs suspend drawing in all modes. Returning to the tab resumes requested playback without advancing stars or trails by the time spent away.

`isRunning` tells you whether playback was requested. It stays true while the tab is hidden or the field is static. Calling `stop()` prevents automatic resume. With `autoStart: false`, call `start()` to draw the first frame.

## API Methods

### `start()`
Start the animation. Safe to call multiple times.

```javascript
starfield.start();
```

### `stop()`
Stop the animation. Safe to call multiple times.

```javascript
starfield.stop();
```

### Steering, warp and embedded canvases

Try the [two-canvas example](./examples/warp.html). Each button controls one field. Use Tab and Enter to trigger a jump.

```js
const stars = new Starfield('#stars', {
  resizeMode: 'container',
  pixelRatio: 'device',
  pointerParallax: 0.5,
});

document.querySelector('#jump').onclick = () => stars.warp({ duration: 3000, intensity: 8 });
```

- Give the parent an independent width and height in container mode. The canvas follows its content box using ResizeObserver. Call `resize()` after moving it to a new parent. The default mode is `'window'`.
- `pixelRatio` defaults to 1. Choose 0.5–3 or `'device'` (capped at 2). A ratio of 2 draws four times as many pixels.
- `pointerParallax` ranges from 0 (off) to 1. A passive window listener tracks the pointer inside the canvas even with `pointer-events: none`. Leaving recenters the camera.
- `warp()` defaults to 3,000 ms and 8× speed. Choose 100–15,000 ms and 1–12×. Retriggering starts from the current multiplier. Read `effectiveSpeed` during the jump or call `cancelWarp()` to restore the latest base speed. Pause and hidden tabs freeze progress. Stopped fields ignore new jumps. Reduced motion cancels jumps and suppresses steering.

### Experimental WebGL 2 support

The default import uses Canvas 2D and leaves the WebGL shaders out of the import graph. The optional entry supports the same presets, playback, sizing and controls.

```js
import Starfield from '@byteventures/starfield/webgl';

const field = new Starfield('#stars', {
  renderer: 'auto',
  preset: 'hyperspace',
  starCount: 5000,
});
console.log(field.renderer);
```

Choose the renderer when creating the field. The default is `'canvas2d'` on both entries. The optional entry also supports the following choices.

- `'auto'` probes WebGL 2 and its shaders before requesting the destination context. It falls back to Canvas 2D if the probe fails or the browser declines the WebGL context. This tests support. Performance still depends on scene complexity, density, resolution and hardware.
- `'webgl2'` requires WebGL 2 and throws if unavailable. The read-only `field.renderer` reports the active backend.

In the demo, **Setup → Compare renderers** draws a frozen frame sequentially at the same density. It reports p95 frame interval and time spent submitting draws after warmup. Smaller intervals mean smoother pacing. Submission time excludes GPU completion. Try several counts and repeat close results. The comparison does not change your selection or run on visitors' devices automatically.

Context loss suspends playback. Recovery rebuilds resources and respects a manual stop. Listen for `starfielderror` on the canvas if recovery fails or takes over ten seconds. If initialization fails after acquiring WebGL, or the context cannot recover, destroy any existing field and create a Canvas 2D instance on a fresh canvas element. The library leaves your DOM intact.

### Presets and transitions

```js
const stars = new Starfield('#stars', {
  preset: 'deep-space',
  maxStarCount: 2000,
  glow: 0.5,
});

stars.transitionTo('aurora', 2000);
stars.clearOverride('glow');
```

Choose `classic` (default), `deep-space`, `hyperspace`, `aurora`, `retro`, `minimal` or `cinematic`. The library applies defaults, the preset, then your explicit settings. Nested settings merge and arrays replace the previous array. Remove an override by its top-level visual key, such as `starSize`. In the playground, click a retained edit to remove it. Reset clears them all.

Use `updateConfig({ preset: 'retro' })` for an immediate switch. `transitionTo(name, duration)` accepts 0–30,000 milliseconds and defaults to 1,000. A new transition starts from the visible blend. Pausing or hiding the tab freezes progress. Reduced motion applies the destination immediately. Warp multiplies the current travel speed throughout the blend.

Set `nebula: false` to remove clouds or `true` for the default texture. For a repeatable pattern, try `nebula: { seed: 8, opacity: 0.35, colors: ['#18549e', '#6261d9'] }`. Use a safe integer seed, opacity from 0 to 1, and one to eight canvas colors. The seed affects the clouds alone. Set `background: false` for transparency around them.

### `resize()`
Manually resize the canvas. Called automatically on window resize.

```javascript
starfield.resize();
```

### `updateConfig(newConfig)`
Apply a partial configuration without restarting the animation. The merged settings, including new gradient colors, are validated before the change takes effect. An invalid patch throws and preserves the previous settings and playback state.

After `background: false`, use `updateConfig({ background: {} })` to restore the default gradient. A partial gradient update in this state fills omitted settings from the defaults.

```javascript
starfield.updateConfig({
  speed: 1.2,
  starColors: { hue: [0, 60] }, // Red/orange stars
});
```

### `getStarCount()`
Get the current number of stars after device selection, capping and FPS adjustments. The count excludes fading trails and returns zero after `destroy()`.

### `getCurrentFPS()`
Get the rounded rolling frame rate. It starts at zero until ten frames have been sampled. After suspension or a stop, the last reading remains available until ten new samples arrive.

```javascript
const fps = starfield.getCurrentFPS();
console.log(`Current FPS: ${fps}`);
```

### `destroy()`
Clean up and remove all event listeners.

```javascript
starfield.destroy();
```

## Usage Examples

### Custom Colors

```javascript
// Purple/pink starfield
new Starfield('#canvas', {
  starColors: {
    hue: [280, 340],
    saturation: 80,
    lightness: 85,
  },
});

// Monochrome white stars
new Starfield('#canvas', {
  starColors: {
    hue: 0,
    saturation: 0,
    lightness: 100,
  },
});
```

### Performance Optimization

```javascript
// Lighter version for mobile
new Starfield('#canvas', {
  starCount: 150,
  trailEffect: 0.2, // Shorter trails
});

// High-quality for desktop
new Starfield('#canvas', {
  starCount: 1000,
  speed: 0.4,
  trailEffect: 0.8, // Longer trails = smoother look
});
```

### No Background Gradient

```javascript
// Transparent starfield over existing background
new Starfield('#canvas', {
  background: false,
  trailEffect: 0.1, // Short trails for crisp look
});
```

### Astro Framework

```astro
---
// Starfield.astro
---

<canvas id="starfield"></canvas>

<style>
  #starfield {
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    z-index: 0;
  }
</style>

<script>
  import Starfield from '@byteventures/starfield';

  const canvas = document.getElementById('starfield');
  if (canvas) {
    new Starfield(canvas, {
      starColors: { hue: [180, 260] },
      speed: 0.6,
    });
  }
</script>
```

### React

```jsx
import { useEffect, useRef } from 'react';
import Starfield from '@byteventures/starfield';

function StarfieldBackground() {
  const canvasRef = useRef(null);
  const starfieldRef = useRef(null);

  useEffect(() => {
    if (canvasRef.current) {
      starfieldRef.current = new Starfield(canvasRef.current);
    }

    return () => {
      starfieldRef.current?.destroy();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        zIndex: 0,
      }}
    />
  );
}
```

### Vue

```vue
<template>
  <canvas ref="canvas" class="starfield"></canvas>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue';
import Starfield from '@byteventures/starfield';

const canvas = ref(null);
let starfield = null;

onMounted(() => {
  if (canvas.value) {
    starfield = new Starfield(canvas.value);
  }
});

onUnmounted(() => {
  starfield?.destroy();
});
</script>

<style scoped>
.starfield {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  z-index: 0;
}
</style>
```

## Browser Support

Works in all modern browsers that support:
- HTML5 Canvas
- ES6 modules
- `requestAnimationFrame`

Tested on:
- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+

## Performance & Optimization

### Automatic FPS Optimization (v2.0.0+)

Set `targetFPS` from 15 to 240. The default is 60. This is a density target, not a frame limiter. The browser and display determine the attainable frame rate.

The default cap of 10,000 keeps the rendering workload bounded even on fast devices. If Auto reaches that count and still meets your FPS target, raise **Stars → Population cap** in the demo or call `starfield.updateConfig({ maxStarCount: 50000 })`. Auto can then test higher counts up to the package limit of 50,000. Higher counts can leave less time for other work on the page.

**Automatic density** (`starCount: 'auto'`, the default) starts at a cached or device count. At 97% of target or better it tries doubling the count in steps of at most 4,000 new stars, up to `maxStarCount`. A trial below 95% rolls back. The next attempts split the gap between the last good and failed counts. Once within 5%, growth pauses for 30 active seconds. A typical measurement takes 750 ms and at least ten frames. A severe slowdown can stop a growth trial after 250 ms and ten frames.

If FPS falls below 95% of target, auto mode can try fewer stars. If that fails to improve FPS, it restores the prior count and waits. This protects density when a display cannot reach the requested rate. A stable 60 Hz display can still gain stars at the default target.

**Numeric starting counts** skip device selection and automatic doubling. During initial one-second measurements the optimizer accepts 90–150% of target. After calibration it accepts 85–130%, checks three-second windows, and spaces changes at least ten seconds apart. A numeric count requests a starting density, not a permanent lock.

At 60 FPS, the cache uses `@byteventures/starfield:optimized-count`. Other targets append the target value, such as `:120`. Automatic trials do not save tentative counts. Pages on the same origin share these settings. Raising the cap gives automatic mode room to grow. Set a numeric count to request a specific population immediately.

**Debug Mode:**
Enable debug logging to monitor optimization in action:

```javascript
new Starfield('#canvas', {
  debug: true,  // Logs FPS measurements and star count adjustments
});
```

**Frame-Rate Independence (v2.0.1+):**
Animation speed is normalized using delta time compensation, ensuring consistent motion across different refresh rates (60Hz, 120Hz, 144Hz, etc.).

### Performance Tips

1. **Use Auto Star Count**: Set `starCount: 'auto'` (default) to let the library optimize automatically
2. **Monitor Performance**: Use `getCurrentFPS()` for live readings. Debug mode logs calibration and adjustments and can stay quiet while the count is stable.
3. **Trail Effect**: Set `trailEffect` to 0 for crisp points or increase it toward 1 for longer streaks. Stars travel beyond the canvas edge before recycling. The remaining streak shortens and fades independently for up to half a second of animation time.
4. **Starting Count**: A numeric `starCount` skips initial device detection. FPS optimization can still change the count.
5. **Background Gradient**: Set `background: false` if you have your own background to reduce rendering overhead
6. **Max Star Cap**: `maxStarCount` defaults to 10,000 and limits explicit, automatic and optimized counts. Lowering it trims excess stars immediately. Raising it allows future increases. To increase the count immediately, pass a numeric `starCount` in the same update.

## Repository Blueprint

### System Overview

The browser demo loads the renderer directly from source. Package consumers load the built ES module and its matching TypeScript declarations. [demo.html:Starfield] [package.json:exports]

### Subdirectories & System Boundaries

- [Runtime and public interface](./src/README.md) covers the canvas renderer, configuration, playback and FPS optimization. [src/index.js:Starfield]
- [Package build](./scripts/README.md) generates version metadata and copies JavaScript and declarations into `dist/`. [scripts/build.cjs:versionContent] [scripts/build.cjs:execSync]

### Global Invariants

- Keep the default and named `Starfield` exports aligned with the class declaration. The package root resolves to `dist/index.js` and `dist/index.d.ts`. [src/index.js:Starfield] [src/index.d.ts:Starfield] [package.json:exports]
- Keep version and repository metadata in `package.json`. The build regenerates the constants used by the browser startup log. [scripts/build.cjs:versionContent] [src/Starfield.js:constructor]

### Global Side Effects

- Each instance follows the window by default or its parent in container mode. Call `destroy()` when removing the canvas. Optimization can store a count shared across instances on the same origin. [src/Starfield.js:constructor] [src/Starfield.js:destroy] [src/Starfield.js:_runOptimization]
- Building overwrites `src/version.js` and copies files into `dist/`. npm also runs this build before publishing. [scripts/build.cjs:fs.writeFileSync] [scripts/build.cjs:execSync] [package.json:scripts.prepublishOnly]

### System Verification

Use Node.js 14 or newer. The package has no automated test script. [package.json:engines.node] [package.json:scripts]

1. Run `npm ci` and `npm run build` from the repository root. Review the generated files.
2. Run `npm run dev`. In [the source demo](http://localhost:3000/demo.html), change speed, trails and gradient colors. Resize the window and watch for lingering pixels as stars reset.
3. Open [the packaged example](http://localhost:3000/examples/basic.html) to check the built entry point. Check both pages for console errors.
4. Open [the trail regression test](http://localhost:3000/tests/trails.html) to compare reset frames against clean backgrounds in both builds.
5. Open [the playback tests](http://localhost:3000/tests/lifecycle.html) to check scheduling, reduced motion, validation and counts in both builds.
6. Run [the benchmark](http://localhost:3000/tests/benchmark.html?count=300&mode=fixed) in a visible tab. Use `mode=fixed` to hold population constant, `mode=adaptive` for numeric calibration or `mode=auto` for automatic density search. Set `count=1500` for a denser field and `build=dist` for the packaged build. Each timing run takes 35 seconds.

## License

MIT License - Copyright (c) 2025 Theodor Storm / Byte Ventures IO AB

## Author

**Theodor Storm**
Email: theodor@byteventures.se
Website: [byteventures.se](https://byteventures.se)
