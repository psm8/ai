// node --test scripts/test/lint-skills.test.mjs
// Each case builds a valid fixture repo in a temp dir, breaks one thing, and checks the exit code and the CHECK tag.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, appendFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const LINT = join(dirname(fileURLToPath(import.meta.url)), '..', 'lint-skills.mjs');
const ARGS = ['skills', '--readme', 'README.md', '--lock', 'skills-lock.json', '--docs', 'AGENTS.md'];

function write(root, path, text) {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), text);
}

function skill(root, folder, name = folder, body = '') {
  write(root, `skills/${folder}/SKILL.md`, `---\nname: ${name}\ndescription: >\n  Does ${folder}.\n---\n\n${body}\n`);
}

// Two valid skills, indexed, documented, and locked with the hashes the linter reports for them.
function validRepo() {
  const root = mkdtempSync(join(tmpdir(), 'lint-skills-'));
  skill(root, 'ps-a', 'ps-a', 'See [the guide](references/guide.md) and `scripts/run.sh`.');
  write(root, 'skills/ps-a/references/guide.md', '# Guide\r\nCRLF lines hash like LF.\r\n');
  write(root, 'skills/ps-a/scripts/run.sh', 'echo hi\n');
  skill(root, 'ps-b');
  write(root, 'README.md', '# Skills\n\n- **ps-a** — first\n- **ps-b** — second\n');
  write(root, 'AGENTS.md', 'Run `/ps-a`, then /ps-b.\n');
  const lock = { version: 2, skills: { 'ps-a': { computedHash: 'x' }, 'ps-b': { computedHash: 'x' } } };
  write(root, 'skills-lock.json', JSON.stringify(lock, null, 2));
  for (const [, name, hash] of lint(root).out.matchAll(/LOCK (\S+): content hash differs.*hashes to (\w+)/g)) {
    lock.skills[name].computedHash = hash;
  }
  write(root, 'skills-lock.json', JSON.stringify(lock, null, 2));
  return root;
}

function lint(root, args = ARGS) {
  const r = spawnSync(process.execPath, [LINT, ...args], { cwd: root, encoding: 'utf8' });
  return { code: r.status, out: r.stdout + r.stderr };
}

function assertFails(root, check, fragment) {
  const { code, out } = lint(root);
  assert.equal(code, 1, out);
  assert.match(out, new RegExp(`:\\d+ ${check} .*${fragment}`), out);
}

test('valid repo exits 0', () => {
  const { code, out } = lint(validRepo());
  assert.equal(code, 0, out);
});

test('folder ps-x with name x fails NAME', () => {
  const root = validRepo();
  skill(root, 'ps-a', 'a', 'See [the guide](references/guide.md).');
  assertFails(root, 'NAME', 'name "a" != folder "ps-a"');
});

test('skills grouped in skills/<group>/ are linted like flat ones', () => {
  const root = validRepo();
  skill(root, 'coding/ps-c', 'ps-c');
  write(root, 'README.md', '# Skills\n\n- **ps-a** — first\n- **ps-b** — second\n- **ps-c** — third\n');
  assertFails(root, 'LOCK', 'no entry');
  skill(root, 'coding/ps-c', 'c');
  assertFails(root, 'NAME', 'name "c" != folder "ps-c"');
});

test('same skill name in two groups fails NAME', () => {
  const root = validRepo();
  skill(root, 'coding/ps-c', 'ps-c');
  skill(root, 'writing/ps-c', 'ps-c');
  assertFails(root, 'NAME', 'skill ps-c is also in');
});

test('missing description fails FRONTMATTER', () => {
  const root = validRepo();
  write(root, 'skills/ps-b/SKILL.md', '---\nname: ps-b\n---\n');
  assertFails(root, 'FRONTMATTER', 'description is missing');
});

test('link to references/missing.md fails PATH', () => {
  const root = validRepo();
  appendFileSync(join(root, 'skills/ps-b/SKILL.md'), 'Read [this](references/missing.md).\n');
  assertFails(root, 'PATH', 'references/missing.md does not exist');
});

test('~/.factory reference fails PATH', () => {
  const root = validRepo();
  appendFileSync(join(root, 'skills/ps-b/SKILL.md'), '```\ncat ~/.factory/skills/x.md\n```\n');
  assertFails(root, 'PATH', '~/.factory');
});

test('README missing a skill fails README', () => {
  const root = validRepo();
  write(root, 'README.md', '- **ps-a** — first\n');
  assertFails(root, 'README', 'ps-b is not in the index');
});

test('unsorted README list fails README', () => {
  const root = validRepo();
  write(root, 'README.md', '- **ps-b** — second\n- **ps-a** — first\n');
  assertFails(root, 'README', 'ps-a is listed after ps-b');
});

test('folder missing from the lock fails LOCK', () => {
  const root = validRepo();
  skill(root, 'ps-c');
  appendFileSync(join(root, 'README.md'), '- **ps-c** — third\n');
  assertFails(root, 'LOCK', 'no entry in skills-lock.json');
});

test('--local exempts a project-owned skill from the lock', () => {
  const root = validRepo();
  skill(root, 'ps-c');
  appendFileSync(join(root, 'README.md'), '- **ps-c** — third\n');
  assert.equal(lint(root, [...ARGS, '--local', 'ps-c']).code, 0);
});

test('lock entry without a folder fails LOCK', () => {
  const root = validRepo();
  const lock = JSON.parse(readFileSync(join(root, 'skills-lock.json'), 'utf8'));
  lock.skills['ps-gone'] = { source: 'psm8/ai' };
  write(root, 'skills-lock.json', JSON.stringify(lock, null, 2));
  assertFails(root, 'LOCK', 'entry ps-gone has no folder');
});

test('tampered file fails LOCK hash', () => {
  const root = validRepo();
  appendFileSync(join(root, 'skills/ps-a/scripts/run.sh'), 'echo tampered\n');
  assertFails(root, 'LOCK', 'ps-a: content hash differs');
});

test('AGENTS.md mentioning /ps-autoloop without a folder fails DOCUMENTED', () => {
  const root = validRepo();
  appendFileSync(join(root, 'AGENTS.md'), 'Then `/ps-autoloop <change>`.\n');
  assertFails(root, 'DOCUMENTED', 'ps-autoloop is documented but has no folder');
});

test('--installed reports drift and fails', () => {
  const root = validRepo();
  write(root, 'installed/ps-a/SKILL.md', '---\nname: ps-a\ndescription: older copy\n---\n');
  write(root, 'installed/ps-b/SKILL.md', readFileSync(join(root, 'skills/ps-b/SKILL.md'), 'utf8'));
  write(root, 'installed/other/SKILL.md', '---\nname: other\ndescription: x\n---\n');
  const { code, out } = lint(root, ['skills', '--installed', 'installed']);
  assert.equal(code, 1, out);
  assert.match(out, /skills\/ps-a:1 INSTALLED differs/);
  assert.doesNotMatch(out, /ps-b:1 INSTALLED/);
  assert.match(out, /INSTALLED 1 not from this repo: other/);
});

test('bad input exits 2 with one line and no stack trace', () => {
  const root = validRepo();
  write(root, 'bad-lock.json', '{ not json');
  for (const args of [
    ['missing-dir'],
    ['skills', '--docs'],
    ['skills', '--readme', 'NOPE.md'],
    ['skills', '--lock', 'bad-lock.json'],
    ['skills', '--bogus', 'x'],
  ]) {
    const { code, out } = lint(root, args);
    assert.equal(code, 2, `${args.join(' ')}: ${out}`);
    assert.match(out, /^lint-skills: .+\n$/, out);
  }
});
