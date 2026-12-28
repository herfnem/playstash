import { copyFileSync, existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { version } = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
const zipPath = path.join(root, '.output', `playstash-${version}-firefox.zip`);
const xpiPath = path.join(root, '.output', `playstash-${version}-firefox.xpi`);

if (!existsSync(zipPath)) {
  console.error(`[pack-xpi] Missing ${path.relative(root, zipPath)}. Run "pnpm run zip:firefox" first.`);
  process.exit(1);
}

copyFileSync(zipPath, xpiPath);
const size = (statSync(xpiPath).size / 1024).toFixed(1);
console.log(`[pack-xpi] ${path.relative(root, xpiPath)} (${size} kB)`);
if (!process.env.CI) {
  console.log('[pack-xpi] This XPI is unsigned. Run "pnpm run sign:xpi" with AMO credentials for a signed build.');
}
