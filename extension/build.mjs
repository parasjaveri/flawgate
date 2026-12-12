/**
 * FlawGate Chrome Extension Builder (`extension/build.mjs`)
 * - Bundles `extension/panel.js` (importing `../core/index.mjs`) with esbuild into `extension/dist/panel.bundle.js`.
 * - Copies static Manifest V3 files and icons into `extension/dist/`.
 * - Runs static manifest/CSP/icon integrity checks so `extension/dist/` is ready for Chrome "Load unpacked".
 */

import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateAllIcons } from './generate-icons.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const EXT_DIR = __dirname;
const DIST_DIR = join(EXT_DIR, 'dist');
const ICONS_SRC_DIR = join(EXT_DIR, 'icons');
const ICONS_DIST_DIR = join(DIST_DIR, 'icons');

const STATIC_FILES = ['manifest.json', 'background.js', 'panel.html', 'panel.css'];
const ICON_FILES = ['icon.svg', 'icon-16.png', 'icon-48.png', 'icon-128.png'];

async function bundlePanelJs(entryFile, outFile) {
  // Prefer local esbuild package if installed; otherwise invoke npx esbuild cleanly
  try {
    const esbuild = await import('esbuild');
    await esbuild.build({
      entryPoints: [entryFile],
      outfile: outFile,
      bundle: true,
      format: 'esm',
      platform: 'browser',
      target: ['chrome120'],
      minify: true,
      sourcemap: false,
      legalComments: 'none',
    });
    return;
  } catch {
    // Fall back to npx esbuild (zero-dependency repository support)
  }

  const args = [
    '--yes',
    'esbuild',
    entryFile,
    '--bundle',
    '--format=esm',
    '--platform=browser',
    '--target=chrome120',
    '--minify',
    '--legal-comments=none',
    `--outfile=${outFile}`,
  ];

  const isWin = process.platform === 'win32';
  const cmd = isWin ? (process.env.ComSpec || 'cmd.exe') : 'npx';
  const cmdArgs = isWin ? ['/d', '/c', 'npx.cmd', ...args] : args;

  const proc = spawnSync(cmd, cmdArgs, {
    cwd: resolve(EXT_DIR, '..'),
    stdio: 'pipe',
    encoding: 'utf8',
  });

  if (proc.status !== 0) {
    const details = [proc.stderr, proc.stdout].filter(Boolean).join('\n').trim();
    throw new Error(`esbuild failed (exit ${proc.status}):\n${details}`);
  }
}

