#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');

// Read package.json
const pkg = require('../package.json');

// Generate version.js
const versionContent = `// Auto-generated during build from package.json
export const VERSION = '${pkg.version}';
export const REPO_URL = '${pkg.repository.url.replace(/^git\+/, '').replace(/\.git$/, '')}';
`;

fs.writeFileSync(path.join(__dirname, '../src/version.js'), versionContent);
console.log(`Generated version.js: v${pkg.version}`);

// Reject stale output rather than silently packaging or deleting it.
const dist = path.join(root, 'dist');
const files = ['index.js', 'index.d.ts', 'version.js', 'Starfield.js', 'scenes.js', 'CanvasRenderer.js', 'webgl.js', 'webgl.d.ts'];
fs.mkdirSync(dist, { recursive: true });
const stale = fs.readdirSync(dist).filter(file => !files.includes(file));
if (stale.length) throw new Error('Review unexpected dist files: ' + stale.join(', '));
for (const file of files) {
  fs.copyFileSync(path.join(root, 'src', file), path.join(dist, file));
}
console.log('Build complete!');
