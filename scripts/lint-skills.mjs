#!/usr/bin/env node
// Lint a skills folder (skills/<name>/ or grouped as skills/<group>/<name>/): frontmatter, name == folder, referenced paths, README index, lock entries and hashes,
// skills named in docs, and (local only) drift against an installed copy. Node >= 22, no dependencies.
//
// Usage: node scripts/lint-skills.mjs [dir] [--readme README.md] [--lock skills-lock.json]
//          [--docs AGENTS.md,README.md] [--local name,...] [--installed ~/.claude/skills]
//   dir          skills folder; default skills/, else .claude/skills/
//   --local      project-owned skills that are not installed from a source, so have no lock entry
//   --installed  report drifted/missing/extra skills against an installed copy; drift fails the run
//
// Output: one `file:line CHECK message` per problem; exit 1 if any. Bad input (missing dir or file, option without a
// value, malformed lock JSON): one `lint-skills: <message>` line on stderr, exit 2.
//
// Lock hash: the skills CLI's computeSkillFolderHash from node_modules/skills next to the lock file, if present.
// That path (dist/_chunks/remove.mjs) is an internal bundle chunk, not a public API: if a CLI release renames it,
// the linter silently falls back to the copy below, which matches CLI 1.9.
// Otherwise the same algorithm (skills CLI 1.9): files sorted by UTF-8 relative path (forward slashes, metadata.json,
// .git/, __pycache__/, __pypackages__/ skipped); sha256 over path \0 byteLength \0 bytes per file, with CRLF -> LF
// in files that contain no NUL byte.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const problems = [];
const report = (file, line, check, message) =>
  problems.push(`${rel(file)}:${line} ${check} ${message}`);
let dir, opts, skills, paths;

try {
  ({ dir, opts } = parseArgs(process.argv.slice(2)));
  paths = discover(dir);
  skills = [...paths.keys()].sort();
  for (const name of skills) lintSkill(name);
  if (opts.readme) lintReadme(opts.readme);
  if (opts.lock) await lintLock(opts.lock);
  for (const doc of opts.docs) lintDocs(doc);
  if (opts.installed) await reportInstalled(opts.installed);
} catch (e) {
  console.error(`lint-skills: ${e.message}`);
  process.exit(2);
}

for (const p of problems) console.log(p);
console.log(`lint-skills: ${skills.length} skills in ${rel(dir)}, ${problems.length} problem(s)`);
process.exitCode = problems.length ? 1 : 0;

function parseArgs(args) {
  const opts = { docs: [], local: [] };
  let dir;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (!a.startsWith('--')) { dir = a; continue; }
    if (!['--docs', '--local', '--readme', '--lock', '--installed'].includes(a)) throw new Error(`unknown option ${a}`);
    const value = args[++i];
    if (value === undefined || value.startsWith('--')) throw new Error(`${a} needs a value`);
    if (a === '--docs' || a === '--local') opts[a.slice(2)] = value.split(',').filter(Boolean);
    else opts[a.slice(2)] = value.replace(/^~(?=[/\\])/, homedir());
  }
  dir ??= existsSync('skills') ? 'skills' : '.claude/skills';
  return { dir, opts };
}

function rel(file) {
  return relative(process.cwd(), file).split('\\').join('/') || '.';
}

