// What counts as reaching an ignored file: naming it, searching or copying a folder that holds it,
// or running a script that mentions it. Each check returns { decision, reason } or undefined.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { parseCommandLine } from './shell.js';
import { parseIgnore, isIgnored, globRegex, expandBraces } from './ignore.js';

const PROTECTED = ['.aidlcignore', '.aidlc/aidlc-config.json'];
// These never print or copy what a file holds.
const SAFE = new Set(['echo', 'printf', 'ls', 'stat', 'test', '[', 'mkdir', 'rm', 'rmdir', 'which', 'du']);
const SAFE_GIT = new Set(['check-ignore', 'status', 'rm', 'ls-files', 'commit']);
const INTERPRETERS = /^(python[\d.]*|node|ruby|perl|php|deno|bun|awk|gawk|sed)$/;
const MAX_ENTRIES = 50000;

export function loadGuard(root, cwd) {
  const file = path.join(root, '.aidlcignore');
  const rules = fs.existsSync(file) ? parseIgnore(fs.readFileSync(file, 'utf8')) : [];
  const real = (p) => {
    try {
      return fs.realpathSync(p);
    } catch {
      return p;
    }
  };
  const inside = (base, abs) => {
    const rel = path.relative(base, abs).split(path.sep).join('/');
    return !rel || rel === '..' || rel.startsWith('../') || path.isAbsolute(rel) ? undefined : rel;
  };
  const deny = (rel) => ({ decision: 'deny', reason: `${rel} matches .aidlcignore.` });
  const isDir = (p) => fs.existsSync(p) && fs.statSync(p).isDirectory();

  /** The path as named, and where it really leads: a symlink must not open an ignored file. */
  function checkPath(target, from = cwd) {
    if (typeof target !== 'string' || !target) return undefined;
    const abs = path.resolve(from, target);
    for (const [p, base] of [[abs, root], [real(abs), real(root)]]) {
      const rel = inside(base, p);
      if (rel && isIgnored(rules, rel, isDir(p))) return deny(rel);
    }
    return undefined;
  }

  function checkProtected(target, from = cwd) {
    if (typeof target !== 'string' || !target) return undefined;
    const rel = inside(root, path.resolve(from, target));
    return PROTECTED.includes(rel) && fs.existsSync(path.join(root, rel))
      ? { decision: 'ask', reason: `this changes ${rel}, which holds the safety rules.` }
      : undefined;
  }

  /** Ignored files and folders that exist under `dir`. Ignored folders are not entered. */
  function ignoredUnder(dir) {
    const found = [];
    let seen = 0;
    const walk = (abs) => {
      let entries;
      try {
        entries = fs.readdirSync(abs, { withFileTypes: true });
      } catch {
        return;
      }
      for (const e of entries) {
        if (e.name === '.git' || ++seen > MAX_ENTRIES) continue;
        const child = path.join(abs, e.name);
        const rel = inside(root, child);
        if (rel && isIgnored(rules, rel, e.isDirectory())) found.push({ rel, abs: child, dir: e.isDirectory() });
        else if (e.isDirectory()) walk(child);
      }
    };
    walk(dir);
    if (seen > MAX_ENTRIES) found.push({ rel: `more than ${MAX_ENTRIES} files`, abs: dir, dir: true });
    return found;
  }

  const gitIgnores = (abs) => spawnSync('git', ['-C', root, 'check-ignore', '-q', abs], { timeout: 3000 }).status === 0;

  /** A ripgrep-style search: it skips what .gitignore covers, unless a glob names it or the caller turns that off. */
  function checkSearch(target, glob, { all = false, from = cwd } = {}) {
    const dir = path.resolve(from, target);
    if (!isDir(dir)) return undefined;
    const found = ignoredUnder(dir);
    let hit;
    if (glob) {
      const patterns = expandBraces(glob).map((g) => ({ re: globRegex(g), base: !g.includes('/') }));
      hit = found.find((f) => !f.dir && patterns.some((p) => p.re.test(p.base ? path.basename(f.rel) : f.rel)));
    }
    hit ??= all ? found[0] : glob ? undefined : found.find((f) => !gitIgnores(f.abs));
    return hit && { decision: 'deny', reason: `this search would read ${hit.rel}, which is in .aidlcignore. Narrow the path or the glob.` };
  }

  const sweep = (target, from) => checkSearch(target, undefined, { all: true, from });

  /** Words that may name a file: the word itself, the value after "=" or ":", and "@file". */
  const candidates = (word) => [word, ...word.split(/[=:]/).slice(1), word.replace(/^@/, '')];

  /** Expand a shell wildcard against the disk. `*` does not match a leading dot. */
  function expand(word, from) {
    if (!/[*?[]/.test(word)) return [word];
    let paths = [path.isAbsolute(word) ? '/' : from];
    for (const segment of word.split('/').filter(Boolean)) {
      if (!/[*?[]/.test(segment)) {
        paths = paths.map((p) => path.join(p, segment));
        continue;
      }
      const re = globRegex(segment);
      paths = paths.flatMap((p) => {
        try {
          return fs.readdirSync(p).filter((n) => re.test(n) && (segment.startsWith('.') || !n.startsWith('.'))).map((n) => path.join(p, n));
        } catch {
          return [];
        }
      });
      if (paths.length > 1000) break;
    }
    return [word, ...paths];
  }

  function checkWord(word, from) {
    for (const candidate of expandBraces(word).flatMap(candidates)) {
      // Prose, such as a message, is not a path, unless a file of that exact name exists.
      if (/\s/.test(candidate) && !fs.existsSync(path.resolve(from, candidate))) continue;
      for (const p of expand(candidate, from)) {
        const hit = checkPath(p, from);
        if (hit) return hit;
      }
    }
    return undefined;
  }

  /** A script can open a file it only names in its own code, so look for existing ignored files and folders by name. */
  function checkMentions(text) {
    const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    for (const f of ignoredUnder(root)) {
      // A folder counts when something inside it is named: "secrets/...". A file counts by path or by name.
      const names = f.dir ? [`${escape(f.rel)}/`] : [f.rel, path.basename(f.rel)].map((n) => `${escape(n)}($|[^\\w-])`);
      if (names.some((n) => new RegExp(`(^|[^\\w.-])${n}`).test(text))) return deny(f.rel);
    }
    return undefined;
  }

  /** grep, rg and the copy tools that read a whole folder. Returns [directories, pattern index to skip]. */
  function folderRead(name, args, from) {
    const has = (re) => args.some((a) => re.test(a));
    const plain = args.map((a, i) => ({ a, i })).filter(({ a }) => !a.startsWith('-'));
    const dirs = plain.map((p) => p.a).filter((a) => isDir(path.resolve(from, a)));
    if (/^(e|f)?grep$/.test(name)) {
      const skip = has(/^-(e|f)$/) ? undefined : plain[0]?.i;
      if (!has(/^(-[a-zA-Z]*[rR][a-zA-Z]*|--recursive|--dereference-recursive)$/)) return { skip };
      return { skip, verdict: () => (dirs.length ? dirs : ['.']).map((d) => sweep(d, from)).find(Boolean) };
    }
    if (name === 'rg' || name === 'ag') {
      const at = args.findIndex((a) => a === '-g' || a === '--glob' || a === '--iglob');
      const glob = at === -1 ? args.find((a) => /^--i?glob=/.test(a))?.split('=')[1] : args[at + 1];
      const all = has(/^(-u+|--hidden|--no-ignore.*|--unrestricted|-\.)$/);
      const skip = has(/^(-e|-f|--files)$/) ? undefined : plain[0]?.i;
      const searched = plain.filter((p) => p.i !== skip && p.i !== at + 1).map((p) => p.a).filter((a) => isDir(path.resolve(from, a)));
      const where = searched.length ? searched : ['.'];
      return { skip, skipAlso: at === -1 ? undefined : at + 1, verdict: () => where.map((d) => checkSearch(d, glob, { all, from })).find(Boolean) };
    }
    const copies =
      name === 'tar' || name === 'zip' || name === 'rsync' ||
      ((name === 'cp' || name === 'scp') && has(/^(-[a-zA-Z]*[rRa][a-zA-Z]*|--recursive|--archive)$/)) ||
      (name === 'diff' && has(/^(-[a-zA-Z]*r[a-zA-Z]*|--recursive)$/));
    if (copies) return { verdict: () => dirs.map((d) => sweep(d, from)).find(Boolean) };
    return {};
  }

  function checkShell(command) {
    const { commands, files, error } = parseCommandLine(command);
    if (error) return checkMentions(command);
    let from = cwd;
    for (const file of files) {
      const hit = checkProtected(file) ?? checkWord(file, cwd);
      if (hit) return hit;
    }
    for (let k = 0; k < commands.length; k++) {
      const [program, ...args] = commands[k].argv;
      const name = path.basename(program);
      if (name === 'cd' && args[0]) {
        const hit = checkWord(args[0], from);
        if (hit) return hit;
        from = path.resolve(from, args[0]);
        continue;
      }
      if (SAFE.has(name)) continue;
      if (name === 'git' && SAFE_GIT.has(args.find((a) => !a.startsWith('-')))) continue;
      if (name === 'find') {
        const reads = args.some((a) => /^-(exec|execdir|ok|okdir|delete)$/.test(a)) || commands[k + 1]?.piped;
        if (!reads) continue;
        const starts = args.slice(0, Math.max(0, args.findIndex((a) => a.startsWith('-'))));
        const hit = (starts.length ? starts : ['.']).map((d) => sweep(d, from)).find(Boolean);
        if (hit) return hit;
        continue;
      }
      const { skip, skipAlso, verdict } = folderRead(name, args, from);
      for (let i = 0; i < args.length; i++) {
        if (i === skip || i === skipAlso) continue;
        const hit = checkWord(args[i], from);
        if (hit) return hit;
      }
      const hit = verdict?.();
      if (hit) return hit;
      if (INTERPRETERS.test(name)) {
        const mentioned = checkMentions(command);
        if (mentioned) return mentioned;
      }
    }
    return undefined;
  }

  return { path: checkPath, protected: checkProtected, search: checkSearch, shell: checkShell };
}
