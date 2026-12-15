# Package build

## Overview

The build generates the version information that Starfield logs in the browser, then copies the runtime and TypeScript declarations into `dist/`.

## Interface

- Run `npm run build` from the repository root. npm also runs it before publishing. [package.json:scripts.build] [package.json:scripts.prepublishOnly]
- The generated module exports `VERSION` from the package version and `REPO_URL` from the repository URL with `git+` and the trailing `.git` removed. [build.cjs:versionContent]

## Invariants

- Use Node.js 14 or newer. The copy commands resolve paths from the working directory. [package.json:engines.node] [build.cjs:files]
- Keep distributable JavaScript and declarations directly under `src/`. Add new runtime modules to the explicit file list in the build and site workflow. [build.cjs:files]

## Side Effects

- The script overwrites `src/version.js` before copying files. [build.cjs:fs.writeFileSync]
- It creates `dist/` if needed and rejects unexpected distribution files before copying the allowlisted runtime and declaration files. It logs the version and build completion. [build.cjs:files] [build.cjs:console.log]

## Verification

Run `npm run build` from the repository root. Compare the generated constants with `package.json` and check that `dist/index.js` and `dist/index.d.ts` match their source files.