function frontmatter(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return null;
  const fields = {};
  let key;
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([\w-]+):\s*(.*)$/);
    if (kv) {
      key = kv[1];
      fields[key] = /^[>|][-+]?$/.test(kv[2]) ? '' : kv[2].replace(/^(["'])(.*)\1$/, '$2');
    } else if (key && /^\s/.test(line)) {
      fields[key] = `${fields[key]} ${line.trim()}`.trim();
    }
  }
  return fields;
}

function lintSkill(name) {
  const root = paths.get(name);
  const skillMd = join(root, 'SKILL.md');
  if (!existsSync(skillMd)) return report(root, 1, 'FRONTMATTER', 'no SKILL.md');
  const fm = frontmatter(readFileSync(skillMd, 'utf8'));
  if (!fm) return report(skillMd, 1, 'FRONTMATTER', 'no --- frontmatter block');
  if (!fm.name) report(skillMd, 1, 'FRONTMATTER', 'name is missing');
  if (!fm.description) report(skillMd, 1, 'FRONTMATTER', 'description is missing');
  else if (fm.description.length > 1024) report(skillMd, 1, 'FRONTMATTER', `description is ${fm.description.length} chars (max 1024)`);
  if (fm.name && fm.name !== name) report(skillMd, 1, 'NAME', `name "${fm.name}" != folder "${name}"`);
  for (const md of files(root).filter((f) => f.endsWith('.md'))) lintPaths(root, md);
}

function lintPaths(root, md) {
  let fenced = false;
  readFileSync(md, 'utf8').split(/\r?\n/).forEach((line, i) => {
    const at = (msg) => report(md, i + 1, 'PATH', msg);
    if (/~\/\.factory\b/.test(line)) at('references ~/.factory (not installed anywhere)');
    if (/\.agents\/skills\//.test(line)) at('references .agents/skills/ (Claude Code does not read it)');
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    if (fenced) return;
    for (const [, target] of line.matchAll(/\]\(([^)\s]+)\)/g)) {
      if (/^(\w+:|#|\/|~)/.test(target)) continue;
      const path = decodeURI(target.replace(/#.*$/, ''));
      if (!existsSync(resolve(dirname(md), path))) at(`link target ${target} does not exist`);
    }
    for (const [, path] of line.matchAll(/`((?:references|scripts|assets)\/[^`\s*<>{}$]+)`/g)) {
      if (!existsSync(join(root, path)) && !existsSync(resolve(dirname(md), path))) at(`${path} does not exist in the skill`);
    }
  });
}

function lintReadme(readme) {
  const lines = readFileSync(readme, 'utf8').split(/\r?\n/);
  const mentions = (name) => new RegExp(`(?<![\\w-])${name}(?![\\w-])`);
  for (const name of skills) {
    if (!lines.some((l) => mentions(name).test(l))) report(readme, 1, 'README', `skill ${name} is not in the index`);
  }
  // Each run of consecutive list items that name a skill must be sorted.
  let prev = null;
  lines.forEach((line, i) => {
    const item = /^\s*[-*]\s/.test(line) && skills.find((s) => mentions(s).test(line.split(/ — | - |: /)[0]));
    if (!item) return void (prev = null);
    if (prev && item < prev) report(readme, i + 1, 'README', `${item} is listed after ${prev}; keep each list sorted`);
    prev = item;
  });
}

async function lintLock(lockFile) {
  const text = readFileSync(lockFile, 'utf8');
  let lock;
  try {
    lock = JSON.parse(text).skills ?? {};
  } catch (e) {
    throw new Error(`${rel(lockFile)} is not valid JSON: ${e.message}`);
  }
  const hash = await hasher(dirname(resolve(lockFile)));
  const line = (name) => text.split(/\r?\n/).findIndex((l) => l.includes(`"${name}":`)) + 1;
  for (const name of skills) {
    if (opts.local.includes(name)) continue;
    const entry = lock[name];
    if (!entry) report(paths.get(name), 1, 'LOCK', `no entry in ${rel(lockFile)}`);
    else if (entry.computedHash) {
      const actual = await hash(paths.get(name));
      if (actual !== entry.computedHash) report(lockFile, line(name), 'LOCK', `${name}: content hash differs from computedHash, folder hashes to ${actual}`);
    }
  }
  for (const name of Object.keys(lock)) {
    if (!skills.includes(name)) report(lockFile, line(name), 'LOCK', `entry ${name} has no folder in ${rel(dir)}`);
  }
}

function lintDocs(doc) {
  readFileSync(doc, 'utf8').split(/\r?\n/).forEach((line, i) => {
    const named = [...line.matchAll(/(?<![\w./-])\/(ps-[a-z0-9-]+)/g), ...line.matchAll(/\*\*(ps-[a-z0-9-]+)\*\*/g)];
    for (const [, name] of named) {
      if (!skills.includes(name)) report(doc, i + 1, 'DOCUMENTED', `${name} is documented but has no folder in ${rel(dir)}`);
    }
  });
}

async function reportInstalled(installedDir) {
  const hash = await hasher(process.cwd());
  const installed = dirs(installedDir);
  for (const name of skills) {
    if (!installed.includes(name)) console.log(`${rel(paths.get(name))}:1 INSTALLED missing from ${installedDir}`);
    else if ((await hash(paths.get(name))) !== (await hash(join(installedDir, name)))) {
      report(paths.get(name), 1, 'INSTALLED', `differs from ${join(installedDir, name)}`);
    }
  }
  const extra = installed.filter((n) => !skills.includes(n));
  if (extra.length) console.log(`${installedDir}:1 INSTALLED ${extra.length} not from this repo: ${extra.join(', ')}`);
}

async function hasher(base) {
  const cli = join(base, 'node_modules/skills/dist/_chunks/remove.mjs');
  if (existsSync(cli)) {
    const { computeSkillFolderHash } = await import(pathToFileURL(cli));
    if (computeSkillFolderHash) return computeSkillFolderHash;
  }
  return async (skillDir) => folderHash(skillDir);
}

function folderHash(skillDir) {
  const entries = files(skillDir)
    .filter((f) => basename(f) !== 'metadata.json')
    .map((f) => ({ path: Buffer.from(relative(skillDir, f).split('\\').join('/')), content: lf(readFileSync(f)) }))
    .sort((a, b) => Buffer.compare(a.path, b.path));
  const h = createHash('sha256');
  for (const { path, content } of entries) h.update(path).update('\0').update(String(content.length)).update('\0').update(content);
  return h.digest('hex');
}

function lf(buf) {
  if (buf.includes(0) || !buf.includes('\r\n')) return buf;
  return Buffer.from(buf.toString('latin1').replaceAll('\r\n', '\n'), 'latin1');
}

// Skill name -> folder. A subfolder with SKILL.md is a skill; one without it whose subfolders have SKILL.md is a
// group, and each of its subfolders is a skill. Names must be unique across groups.
function discover(root) {
  const found = new Map();
  for (const n of dirs(root)) {
    const p = join(root, n);
    const group = !existsSync(join(p, 'SKILL.md')) && dirs(p).some((c) => existsSync(join(p, c, 'SKILL.md')));
    for (const [name, path] of group ? dirs(p).map((c) => [c, join(p, c)]) : [[n, p]]) {
      if (found.has(name)) report(path, 1, 'NAME', `skill ${name} is also in ${rel(found.get(name))}`);
      else found.set(name, path);
    }
  }
  return found;
}

// Subfolder names, following symlinks and junctions (installed skills are often links into ~/.agents/skills).
function dirs(root) {
  return readdirSync(root).filter((n) => !n.startsWith('.') && existsSync(join(root, n)) && statSync(join(root, n)).isDirectory()).sort();
}

function files(root) {
  return readdirSync(root, { withFileTypes: true }).flatMap((e) => {
    const p = join(root, e.name);
    if (e.isDirectory()) return ['.git', '__pycache__', '__pypackages__'].includes(e.name) ? [] : files(p);
    return e.isFile() || statSync(p).isFile() ? [p] : [];
  });
}
