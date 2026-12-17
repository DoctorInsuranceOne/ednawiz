// Fails when a private word is in this repository: in a file, a file's name, a commit message, an author's
// e-mail or the built package. The repository is public, and what was once pushed cannot be taken back.
//
//   node tools/check-names.mjs              says so and passes when there is no list of words
//   node tools/check-names.mjs --required   fails when there is no list (before a release)
//
// The words are read from .private-words, which is never committed. One per line, any case:
//   word
//   word @ LICENSE, package.json     allowed in these files
//   word @ author                    allowed in the e-mail that signs a commit, and nowhere else
//   # a comment
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, relative } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const list = join(root, '.private-words');
const git = (...args) =>
  execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 });

if (!existsSync(list)) {
  const message = 'There is no .private-words file, so nothing was checked for private words.';
  if (process.argv.includes('--required')) {
    console.error(message);
    process.exit(1);
  }
  console.log(message);
  process.exit(0);
}
if (git('ls-files', '.private-words').trim()) {
  console.error('.private-words is in the repository. It must never be.');
  process.exit(1);
}

const words = readFileSync(list, 'utf8')
  .split('\n')
  .map((line) => line.trim())
  .filter((line) => line && !line.startsWith('#'))
  .map((line) => {
    const [word, files = ''] = line.split(' @ ');
    return {
      word: word.trim().toLowerCase(),
      allowedIn: files
        .split(',')
        .map((file) => file.trim())
        .filter(Boolean),
    };
  });

/** Not a file: the e-mail a commit is signed with, which its author chose to show. */
const AUTHOR = 'author';

const found = [];
const look = (where, text, signs = false) => {
  const lower = text.toLowerCase();
  for (const { word, allowedIn } of words) {
    if (!lower.includes(word)) continue;
    if (signs && allowedIn.includes(AUTHOR)) continue;
    if (allowedIn.some((file) => where === file || where.endsWith(`/${file}`))) continue;
    found.push(`${where}: "${word}"`);
  }
};

const files = git('ls-files', '--cached', '--others', '--exclude-standard')
  .split('\n')
  .filter(Boolean);
const built = join(root, 'dist', 'ednawiz');
if (existsSync(built)) {
  for (const entry of readdirSync(built, { recursive: true, withFileTypes: true })) {
    if (entry.isFile()) files.push(relative(root, join(entry.parentPath, entry.name)));
  }
}
for (const file of files) {
  if (!existsSync(join(root, file))) continue;
  look(`the name of ${file}`, file);
  look(file, readFileSync(join(root, file), 'utf8'));
}

let commits = 0;
try {
  for (const entry of git('log', '--all', '--format=%h%x00%ae %ce%x00%B%x01').split('\u0001')) {
    const [id, emails, message] = entry.trim().split('\0');
    if (!id) continue;
    commits += 1;
    look(`the e-mail of commit ${id}`, emails, true);
    look(`the message of commit ${id}`, message ?? '');
  }
} catch {
  // There is no commit yet.
}

if (found.length) {
  console.error('Private words found:');
  for (const each of new Set(found)) console.error(`  ${each}`);
  process.exit(1);
}
console.log(
  `${files.length} files and ${commits} commits have none of the ${words.length} private words.`,
);
