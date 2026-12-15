# Starfield feature design review

**Accepted direction** — Use a travelling camera for the main experience. Nearby particles show speed and distant stars provide steady reference points. Keep atmospheric effects in the [night sky example](../examples/night-sky.html). The following review describes the original prototypes. The updated [roadmap](../ROADMAP.md) and [sprint tracker](sprints.md) reflect the decision.

Three independent reviews covered visual direction, product and accessibility, and implementation cost. The recommendations below combine those reviews with inspection of the prototype. They are proposals, not changes to the public API.

## What should cross the frame?

A meteoroid can travel through space. The luminous meteor we call a shooting star comes from atmospheric entry. An observer in orbit can see one by looking toward the atmosphere. [NASA explains the distinction](https://science.nasa.gov/solar-system/meteors-meteorites/facts/) and [shows a meteor photographed from orbit](https://science.nasa.gov/earth/earth-observatory/looking-down-on-a-shooting-star-51754/).

Ordinary stellar twinkling also comes from looking through a turbulent atmosphere. [NASA explains scintillation](https://www.nasa.gov/space-science-and-astrobiology-at-ames/interesting-fact-of-the-month-current/interesting-fact-of-the-month-2020/). Renaming a short streak a comet would introduce a different mismatch. [Comet tails respond to sunlight and solar wind](https://science.nasa.gov/solar-system/comets/facts/).

The product reviewer saw value in keeping both effects opt-in. The visual reviewer favored a separate sky scene. I favor the split because it gives each view a consistent camera and makes the effects easier to explain.

- **Travel.** A passing speck begins near the direction of travel, grows, accelerates toward an edge and leaves a short exposure trail. Reuse perspective, recycling and the active star budget. Prototype with existing stars before adding an option.
- **Sky.** A nearly stationary view above a horizon can support a meteor crossing the sky and subtle scintillation. Reuse the current prototypes in an example. Keep the example outside the default bundle.
- **Comparison.** Show classic, travel and sky clips with the same viewport, exposure, seed and count. Include a slow turn and a foreground headline. Look for unexplained sideways motion, distracting flashes, density changes and persistent pixels.

## [2.3 · Light and motion](releases/v2.3.0.md)

| Feature | Recommendation | Design and acceptance |
| --- | --- | --- |
| Active clock and visibility | Keep | Only active time advances movement, effects and calibration. Resume with no jump, new stars or extra loop. Manual stop wins. |
| Reduced motion | Keep | Retain system, always and never. Explain the new system default. Keep the static composition responsive to edits without scheduling frames. |
| Count, FPS and validation | Keep | Show actual population alongside FPS. Separate the requested count from optimizer adjustments. Invalid mixed patches must leave the image and loop intact. |
| Glow | Keep | Treat halos as a lens effect. Preserve crisp cores and let bright stars stand out. Keep zero cost for sprite allocation when disabled, bound the tint cache and test the halo at each edge. |
| Twinkle | Move to sky example | Use stable, varied luminosity for travel. The prototype derives phase from horizontal position, which can create bands. If retained as a style, decorrelate phases and preserve brightness at trail detachment. |
| Shooting stars | Move to sky example | The current diagonal moves at a fixed slope regardless of depth, palette or heading. Use projected flybys for travel. If retained, label the demo's 24/min preview versus 3/min by default, change only the toggled option and avoid restarting the meteor timer on unrelated edits. |
| Camera drift | Refine | The current offset shifts the whole image equally. That works as gentle framing sway. Real lateral motion should displace nearby points more. Combine all camera inputs under one bound. Verify all four edges and lock detached tails to the screen. |
| Demo | Improve now | Add pause/resume, associated labels, collapsible controls and a static-mode explanation. Rename “All off” to “Disable added effects” since forward travel remains. Include an unobstructed view on narrow screens. |

### Evidence and gaps

- [Current rendering](../src/Starfield.js) and [demo](../demo.html) implement four opt-in prototypes. The version is still 2.2.0. Chrome and WebKit each passed 228 effect assertions, 520 lifecycle assertions and 30 trail cases. All four **default** reference images matched. These tests establish behavior, not visual preference.
- A 390 px wide demo capture showed controls covering 201 px of the width. The desktop and phone captures showed 100 active stars after starting at 300. In a separate Chrome comparison at 1280 × 840, the default demo retained 300 stars. Clicking “Preview all” during startup lowered the count to 212. Both showed 60 FPS after 15 seconds. That 29% density difference exceeds the 10% investigation threshold. The test includes the interaction and startup work, so it cannot identify the cause.
- Three additional five-second trials per mode at the same size all retained 300 stars at 60 FPS. Treat the drop as intermittent. Compare enabling each effect before startup and after calibration, then repeat under controlled load before changing optimizer policy.
- With effects disabled, all 24 benchmark samples of the prototype retained their starting populations (300 or 1,500). The p95 interval was 16.7–16.8 ms, matching the range in the 24 v2.2.0 samples.
- At 1,500 fixed stars, individual effects and their combination showed 16.7–16.8 ms p95 frame intervals in a Chrome screening run. This measures frame delivery on one machine. It does not measure isolated GPU cost or prove adequate headroom.
- [Image mode](../tests/benchmark.html) directly calls the simulation for two seconds without advancing the active clock. It misses time-dependent motion and the first preview meteor at 2.5 seconds. Use a controlled animation clock and sample before, during and after an event. Include full-strength drift, corners, rapid reversals, hidden time and transparent backgrounds. Keep the existing default reference test.

## [2.4 · Interaction and warp](releases/v2.4.0.md)

| Feature | Recommendation | Design and acceptance |
| --- | --- | --- |
| Warp | Keep | Trigger from a keyboard-accessible button. Ease from current speed, cap at 12×, preserve zero trails and return to the latest base settings. Cancel on reduced motion. Prefer ignoring new requests while stopped over surprising users on restart. A jump already in progress should pause and resume. |
| Moving trails | Redesign before warp | Compute travel over elapsed time. At maximum speed and 30 Hz one frame spans 240 depth units. Use recent camera poses and integrated travel for streak endpoints. Test turns, braking, retriggers, long frames and 30/60/144 Hz for equal distance as well as duration. Keep the 500 ms bound. |
| Pointer parallax | Refine | Reserve the name parallax for depth-dependent displacement. Otherwise call it steering. Normalize to the canvas rectangle, recenter on leave, define the event source for decorative canvases and keep two instances independent. |
| Scroll acceleration | Example first | Ordinary reading should not trigger motion by default. Try passive observation, bounded decay and a 2× limit with keyboard scrolling and nested containers. |
| Click to warp | External control | A native button handles keyboard input and ownership. Avoid adding a separate core canvas listener unless users need direct manipulation. |
| Optimizer | Prerequisite | Keep FPS live. Exclude warp, scroll boosts and scene blends from baseline sampling and writes. Restart with fresh samples. Store caller intent separately from adaptive counts and transient state. |
| Tilt and audio | Optional examples | Opt in explicitly. Handle denied orientation access, rotation and teardown. Use local audio files, release audio resources and provide controls that work without sensors or sound. |

## [2.5 · Scenes and transitions](releases/v2.5.0.md)

| Feature | Recommendation | Design and acceptance |
| --- | --- | --- |
| Presets and gallery | Keep | Use immutable definitions, then explicit overrides. Give users a way to clear one override. Keep playback, input, sizing, renderer and population limits under caller control. Use static thumbnails and a single live preview. |
| Depth layers | Prototype internally | Start with stable depth, size and brightness groups under one camera velocity. Replenish distant particles without bright pops. Expose multipliers only if the comparison shows a clear gain. Retain one cap, positive finite inputs and deterministic allocation. |
| Nebulae | Keep opt-in | Generate seeded, low-resolution clouds behind stars. Leave empty areas transparent. Rebuild only when dimensions or inputs change. Test contrast behind text and texture disposal. |
| Transitions | Stage after immediate switching | Preserve star identity and fade count differences. Blend hue along the short arc. Define how to flatten an interrupted background blend before adding a third destination under the two-texture limit. Check all 42 directed pairs, abrupt retargeting, resize, updates, warp and reduced motion. |
| Chromatic aberration | Defer | Compare readability in a gallery experiment. Keep colored fringes out of the core until there is a clear benefit. |

| Preset | Direction |
| --- | --- |
| Classic | Lock to the default reference. No extra input or effects. |
| Deep-space | Lead travel scene with distant anchors, restrained dust and a few bright close passes. |
| Hyperspace | Sustained fast travel. Leave temporary jumps under user control. |
| Minimal | Slow, low-contrast points behind text. Check actual foreground readability. |
| Retro | Use discrete cyan and magenta groups. A continuous hue interval fills in intermediate colors. |
| Aurora | Treat as a stylized teal and violet cloud palette. Reserve atmospheric curtains for a planet view. |
| Cinematic | Compare warm highlights and cool shadows against deep-space. Keep as a recipe if the two are hard to distinguish. |

## [3.0 · Rendering and playground](releases/v3.0.0.md)

| Feature | Recommendation | Design and acceptance |
| --- | --- | --- |
| Container sizing | Bring forward | Fit parent content bounds. Handle zero size, detachment, manual resize and observer cleanup. Avoid stretching the parent or discarding a paused image on resize. |
| High DPI | Bring forward | Keep simulation in CSS pixels. Cap automatic scaling at 2 initially. Compare density, backing bytes and input alignment at ratios 1 and 2. Isolate optimizer caches by cost class. |
| Playground and code export | Bring forward | Include pause, reset, reduced motion, foreground text and mobile layouts. Copy explicit options including false and zero. Exclude transient state. Provide selectable text and test HTML and bundler examples against a packed install. |
| Renderer separation | Stage | Keep one simulation and a Canvas 2D reference. Validate on a scratch canvas before committing the caller's context. Preserve synchronous construction and both exports. |
| WebGL 2 and automatic choice | Require evidence | Batch heads and streaks. Compare equal-density scenes at 5,000 and 10,000 points on target hardware. Measure memory, bundle cost, heavy tails and alpha cleanup. Evaluate a separate optional entry so Canvas users avoid shader code. |
| Fallback and recovery | Required with WebGL | Test probe success followed by a real-canvas failure. Recover resources after loss, preserve playback intent and never replace the caller's canvas silently. Verify teardown during a transition. |
| Versioning and hosting | Decide separately | Name any breaking change before choosing a major. Keep experimental builds off the stable npm tag. Hosting needs a separate decision. |

## Proposed order

1. Settle the camera viewpoint, verify animated frames and compare actual population. Keep v2.3.0 on hold.
2. Prioritize a usable embedded Canvas preview, sizing and accessible controls. Separate caller settings from adaptive state before interaction work.
3. Build explicit warp and steering, then immediate scenes, then transitions. Keep experiments isolated.
4. Decide on WebGL from equal-population hardware measurements. Reassess the major version once compatibility is known.

The first playground and recipe previews moved to 2.3. Layout work precedes warp in 2.4. Renderer work remains conditional.
