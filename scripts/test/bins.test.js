import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { SCRIPTS, makeRepo } from './helpers.js';

const BINS = ['validate', 'set-version', 'changelog-section', 'next-version', 'update-changelog', 'check-commits', 'check-install'];
// Always run against a throwaway root, so a regression can never write to the real repo.
const exec = (bin, args) => {
  const root = makeRepo({ 'plugin.json': '{"version":"0.1.0"}\n' });
  return spawnSync(process.execPath, [path.join(SCRIPTS, bin), ...args, '--root', root], { encoding: 'utf8', cwd: root });
};
const CLI_ERROR = /unknown option|needs a value|unexpected argument|expected at least/;

for (const bin of BINS) {
  test(`${bin}: an unknown option exits 2 with a usage line`, () => {
    const r = exec(bin, ['--bogus']);
    assert.equal(r.status, 2, r.stderr);
    assert.match(r.stderr, /unknown option --bogus/);
    assert.match(r.stderr, new RegExp(`usage: .*${bin}`));
  });
}

// Every option that CI, package.json or the docs pass to a script must still be accepted.
const USED = [
  ['validate', ['--complete']],
  ['set-version', ['minor', '--dry-run', '--no-validate', '--notes', 'n.md']],
  ['changelog-section', ['0.1.0']],
  ['next-version', ['--since', 'v0.0.0', '--notes', 'n.md']],
  ['update-changelog', ['--since', 'v0.0.0', '--notes', 'n.md']],
  ['check-commits', ['--range', 'a..b']],
  ['check-commits', ['--message', 'feat: x']],
  ['check-commits', ['msg.txt']],
];
for (const [bin, args] of USED) {
  test(`${bin} still accepts ${args.join(' ')}`, () => {
    const root = makeRepo({ 'plugin.json': '{"version":"0.1.0"}\n' });
    const r = spawnSync(process.execPath, [path.join(SCRIPTS, bin), ...args, '--root', root], { encoding: 'utf8', cwd: root, timeout: 20000 });
    assert.doesNotMatch(r.stderr, CLI_ERROR, r.stderr);
  });
}
