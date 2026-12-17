// Puts the texts that belong with the package beside it, after it is built.
import { copyFileSync, cpSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const built = join(root, 'dist', 'ednawiz');
for (const file of [
  'README.md',
  'CHANGELOG.md',
  'LICENSE',
  'SECURITY.md',
  'THIRD_PARTY_NOTICES.md',
]) {
  copyFileSync(join(root, file), join(built, file));
}
// The reference goes with the package, so that it can be read where the package is installed.
cpSync(join(root, 'docs'), join(built, 'docs'), { recursive: true });

// The version being released has to be in the changelog.
const { version } = JSON.parse(readFileSync(join(built, 'package.json'), 'utf8'));
if (!readFileSync(join(root, 'CHANGELOG.md'), 'utf8').includes(`## ${version}`)) {
  console.error(`CHANGELOG.md says nothing about version ${version}.`);
  process.exit(1);
}
