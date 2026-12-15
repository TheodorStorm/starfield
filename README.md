# @byteventures/starfield

A customizable, performant 3D starfield scroller animation for web projects. Creates a beautiful space-like background effect with stars moving towards the viewer in 3D space.

## Features

- 🚀 **Lightweight** - Pure JavaScript, no dependencies
- 🎨 **Highly Customizable** - Colors, speed, density, and more
- 📱 **Responsive** - Automatic device detection and optimization
- 🎯 **Framework Agnostic** - Works with any framework or vanilla JS
- 💪 **TypeScript Support** - Full type definitions included
- ⚡ **Performant** - Uses requestAnimationFrame and canvas optimization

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

  // Auto-start animation
  autoStart: true, // boolean (default: true)

  // Device-specific star counts when using 'auto'
  deviceDetection: {
    mobile: 200,         // star count for mobile (default: 200)
    desktop: 500,        // star count for desktop (default: 500)
  },

  // Enable debug logging for performance optimization
  debug: false, // boolean (default: false)

  // Maximum active stars at startup and during playback (100–50,000)
  maxStarCount: 10000, // number (default: 10000)
});
```

The radial gradient starts at the canvas center. Stop 1 is a full canvas width or height away, whichever is larger, so it falls beyond the visible corners. On a landscape canvas, stop 0.5 reaches the left and right edges at mid-height. Stop positions must be finite numbers from 0 to 1.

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

### `resize()`
Manually resize the canvas. Called automatically on window resize.

```javascript
starfield.resize();
```

### `updateConfig(newConfig)`
Apply a partial configuration without restarting the animation. A running instance uses the changes on its next frame.

After `background: false`, use `updateConfig({ background: {} })` to restore the default gradient. A partial gradient update in this state fills omitted settings from the defaults.

```javascript
starfield.updateConfig({
  speed: 1.2,
  starColors: { hue: [0, 60] }, // Red/orange stars
});
```

### `getCurrentFPS()`
Get the rounded rolling frame rate. It starts at zero until ten frames have been sampled. Stopping retains the last reading.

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

Starfield targets 60 FPS by adjusting the star count in two phases.

**Two-Phase Optimization:**
1. **Initial Calibration** (1-second measurements, up to 8 attempts)
   - Accepts 54–90 FPS without further calibration.

2. **Continuous Optimization** (3-second measurement intervals, at least 10 seconds between adjustments)
   - Leaves the count unchanged at 51–78 FPS.
   - Outside that range, limits each step to about 20% before applying count bounds and skips changes below 5%.

**localStorage Caching:**
With `starCount: 'auto'`, Starfield checks localStorage for a cached count before using device detection. Pages on the same origin share the key `@byteventures/starfield:optimized-count`.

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
6. **Max Star Cap**: `maxStarCount` defaults to 10,000 and limits explicit, automatic and optimized counts. Lowering it trims excess stars immediately. Raising it allows future increases. To increase the count immediately, pass `starCount` in the same update.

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

- Each instance resizes its canvas to the window and listens for resize events. Call `destroy()` when removing the canvas. Optimization can store a count shared across instances on the same origin. [src/Starfield.js:constructor] [src/Starfield.js:destroy] [src/Starfield.js:_runOptimization]
- Building overwrites `src/version.js` and copies files into `dist/`. npm also runs this build before publishing. [scripts/build.cjs:fs.writeFileSync] [scripts/build.cjs:execSync] [package.json:scripts.prepublishOnly]

### System Verification

Use Node.js 14 or newer. The package has no automated test script. [package.json:engines.node] [package.json:scripts]

1. Run `npm ci` and `npm run build` from the repository root. Review the generated files.
2. Run `npm run dev`. In [the source demo](http://localhost:3000/demo.html), change speed, trails and gradient colors. Resize the window and watch for lingering pixels as stars reset.
3. Open [the packaged example](http://localhost:3000/examples/basic.html) to check the built entry point. Check both pages for console errors.
4. Open [the trail regression test](http://localhost:3000/tests/trails.html) to compare reset frames against clean backgrounds in both builds.

## License

MIT License - Copyright (c) 2025 Theodor Storm / Byte Ventures IO AB

## Author

**Theodor Storm**
Email: theodor@byteventures.se
Website: [byteventures.se](https://byteventures.se)
