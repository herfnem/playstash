import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { build } from 'vite';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
const outDir = path.join(root, 'dist');
const outFile = path.join(outDir, 'playstash.user.js');
const icon = await readFile(path.join(root, 'public/icon/96.png'), 'base64');

const result = await build({
  configFile: false,
  root,
  logLevel: 'warn',
  plugins: [tailwindcss()],
  resolve: {
    alias: [{ find: /^wxt\/browser$/, replacement: path.join(root, 'userscript/browser.ts') }],
  },
  define: {
    'process.env.NODE_ENV': JSON.stringify('production'),
  },
  build: {
    write: false,
    target: 'es2022',
    minify: true,
    cssCodeSplit: false,
    assetsInlineLimit: 100_000_000,
    rollupOptions: {
      input: path.join(root, 'userscript/main.tsx'),
      output: {
        format: 'iife',
        inlineDynamicImports: true,
        entryFileNames: 'playstash.user.js',
      },
    },
  },
});

const outputs = Array.isArray(result) ? result : [result];
const chunks = outputs.flatMap((item) => ('output' in item ? item.output : []));
const entry = chunks.find((chunk) => chunk.type === 'chunk' && chunk.isEntry);
if (!entry || entry.type !== 'chunk') throw new Error('Userscript build produced no entry chunk.');
const extraAssets = chunks.filter((chunk) => chunk !== entry);
if (extraAssets.length > 0) {
  throw new Error(`Userscript build produced unexpected extra assets: ${extraAssets.map((item) => item.fileName).join(', ')}`);
}

const metadata = `// ==UserScript==
// @name         Playstash
// @namespace    https://github.com/herfnem/playstash
// @version      ${pkg.version}
// @description  ${pkg.description}
// @icon         data:image/png;base64,${icon}
// @match        https://www.youtube.com/*
// @run-at       document-start
// @grant        none
// @noframes
// @license      MIT
// ==/UserScript==
`;

await mkdir(outDir, { recursive: true });
await writeFile(outFile, `${metadata}\n${entry.code}`);
await mkdir(path.join(root, '.output'), { recursive: true });
await writeFile(path.join(root, '.output', `playstash-${pkg.version}.user.js`), `${metadata}\n${entry.code}`);
console.log(`Built ${path.relative(root, outFile)} (${(Buffer.byteLength(entry.code) / 1024).toFixed(0)} KB)`);
