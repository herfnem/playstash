import { createReadStream, existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crx3 from 'crx3';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { version } = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
const zipPath = path.join(root, '.output', `playstash-${version}-chrome.zip`);
const crxPath = path.join(root, '.output', `playstash-${version}-chrome.crx`);
const keyPath = process.env.CRX_PRIVATE_KEY_PATH
  ? path.resolve(root, process.env.CRX_PRIVATE_KEY_PATH)
  : path.join(root, '.keys', 'playstash.pem');

function fail(message) {
  console.error(`[pack-crx] ${message}`);
  process.exit(1);
}

if (!existsSync(zipPath)) {
  fail(`Missing ${path.relative(root, zipPath)}. Run "pnpm run zip:chrome" first.`);
}

if (!existsSync(keyPath)) {
  if (process.env.CI) {
    fail(`Missing CRX signing key at ${path.relative(root, keyPath)}.`);
  }
  mkdirSync(path.dirname(keyPath), { recursive: true });
  console.warn(
    `[pack-crx] Generating a new CRX signing key at ${path.relative(root, keyPath)}. Back it up: it fixes the extension ID.`,
  );
}

try {
  const info = await crx3(createReadStream(zipPath), { keyPath, crxPath });
  const size = (statSync(crxPath).size / 1024).toFixed(1);
  console.log(`[pack-crx] ${path.relative(root, crxPath)} (${size} kB)`);
  if (info?.appId) console.log(`[pack-crx] Extension ID: ${info.appId}`);
} catch (error) {
  console.error(error);
  process.exit(1);
}
