# Starfield runtime

## Overview

Each instance draws a field of stars on a browser canvas. The animation advances stars by elapsed time, projects them onto the canvas and adjusts their count toward 60 FPS.

## Interface

- Both the default export and the named `Starfield` export expose the same class. Pass a canvas or a CSS selector and optional `StarfieldOptions`. TypeScript exposes `canvas`, `config` and `isRunning` as read-only properties. [index.js:Starfield] [index.d.ts:Starfield]
- `StarfieldOptions` covers motion, trails, star counts, startup and debugging. Nested settings use `StarColors`, `StarSize`, `DeviceDetection` and `Background` with `BackgroundColorStop` entries. Set `background: false` to skip the gradient. [index.d.ts:StarfieldOptions] [index.d.ts:Background]
- Use `start()` and `stop()` to control playback, `resize()` to match the window, `updateConfig(patch)` for live changes, `getCurrentFPS()` for the rounded frame rate and `destroy()` for cleanup. [index.d.ts:Starfield]

## Invariants

- Construction requires an HTML canvas and validates options after merging defaults. Updates validate the patch before merging. Nested objects merge recursively and arrays replace previous values. [Starfield.js:constructor] [Starfield.js:_mergeDeep] [Starfield.js:updateConfig]
- Speed ranges from 0.01 to 10, focal length from 50 to 1,000 and trail strength from 0 to 1. Size bounds range from 0.1 to 10 with minimum ≤ maximum when supplied together. Hue accepts one value or a pair in 0–360. Saturation and lightness range from 0 to 100. [Starfield.js:_validateConfig]
- The only supported gradient type is `radial`. A supplied color array needs at least two stops with finite positions in 0–1 and string colors. Re-enabling a disabled gradient merges the patch with defaults. [Starfield.js:_validateConfig] [Starfield.js:updateConfig]
- Numeric counts range from 1 to 50,000 and device presets from 1 to 10,000. Active counts round down and respect `maxStarCount` (100–50,000) at startup and during updates. Both explicit and automatic counts allow FPS adjustments. [Starfield.js:_resolveStarCount] [Starfield.js:_runOptimization] [Starfield.js:_validateConfig]
- With `'auto'`, a cached count parsed in base 10 takes priority if it falls between 100 and the cap. Otherwise Android and iOS user agents or devices reporting one to four logical processors use the mobile preset. Other devices use the desktop preset. [Starfield.js:_detectDeviceCapability]
- Projection uses `focalLength / (focalLength + z)`. Stars can pass zero depth while visible. Their radius grows to at most twice the base size. Recycling occurs outside the viewport with room for that radius. [Starfield.js:_project] [Starfield.js:_update] [Starfield.js:_drawStar]
- Repeated starts share one loop. Stopping resets frame timing but retains the last FPS reading. FPS starts at zero and uses 10–240 timestamps. [Starfield.js:start] [Starfield.js:stop] [Starfield.js:_animate] [Starfield.js:getCurrentFPS]
- Each frame starts with a clear canvas. On exit, the old trail keeps its own path, speed and lifetime. It shortens and fades for at most 500 ms of animation time. Disabling trails, resizing, changing focal length or destroying the instance clears detached trails. [Starfield.js:_update] [Starfield.js:_render] [Starfield.js:resize] [Starfield.js:updateConfig] [Starfield.js:destroy]

## Side Effects

- Construction sizes the canvas to the window, installs a resize listener, logs the version and repository once per class and starts by default. Resizing invalidates the gradient. [Starfield.js:constructor] [Starfield.js:resize]
- The loop schedules animation frames and draws into the 2D context. Live updates can resize the star array, resample sizes and hues or invalidate the gradient without restarting playback. [Starfield.js:_animate] [Starfield.js:updateConfig]
- Automatic selection migrates the legacy `starfield-optimized-count` key to `@byteventures/starfield:optimized-count` when needed. Optimization can save counts and log adjustments in debug mode. Storage failures are ignored. [Starfield.js:_detectDeviceCapability] [Starfield.js:_runOptimization]
- `destroy()` stops playback, removes the resize listener, clears the canvas and empties the star array. [Starfield.js:destroy]

## Verification

Run `npm run dev` from the repository root. In `demo.html`, vary speed and trails, apply new gradient colors and resize the window. Check for residue at all settings including 1 and inspect the console for errors. After building, open `tests/trails.html` for the pixel comparison.
