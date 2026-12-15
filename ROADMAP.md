# Starfield roadmap

**Starting point** — [v2.2.0](https://github.com/TheodorStorm/starfield/releases/tag/v2.2.0) ships a dependency-free Canvas 2D starfield with adaptive counts, edge-aware recycling and finite trails. The versions below are planning targets. Their APIs are proposals and have no scheduled release dates.

| Target and detailed plan | What users can do | What the next release needs |
| --- | --- | --- |
| [v2.3.0 · Light and motion](./docs/releases/v2.3.0.md) | Fly through steady stars with optional halos and depth-aware drift. Test seven recipes in the playground. | Measured active time, camera geometry and reduced motion |
| [v2.4.0 · Embedding and interaction](./docs/releases/v2.4.0.md) | Fit a container, choose pixel density, steer and trigger a warp jump | Stable layout, interruptible motion and isolated calibration |
| [v2.5.0 · Scenes and transitions](./docs/releases/v2.5.0.md) | Select and blend scenes with optional seeded clouds | Reusable scene definitions and reference images |
| [Renderer milestone · version conditional](./docs/releases/v3.0.0.md) | Compare Canvas 2D and experimental WebGL 2 | Measured hardware benefit and compatibility review |

**Visual direction** — Forward travel through space. Near particles grow and cross the edges while distant points provide orientation. Atmospheric twinkle and meteors belong in the [night sky example](./examples/night-sky.html). The [design review](./docs/feature-review.md) records the rationale.

Follow the [sprint tracker](./docs/sprints.md) for implementation progress and remaining release checks.

## Local status

The v2.3, v2.4 and v2.5 candidates are local. The [renderer trial](./docs/releases/v3.0.0.md) supports a compatible minor release with WebGL 2 behind an optional import. The local v2.6.0-rc.0 keeps Canvas 2D as the default. Stable promotion remains open pending physical device testing and feedback. The public demo follows the latest stable GitHub release.

## What stays stable

- Keep the default and named `Starfield` exports, the current constructor and the 2.2 visual defaults. New effects and input listeners are opt-in. The playground can showcase combinations without changing the library defaults.
- Keep runtime dependencies and external asset requests at zero. Generate textures locally. Ship demo controls and development tools separately from the npm runtime.
- Clear the frame and redraw from geometry. A star stays visible through the edge, including its visible halo. Detached trails expire within 500 ms of animation time. Treat glow and nebulae as separate effects with explicit lifetimes or invalidation rules.
- Keep one frame loop per instance. Use elapsed animation time for movement and effects. A paused or hidden interval must never advance a jump, leave stale pixels or lower the cached star count.
- Keep a working Canvas 2D path throughout. Only use a major release for a deliberate compatibility change. Revisit the v3.0.0 label if the renderer work proves fully additive.

## Final optimization sprint

End **every** planned version with a dedicated optimization sprint after feature work and before the release decision. Repeat the checks if further shipping code changes.

The [first optimization sprint](./docs/sprints.md#sprint-5--first-full-codebase-optimization-review) must inventory and review the entire codebase, including unchanged implementation, tests, tooling and deployment. Version comparisons alone cannot close it.

1. **Simplify.** Remove dead paths and duplicated work. Keep examples, experimental effects and demo dependencies out of the npm package. Review changes in source lines, packed bytes, unpacked bytes and default import cost against the prior candidate. Explain retained increases. Favor readable code over hand minification.
2. **Profile.** Run the comparisons below, including each new feature in isolation and the costliest combination. Track p95 frame interval, actual count, scripting time and memory after repeated start, resize, update and teardown. Check for retained listeners, textures, timers and duplicate loops. Distinguish frame pacing from CPU and GPU cost.
3. **Prove the result.** Record before and after results, device and browser details, and any unmeasured costs in the release plan. Investigate threshold breaches at equal density, recheck default images and motion, then build and test the actual tarball. Keep an unresolved regression visible and block promotion until resolved or explicitly accepted.

## How to evaluate every release

1. **Check the API.** Update [runtime](./src/Starfield.js), [declarations](./src/index.d.ts) and [usage guide](./README.md) together. Exercise construction, partial updates, invalid values, repeated start/stop and destruction. Keep proposed options out of the shipped API until implemented.
2. **Check the image.** Use the [source demo](./demo.html) and extend the [pixel regression page](./tests/trails.html). Compare the same star positions, viewport and simulated elapsed time. Include transparent, translucent and opaque backgrounds, portrait and landscape layouts, resize during motion and trail strengths 0, 0.3, 0.8, 0.95 and 1. Save a screenshot pair or recording of changes.
3. **Measure cost and density together.** Compare against the previous tag at 300 and 1,500 stars, 1440 × 900 and 390 × 844 CSS pixels. Warm up for 5 seconds and collect three 30-second runs per case. Record browser, device, refresh rate, pixel ratio, median and p95 frame interval, active count and packed bytes. Use identical input sequences. Freeze optimization in the test harness for fixed-count comparisons, then repeat with normal calibration. A stable FPS can hide a falling star count.
4. **Investigate regressions.** Proposed review thresholds are a 10% increase in default p95 frame interval or a 10% reduction in steady-state count on the same device. Repeat noisy results. Record the cost of each opt-in effect separately. These thresholds are planning targets, not measured performance claims.
5. **Verify the package.** Run `npm ci`, `npm run build` and `npm run dev`. Check the demo, [built example](./examples/basic.html), [Vite example](./examples/vite-example.html) and regression pages. Review generated `dist/`, run `npm pack --dry-run` and verify a packed install in a separate consumer. Check both imports and TypeScript usage.
6. **Release.** Record changes and compatibility notes in [CHANGELOG.md](./CHANGELOG.md). Bump the package and lockfile, rebuild, and repeat the package checks on the final version. Follow the repository's release commit and tag convention. After publishing, verify the GitHub tag, npm version and tarball checksum.

## Decisions to revisit

| Decision | When to decide | Evidence |
| --- | --- | --- |
| Add device tilt or audio input to the library | After the v2.4.0 prototypes | A useful interaction, reliable cleanup and a working experience when permission is denied |
| Include chromatic aberration in presets | During v2.5.0 | Side-by-side readability, frame cost and reduced-motion behavior |
| Promote WebGL beyond opt-in | After the v3 renderer comparison | Visual parity, recovery after context loss, device coverage and a repeatable benefit at high counts |

When a version ships, link its tag and record any deferred items in the next plan. Keep the README focused on the published API.
