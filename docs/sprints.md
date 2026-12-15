# Starfield sprint tracker

See the [feature design review](feature-review.md) before closing v2.3.0. The travel direction is approved. Sky effects remain example-only.

A sprint completes one part of a release. Keep version changes separate until the full release meets its plan. Preserve a local candidate before starting the next version. Publishing and hosting are separate decisions.

| Sprint | Release | Deliverables and acceptance checks | Status |
| --- | --- | --- | --- |
| 1 | [2.3](releases/v2.3.0.md) | Baseline, actual count, visibility and reduced motion. 520 lifecycle assertions and 30 trail cases per engine. | Reviewed |
| 2 | 2.3 | Bounded glow, depth-aware drift and projected flybys. | Verified |
| 3 | 2.3 | Full controls, seven preview recipes, code export, atmospheric example, package and browser verification. | Verified |
| 4 | 2.3 | Automatic density growth at a configurable FPS target, rollback, cooldown and controls. | Verified |
| 5 | 2.3 final | Full codebase audit, simplification and performance verification, including unchanged code. | [Audited](releases/v2.3.0-audit.md) |
| 6 | [2.4](releases/v2.4.0.md) | Embedded sizing, pixel density, optimizer isolation, updated controls and export. | Verified |
| 7 | 2.4 | Warp, interruption, pointer steering, external keyboard trigger and input cleanup. Scroll, tilt and audio stay in examples. | Verified |
| 8 | 2.4 final | Profile warp and input, remove redundant frame work and verify observer and listener teardown. | Verified |
| 9 | [2.5](releases/v2.5.0.md) | Resolve presets and overrides, immediate selection, prototype depth groups and seeded clouds. | Verified |
| 10 | 2.5 | Interrupted transitions, all 42 directed pairs, gallery and reference scenes. | Verified |
| 11 | 2.5 final | Minimize scene code, texture peaks and allocations during blends. Verify stable memory across all pairs. | Verified |
| 12 | [Renderer milestone](releases/v3.0.0.md) | Renderer separation, Canvas compatibility, hardware trials and package budget. | Verified locally |
| 13 | Conditional | WebGL batching, fallback and resource recovery if the trials support it. | Verified on M4 Max |
| 14 | Renderer milestone | Renderer comparison, snippet round trips and compatibility review. | Verified locally |
| 15 | Renderer final | Minimize default imports, prove hardware and memory results and verify disposal. Decide version and readiness. | Verified locally |

Local checkpoints include v2.3.0 at `472e865`, v2.4.0 at `697f27d`, and v2.5.0 at `e7116c2`. The [renderer results](releases/v3.0.0.md#local-decision--v260-rc0) support a separate opt-in WebGL entry in v2.6.0-rc.0. Stable promotion needs broader hardware tests. No candidate has been published.

Each final sprint follows the [optimization checklist](../ROADMAP.md#final-optimization-sprint), even if the renderer milestone ships as a minor release.

## Sprint 5 · First full-codebase optimization review

Start from the entire repository, including untracked work and code unchanged since earlier releases. Use the previous version as a benchmark only. Record reviewed paths, evidence, issues, fixes and justified deferrals. Check that the inventory still covers every file after the final changes.

- [x] Trace the complete runtime from imports and defaults through configuration, public methods, simulation, rendering, storage, scheduling, resize, errors and teardown. Check duplicated logic, hot allocations, stale state and unused code.
- [x] Compare all exports, declarations, defaults, documentation and examples with runtime behavior, including the packaged build.
- [x] Exercise the entire playground, scene definitions, keyboard, mobile and static layouts, paused behavior, exported code and the independent night sky example.
- [x] Audit every test and benchmark for blind spots, isolation, reproducibility, thresholds and what the results actually measure.
- [x] Inspect dependency and lockfile scope, build scripts, generated files, npm contents, release workflow and the published site allowlist. Check repository instructions and planning documents for stale contracts.
- [x] Profile absolute cost at representative workloads, including memory after repeated teardown. Use equal-count comparisons as supporting evidence. Record baseline and post-fix measurements, investigate regressions, repeat the full browser and package checks and independently review fixes.

Use each linked release's acceptance criteria and the [shared checks](../ROADMAP.md#how-to-evaluate-every-release). Record incomplete checks explicitly. Optional experiments stay outside the runtime.

## 2.3 implementation checklist

Baseline for sprints 2 and 3 is the reviewed Sprint 1 working tree at 84901fe with its original additions. A pre-edit snapshot of runtime, tests, demo and API guide is stored separately from generated packages.

- [x] Compare glow approaches in Chrome at 1440 × 900. With 300 and 1,500 halos, gradient median draw submission took 0.2 and 1.0 ms. Cached sprites took 0.1 and 0.4 ms. At 1,500 both had a 17.5 ms p95 frame interval. Cap the cache at 36 tints and allocate lazily.
- [x] Replace atmospheric motion with depth-dependent camera movement and near passes. Check four edges, fixed detached paths and clean backgrounds.
- [x] Keep twinkle and meteors in a separate example. Add all configuration controls and seven recipe previews to the playground.
- [x] Verify 2.3 default timings and individual costs, demo screenshots, independent diff review, clean build and typed tarball install before closing the release.