function verifyDistSecurityAndAssets() {
  const rootPkg = JSON.parse(readFileSync(resolve(EXT_DIR, '..', 'package.json'), 'utf8'));
  const manifestPath = join(DIST_DIR, 'manifest.json');
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));

  if (manifest.manifest_version !== 3) {
    throw new Error(`Expected manifest_version 3, got ${manifest.manifest_version}`);
  }
  if (rootPkg.version && (manifest.version_name || manifest.version) !== rootPkg.version || manifest.version !== rootPkg.version.split('-')[0]) {
    throw new Error(
      `Version drift detected: extension/manifest.json is v${manifest.version} but core package.json is v${rootPkg.version}. Keep them synced.`
    );
  }

  const perms = manifest.permissions || [];
  const hostPerms = manifest.host_permissions || [];
  const forbidden = [...perms, ...hostPerms].filter(
    (p) => p.includes('<all_urls>') || p.includes('://*/')
  );
  if (forbidden.length > 0) {
    throw new Error(`Forbidden broad permissions found in manifest.json: ${forbidden.join(', ')}`);
  }

  // Verify every icon file declared in manifest exists and is a real PNG with matching dimensions
  for (const [sizeStr, relPath] of Object.entries(manifest.icons || {})) {
    const full = join(DIST_DIR, relPath);
    if (!existsSync(full)) {
      throw new Error(`Missing icon referenced in manifest.json: ${relPath}`);
    }
    const buf = readFileSync(full);
    const sigOk = buf.subarray(0, 8).toString('hex') === '89504e470d0a1a0a';
    const w = buf.readUInt32BE(16);
    const h = buf.readUInt32BE(20);
    const expected = Number(sizeStr);
    if (!sigOk || w !== expected || h !== expected) {
      throw new Error(`Icon ${relPath} invalid PNG or wrong dimensions (${w}x${h}, expected ${expected}x${expected})`);
    }
  }

  // Verify CSP hygiene in panel.html and panel.js source
  const html = readFileSync(join(DIST_DIR, 'panel.html'), 'utf8');
  if (/<script(?![^>]*\bsrc=)[^>]*>/i.test(html)) {
    throw new Error('Inline <script> tag detected in extension/dist/panel.html (violates MV3 CSP)');
  }
  if (/\son[a-z]+\s*=/i.test(html)) {
    throw new Error('Inline event handler detected in extension/dist/panel.html (violates MV3 CSP)');
  }

  const panelSource = ['panel.js','foresight-ui.mjs','foresight.mjs','commitments.mjs'].map(f=>readFileSync(join(EXT_DIR, f), 'utf8')).join('\n');
  if (/\binnerHTML\b|\bouterHTML\b|\binsertAdjacentHTML\b|\beval\s*\(|\bnew\s+Function\b/.test(panelSource)) {
    throw new Error('Unsafe DOM/eval pattern detected in extension/panel.js');
  }

  const bundlePath = join(DIST_DIR, 'panel.bundle.js');
  if (!existsSync(bundlePath)) {
    throw new Error('Missing bundled output: extension/dist/panel.bundle.js');
  }

  return {
    manifestVersion: manifest.manifest_version,
    extensionVersion: manifest.version,
    permissions: perms,
    bundleBytes: statSync(bundlePath).size,
  };
}

async function main() {
  // Ensure icons exist (regenerate if missing)
  const missingIcon = ICON_FILES.some((f) => !existsSync(join(ICONS_SRC_DIR, f)));
  if (missingIcon) {
    generateAllIcons();
  }

  // Clean and recreate dist/
  rmSync(DIST_DIR, { recursive: true, force: true });
  mkdirSync(ICONS_DIST_DIR, { recursive: true });

  // Copy static assets
  for (const file of STATIC_FILES) {
    copyFileSync(join(EXT_DIR, file), join(DIST_DIR, file));
  }
  for (const icon of ICON_FILES) {
    copyFileSync(join(ICONS_SRC_DIR, icon), join(ICONS_DIST_DIR, icon));
  }

  // Bundle panel.js with ../core/index.mjs
  const entryFile = join(EXT_DIR, 'panel.js');
  const outFile = join(DIST_DIR, 'panel.bundle.js');
  await bundlePanelJs(entryFile, outFile);

  const report = verifyDistSecurityAndAssets();
  // Chrome updates use a fourth component. Tagged GitHub builds
  // still use the synchronized package version verbatim.
  if (process.argv.includes('--preview') || process.argv.includes('--store')) {
    const path = join(DIST_DIR, 'manifest.json');
    const manifest = JSON.parse(readFileSync(path,'utf8'));
    manifest.version += '.2';
    manifest.version_name = manifest.version;
    if (process.argv.includes('--preview')) {
      manifest.version_name += ' preview';
      manifest.name = 'FlawGate (Preview)';
    }
    report.extensionVersion = manifest.version;
    writeFileSync(path, JSON.stringify(manifest,null,2)+'\n');
  }
  const bundleKb = (report.bundleBytes / 1024).toFixed(1);

  console.log(`FlawGate Chrome Extension v${report.extensionVersion} built cleanly -> extension/dist/`);
  console.log(`  Bundle:      extension/dist/panel.bundle.js (${bundleKb} KB, minified ESM)`);
  console.log(`  Manifest:    MV${report.manifestVersion} | Permissions: ${report.permissions.join(', ')}`);
  console.log(`  Security:    Zero <all_urls>, zero inline scripts, zero innerHTML/eval`);
  console.log(`  Load Chrome: chrome://extensions -> Developer mode -> Load unpacked -> extension/dist`);
}

main().catch((err) => {
  console.error('[FlawGate Extension Build Failed]', err.message || err);
  process.exit(1);
});
