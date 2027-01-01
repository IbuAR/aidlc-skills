import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** A bad command line. `runCli` turns it into `usage: …` on stderr and exit code 2. */
export class UsageError extends Error {}

/**
 * Parse a command line against what the script declares.
 *   spec = { flags: ['--check'], values: ['--notes'], positionals: [min, max] }
 * `--root <dir>` is always accepted; root defaults to the repo that holds scripts/.
 * Anything not declared (an unknown flag, `--flag=value`, a missing value, a stray positional) throws UsageError.
 * An omitted spec declares nothing: only `--root` is accepted.
 */
export function parseArgs(argv, importMetaUrl, spec = {}) {
  const flags = new Set();
  const values = {};
  const positionals = [];
  let root = path.resolve(path.dirname(fileURLToPath(importMetaUrl)), '..');
  const takesValue = new Set(['--root', ...(spec?.values ?? [])]);
  const isFlag = new Set(spec?.flags ?? []);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (takesValue.has(a)) {
      const v = argv[++i];
      if (v === undefined || v.startsWith('--')) throw new UsageError(`${a} needs a value`);
      if (a === '--root') root = path.resolve(v);
      else values[a] = v;
    } else if (isFlag.has(a)) {
      flags.add(a);
    } else if (a.startsWith('--')) {
      throw new UsageError(`unknown option ${a}`);
    } else {
      positionals.push(a);
    }
  }
  const [min, max] = spec.positionals ?? [0, 0];
  if (positionals.length < min) throw new UsageError(`expected at least ${min} argument(s), got ${positionals.length}`);
  if (positionals.length > max) throw new UsageError(`unexpected argument ${positionals[max]}`);
  return { flags, values, positionals, root };
}

/** A numeric option value that must be a positive number (an integer when `integer` is set). */
export function positiveNumber(name, text, { integer = false } = {}) {
  const n = Number(text);
  if (!Number.isFinite(n) || n <= 0 || (integer && !Number.isInteger(n))) {
    throw new UsageError(`${name} must be a positive ${integer ? 'integer' : 'number'}, got "${text}"`);
  }
  return n;
}

/** Run a script body; a UsageError prints `usage: <usage>` and exits 2. Anything else propagates. */
export function runCli(usage, body) {
  try {
    return body();
  } catch (e) {
    if (!(e instanceof UsageError)) throw e;
    console.error(`${e.message}\nusage: ${usage}`);
    process.exit(2);
  }
}
