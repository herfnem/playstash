import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { version } = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
const issuer = process.env.AMO_JWT_ISSUER;
const secret = process.env.AMO_JWT_SECRET;

function fail(message) {
  console.error(`[sign-xpi] ${message}`);
  process.exit(1);
}

if (!issuer || !secret) {
  fail('AMO_JWT_ISSUER and AMO_JWT_SECRET are required for signing.');
}

const sourceDir = path.join(root, '.output', 'firefox-mv2');
const artifactsDir = path.join(root, '.output', 'amo');
const webExtBin = path.join(root, 'node_modules', 'web-ext', 'bin', 'web-ext.js');
if (!existsSync(sourceDir)) {
  fail(`Missing ${path.relative(root, sourceDir)}. Run "pnpm run build:firefox" first.`);
}

rmSync(artifactsDir, { recursive: true, force: true });
mkdirSync(artifactsDir, { recursive: true });

const result = spawnSync(
  process.execPath,
  [
    webExtBin,
    'sign',
    '--source-dir',
    sourceDir,
    '--artifacts-dir',
    artifactsDir,
    '--channel',
    'unlisted',
    '--no-input',
    '--timeout',
    '300000',
  ],
  {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, WEB_EXT_API_KEY: issuer, WEB_EXT_API_SECRET: secret },
  },
);

if (result.status !== 0) {
  fail(`web-ext sign exited with code ${result.status ?? 'unknown'}.`);
}

const signedFiles = readdirSync(artifactsDir)
  .filter((name) => name.endsWith('.xpi'))
  .map((name) => path.join(artifactsDir, name))
  .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);

if (signedFiles.length === 0) {
  fail('web-ext sign finished without producing an .xpi file.');
}

const target = path.join(root, '.output', `playstash-${version}-firefox.xpi`);
copyFileSync(signedFiles[0], target);
const size = (statSync(target).size / 1024).toFixed(1);
console.log(`[sign-xpi] Signed XPI saved to ${path.relative(root, target)} (${size} kB)`);
