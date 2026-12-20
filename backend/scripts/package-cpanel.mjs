// Builds the API and packs what a cPanel "Setup Node.js App" needs into
// release/rentalhub-api.tar.gz (one top-level folder: rentalhub-api/).
// Usage: npm run package:cpanel        See DEPLOY-CPANEL.md.
import { execSync, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const name = 'rentalhub-api';
const releaseDir = path.join(root, 'release');
const outDir = path.join(releaseDir, name);

console.log('Building the API...');
rmSync(path.join(root, 'dist'), { recursive: true, force: true });
execSync('npm run build', { cwd: root, stdio: 'inherit' });

rmSync(releaseDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });
// Dependencies are installed on the server ("Run NPM Install"), so node_modules is not shipped.
for (const entry of ['app.cjs', 'dist', 'drizzle', 'package-lock.json', '.env.example']) {
  cpSync(path.join(root, entry), path.join(outDir, entry), { recursive: true });
}

// The server only runs the compiled code: drop the development tools (TypeScript,
// tests, drizzle-kit) so "Run NPM Install" installs just what the API needs, and
// keep only the scripts that work there (cPanel lists them under "Run JS script").
const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
delete pkg.devDependencies;
pkg.main = 'app.cjs';
pkg.scripts = Object.fromEntries(
  Object.entries(pkg.scripts).filter(([script]) => script === 'start' || script.startsWith('prod:')),
);
writeFileSync(path.join(outDir, 'package.json'), `${JSON.stringify(pkg, null, 2)}\n`);

const archive = `${name}.tar.gz`;
const tar = spawnSync('tar', ['-czf', archive, name], { cwd: releaseDir, stdio: 'inherit' });
if (tar.status === 0) {
  console.log(`\nReady to upload: ${path.join(releaseDir, archive)}`);
} else {
  console.log(`\nCould not run tar. Zip this folder and upload it instead: ${outDir}`);
}
