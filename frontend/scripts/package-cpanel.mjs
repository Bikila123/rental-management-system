// Builds the web app and packs it for a cPanel "Setup Node.js App" into
// release/rentalhub-web.tar.gz (one top-level folder: rentalhub-web/).
// Usage: BACKEND_URL=https://api.example.com npm run package:cpanel
// BACKEND_URL is the public URL of the API; it is fixed at build time. See DEPLOY-CPANEL.md.
import { execSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const name = 'rentalhub-web';
const releaseDir = path.join(root, 'release');
const outDir = path.join(releaseDir, name);

const backendUrl = process.env.BACKEND_URL?.replace(/\/+$/, '');
if (!backendUrl || !/^https?:\/\/[^/]+$/.test(backendUrl)) {
  console.error('Set BACKEND_URL to the public URL of the API (scheme and host only), for example:');
  console.error('  BACKEND_URL=https://api.example.com npm run package:cpanel');
  process.exit(1);
}
if (/localhost|127\.0\.0\.1/.test(backendUrl)) {
  console.warn(`Warning: BACKEND_URL is ${backendUrl}; on cPanel it is normally the API's public https:// address.`);
}

console.log(`Building the web app (API at ${backendUrl})...`);
rmSync(path.join(root, '.next'), { recursive: true, force: true });
execSync('npm run build', { cwd: root, stdio: 'inherit', env: { ...process.env, BACKEND_URL: backendUrl } });

const standalone = path.join(root, '.next', 'standalone');
if (!existsSync(path.join(standalone, 'server.js'))) {
  console.error('No standalone server was built: next.config.ts must keep output: "standalone".');
  process.exit(1);
}

rmSync(releaseDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });
cpSync(standalone, path.join(outDir, 'standalone'), { recursive: true });
// The standalone server does not include static assets; they go next to it.
cpSync(path.join(root, '.next', 'static'), path.join(outDir, 'standalone', '.next', 'static'), { recursive: true });
if (existsSync(path.join(root, 'public'))) {
  cpSync(path.join(root, 'public'), path.join(outDir, 'standalone', 'public'), { recursive: true });
}
cpSync(path.join(root, 'scripts', 'cpanel-app.cjs'), path.join(outDir, 'app.cjs'));

const archive = `${name}.tar.gz`;
const tar = spawnSync('tar', ['-czf', archive, name], { cwd: releaseDir, stdio: 'inherit' });
if (tar.status === 0) {
  console.log(`\nReady to upload: ${path.join(releaseDir, archive)}`);
} else {
  console.log(`\nCould not run tar. Zip this folder and upload it instead: ${outDir}`);
}
