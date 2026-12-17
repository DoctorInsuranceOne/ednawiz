// Fails when a package that can reach a user of EdnaWiz carries a license off the list below.
// Licenses change between versions, so this runs before every release.
//
//   node tools/check-licenses.mjs
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));

// "BSD" is the two- and three-clause licenses and 0BSD, which asks for nothing. Angular's own runtime
// helper, tslib, is 0BSD.
const ALLOWED = new Set(['MIT', 'BSD-2-Clause', 'BSD-3-Clause', '0BSD', 'Apache-2.0', 'ISC']);

/** True when an SPDX expression can be met with allowed licenses only. */
function allowed(expression) {
  if (typeof expression !== 'string') return false;
  const text = expression.trim().replace(/^\((.*)\)$/, '$1');
  if (/\sOR\s/.test(text)) return text.split(/\sOR\s/).some(allowed);
  if (/\sAND\s/.test(text)) return text.split(/\sAND\s/).every(allowed);
  return ALLOWED.has(text);
}

function licenseOf(folder, entry) {
  const file = join(folder, 'package.json');
  const manifest = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
  const license = manifest.license ?? entry.license;
  return typeof license === 'object' ? license?.type : license;
}

const lock = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8'));
const packages = Object.entries(lock.packages)
  .filter(([path]) => path)
  .map(([path, entry]) => ({
    name: `${path.replace(/^.*node_modules\//, '')}@${entry.version}`,
    license: licenseOf(join(root, path), entry) ?? 'none declared',
    // Packages marked "dev" only build and test EdnaWiz. They are not in it, and nobody who installs it
    // gets them, so they are listed without failing.
    tool: !!entry.dev,
  }));

const used = packages.filter(({ tool }) => !tool);
const refused = used.filter(({ license }) => !allowed(license));
const tools = packages.filter(({ tool, license }) => tool && !allowed(license));

console.log(
  `${used.length} packages reach a user of EdnaWiz; ${packages.length - used.length} only build it.`,
);
if (tools.length) {
  const kinds = [...new Set(tools.map(({ license }) => license))].sort().join(', ');
  console.log(
    `Build tools with another license (not part of EdnaWiz): ${tools.length} (${kinds}).`,
  );
}
if (refused.length) {
  console.error('Not allowed:');
  for (const { name, license } of refused) console.error(`  ${name}: ${license}`);
  process.exit(1);
}
console.log('Every license is allowed.');
