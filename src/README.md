# Starfield runtime

## Overview

Each instance shares one simulation across the default Canvas 2D renderer and the optional WebGL 2 entry. The animation advances stars by elapsed time, projects them onto the canvas and adjusts their count toward `targetFPS` (default 60, range 15–240).

## Interface

- Both the default export and the named `Starfield` export expose the same class. Pass a canvas or a CSS selector and optional `StarfieldOptions`. TypeScript exposes `canvas`, `config` and `isRunning` as read-only properties. [index.js:Starfield] [index.d.ts:Starfield]
- `StarfieldOptions` covers motion, trails, star counts, startup and debugging. Nested settings use `StarColors`, `StarSize`, `DeviceDetection` and `Background` with `BackgroundColorStop` entries. Set `background: false` to skip the gradient. [index.d.ts:StarfieldOptions] [index.d.ts:Background]
- Use `start()` and `stop()` to control playback, `resize()` to match the window, `updateConfig(patch)` for live changes, `getCurrentFPS()` for the rounded frame rate and `destroy()` for cleanup. [index.d.ts:Starfield]

## Invariants

- Defaults, the named preset and explicit overrides resolve in that order. Animated changes use the playback clock. A transition holds two small background textures and flattens an interrupted blend into its source. [Starfield.js:_resolveScene] [Starfield.js:_beginScene] [scenes.js:backdrop]
- Container mode follows the parent content box. Device scaling caps at 2× and uses CSS coordinates for projection. Pointer movement is passive and optional. Timed warp integrates acceleration without changing the configured speed. [Starfield.js:resize] [Starfield.js:_watchPointer] [Starfield.js:_advanceWarp]

- Glow uses at most 36 tinted sprites and releases them when disabled. Camera drift scales with depth up to a fixed bound. Recycling inverts the same projection at the padded edges. Detached trails retain their exit offsets. [CanvasRenderer.js:_drawHalo] [Starfield.js:_project] [Starfield.js:_edgeRatio] [Starfield.js:_updateCamera] [Starfield.js:_update]
- Construction requires an HTML canvas. Construction and updates validate merged options before committing them. Nested objects merge recursively, arrays replace previous values and undefined fields are skipped. Canvas color parsing checks new gradient stops before playback changes. [Starfield.js:constructor] [Starfield.js:_patch] [Starfield.js:_validateConfig] [Starfield.js:updateConfig]
- Speed ranges from 0.01 to 10, focal length from 50 to 1,000 and trail strength from 0 to 1. Size bounds range from 0.1 to 10 with minimum ≤ maximum when supplied together. Hue accepts one value or a pair in 0–360. Saturation and lightness range from 0 to 100. [Starfield.js:_validateConfig]
- The only supported gradient type is `radial`. A supplied color array needs at least two stops with finite positions in 0–1 and string colors. Re-enabling a disabled gradient merges the patch with defaults. [Starfield.js:_validateConfig] [Starfield.js:updateConfig]
- Numeric counts range from 1 to 50,000 and device presets from 1 to 10,000. Active counts round down and respect `maxStarCount` (100–50,000) at startup and during updates. Both explicit and automatic counts allow FPS adjustments. [Starfield.js:_resolveStarCount] [Starfield.js:_runOptimization] [Starfield.js:_validateConfig]
- With `'auto'`, a cached count parsed in base 10 takes priority if it falls between 100 and the cap. Otherwise Android and iOS user agents or devices reporting one to four logical processors use the mobile preset. Other devices use the desktop preset. [Starfield.js:_detectDeviceCapability]
- Projection uses `focalLength / (focalLength + z)`. Stars can pass zero depth while visible. Their radius grows to at most twice the base size. Recycling occurs outside the viewport with room for that radius. [Starfield.js:_project] [Starfield.js:_update] [CanvasRenderer.js:_drawStar]
- `getStarCount()` returns the star array length, excluding detached trails. Destruction empties the array. [Starfield.js:getStarCount] [Starfield.js:destroy]
- `isRunning` records playback intent. A manual stop takes priority over automatic resume. A hidden document suspends drawing. Visible playback schedules at most one frame, or renders once on entry, resize and configuration changes when reduced motion applies. [Starfield.js:_syncPlayback] [Starfield.js:resize] [Starfield.js:updateConfig]
- `reducedMotion` defaults to `'system'` and follows live preference changes. Without detection it allows animation. `'always'` forces static playback and `'never'` ignores the system preference. [Starfield.js:_watchMotion] [Starfield.js:_isStatic]
- FPS starts at zero and uses at least ten timestamps, with a window capped at three times the target rounded up plus 60. Suspension resets sampling and calibration windows, retaining the last FPS until ten fresh samples. Motion, trail aging and the optimizer cooldown advance only during active playback. [Starfield.js:_syncPlayback] [Starfield.js:_animate] [Starfield.js:_runOptimization]
- Automatic density grows toward the cap when FPS holds, then bisects a failed interval. A failed trial restores the previous count. Numeric starts use separate initial and continuous thresholds. Cache keys isolate non-default targets. [Starfield.js:_optimizeAuto] [Starfield.js:_runOptimization] [Starfield.js:_storageKey]
- Each frame starts with a clear canvas. On exit, the old trail keeps its own path, speed and lifetime. It shortens and fades for at most 500 ms of animation time. Disabling trails, resizing, changing focal length or destroying the instance clears detached trails. [Starfield.js:_update] [Starfield.js:_render] [Starfield.js:resize] [Starfield.js:updateConfig] [Starfield.js:destroy]

## Side Effects

- Construction sizes the canvas to the window, installs a resize listener, logs the version and repository once per class and starts by default. Resizing invalidates the gradient. [Starfield.js:constructor] [Starfield.js:resize]
- The loop schedules animation frames and submits frames to the chosen renderer. Live updates can resize the star array, resample sizes and hues or invalidate the gradient without restarting playback. [Starfield.js:_animate] [Starfield.js:updateConfig]
- Automatic selection migrates the legacy `starfield-optimized-count` key to `@byteventures/starfield:optimized-count` when needed. Optimization can save counts and log adjustments in debug mode. Storage failures are ignored. [Starfield.js:_detectDeviceCapability] [Starfield.js:_runOptimization]
- `destroy()` stops playback, removes resize, document visibility and motion preference listeners, clears the canvas and empties the star and trail arrays. [Starfield.js:destroy] [Starfield.js:_watchMotion]

## Renderer contract

- The default entry imports only the Canvas path. The optional WebGL entry offers an automatic capability probe and strict selection. Selection is construction-only and the actual backend is read-only. [Starfield.js:_createRenderer] [webgl.js:_createRenderer]
- One shared clock drives both renderers. Context loss suspends the loop. Restoration recreates buffers, textures and shaders. Destruction cancels the recovery timer and removes context listeners. [webgl.js:WebGLRenderer] [Starfield.js:_syncPlayback]
- Benchmark fixed populations with [the renderer fixture](../tests/renderer.html) and run [recovery checks](../tests/webgl.html) against both builds.

## Verification

Run [effect checks](../tests/effects.html) on source and distribution for halo bounds, depth-dependent drift, detached tails and pixel cleanup.

Run `npm run dev` from the repository root. In `demo.html`, vary speed and trails, apply new gradient colors and resize the window. Check for residue at all settings including 1 and inspect the console for errors. After building, open `tests/trails.html` for the pixel comparison.

Run [lifecycle checks](../tests/lifecycle.html) for both builds and [frame timing comparisons](../tests/benchmark.html) with fixed and adaptive counts. Also switch tabs during calibration and change the system motion preference during playback.
