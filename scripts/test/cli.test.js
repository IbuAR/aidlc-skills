import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { parseArgs, UsageError } from '../lib/cli.js';

const URL_ = new URL('../validate', import.meta.url).href;
const spec = { flags: ['--check', '--dry-run'], values: ['--notes', '--since'], positionals: [0, 1] };
const parse = (argv, s = spec) => parseArgs(argv, URL_, s);

test('declared flags, values and a positional parse', () => {
  const r = parse(['minor', '--check', '--notes', 'n.md']);
  assert.ok(r.flags.has('--check'));
  assert.ok(!r.flags.has('--dry-run'));
  assert.equal(r.values['--notes'], 'n.md');
  assert.deepEqual(r.positionals, ['minor']);
});

test('--root is always accepted, before or after other arguments', () => {
  assert.equal(parse(['--root', '/x', '--check']).root, path.resolve('/x'));
  assert.equal(parse(['--check', '--root', '/y']).root, path.resolve('/y'));
});

test('root defaults to the repo above scripts/', () => {
  assert.equal(parse([]).root, path.resolve(new URL('../..', import.meta.url).pathname));
});

test('an unknown flag is a usage error naming the flag', () => {
  assert.throws(() => parse(['--chek']), (e) => e instanceof UsageError && /--chek/.test(e.message));
});

test('a value flag with no value is a usage error', () => {
  assert.throws(() => parse(['--notes']), UsageError);
  assert.throws(() => parse(['--notes', '--check']), UsageError);
  assert.throws(() => parse(['--root']), UsageError);
});

test('too many or too few positionals are usage errors', () => {
  assert.throws(() => parse(['a', 'b']), UsageError);
  assert.throws(() => parse([], { ...spec, positionals: [1, 1] }), UsageError);
});

test('--flag=value is not supported and is reported as unknown', () => {
  assert.throws(() => parse(['--notes=n.md']), (e) => e instanceof UsageError && /--notes=n\.md/.test(e.message));
});

test('a script with no declaration accepts no arguments but --root', () => {
  assert.throws(() => parse(['--check'], {}), UsageError);
  assert.throws(() => parse(['x'], {}), UsageError);
  assert.ok(parse(['--root', '/z'], {}).root);
});
