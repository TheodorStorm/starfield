# Package build

## Overview

The build generates the version information that Starfield logs in the browser, then copies the runtime and TypeScript declarations into `dist/`.

## Interface

- Run `npm run build` from the repository root. npm also runs it before publishing. [package.json:scripts.build] [package.json:scripts.prepublishOnly]
- The generated module exports `VERSION` from the package version and `REPO_URL` from the repository URL with `git+` and the trailing `.git` removed. [build.cjs:versionContent]

## Invariants

- Use Node.js 14 or newer and a shell with `mkdir` and `cp`. The copy commands resolve paths from the working directory. [package.json:engines.node] [build.cjs:execSync]
- Keep distributable JavaScript and declarations directly under `src/`. The copy patterns match only top-level `*.js` and `*.d.ts` files. [build.cjs:execSync]

## Side Effects

- The script overwrites `src/version.js` before copying files. [build.cjs:fs.writeFileSync]
- It creates `dist/` if needed and overwrites matching files without removing stale output. It logs the version and build completion. [build.cjs:execSync] [build.cjs:console.log]

## Verification

Run `npm run build` from the repository root. Compare the generated constants with `package.json` and check that `dist/index.js` and `dist/index.d.ts` match their source files.
