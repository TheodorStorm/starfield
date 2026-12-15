# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a lightweight, customizable 3D starfield scroller animation library published as `@byteventures/starfield`. It's a pure JavaScript library with TypeScript definitions that creates a performant space-like background effect using HTML5 Canvas and requestAnimationFrame.

## Build and Development Commands

```bash
# Build the library (generates version.js and copies files to dist/)
npm run build

# Run development server with demo (opens demo.html on port 3000)
npm run dev

# Build is automatically run before publishing
npm run prepublishOnly
```

## Architecture

### Core Files

- `src/Starfield.js` - Main class implementation with all animation logic
- `src/index.js` - Module exports (default and named export)
- `src/index.d.ts` - Complete TypeScript type definitions
- `src/version.js` - Auto-generated during build from package.json
- `scripts/build.cjs` - Build script that generates version.js and copies files to dist/

### Build Process

The build script (`scripts/build.cjs`) performs two key operations:
1. Generates `src/version.js` with VERSION and REPO_URL from package.json
2. Verifies the distribution allowlist and copies the runtime modules and declarations

The library is distributed as ES modules (`"type": "module"` in package.json).

### Runtime, tests and releases

Use the [runtime contract](src/README.md) for current behavior, the [playground](demo.html) for interactive verification and the [release checklist](ROADMAP.md#how-to-evaluate-every-release) for package and browser checks. Run the four browser pages in `tests/` after rebuilding. `prepublishOnly` builds the package. Publishing to npm requires a separate release action. The Pages workflow publishes the latest stable GitHub release.
