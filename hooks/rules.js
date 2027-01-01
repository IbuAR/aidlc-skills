// How a command line is compared with a rule: program, then plain words in order, then flags as a set.
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const GIT_GLOBAL_VALUE = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace', '--exec-path', '--config-env']);
const SUDO_VALUE = new Set(['-u', '-g', '-h', '-p', '-C', '-D', '-R', '-T']);

// Other spellings of a flag, by command. Only these commands have their short flags split (-rf is -r -f).
const ALIASES = {
  rm: { '-R': '-r', '--recursive': '-r', '--force': '-f' },
  'git push': { '-f': '--force', '--force-with-lease': '--force', '--force-if-includes': '--force', '-d': '--delete' },
  'git branch': { '-D': '-d -f', '--delete': '-d', '--force': '-f' },
  'git clean': { '--force': '-f' },
  'git commit': { '-n': '--no-verify' },
  'git reset': {},
};

/** Drop sudo, the path to the program and git's global options. */
function normalise(argv) {
  let words = argv;
  if (words[0] && path.basename(words[0]) === 'sudo') {
    let i = 1;
    while (words[i]?.startsWith('-')) i += SUDO_VALUE.has(words[i]) ? 2 : 1;
    words = words.slice(i);
  }
  if (!words.length) return [];
  const name = path.basename(words[0]);
  let i = 1;
  if (name === 'git') while (words[i]?.startsWith('-')) i += GIT_GLOBAL_VALUE.has(words[i]) ? 2 : 1;
  return [name, ...words.slice(i)];
}

/** { words: program and plain arguments, flags: canonical flag set } */
export function parseCommand(argv) {
  const [program, ...rest] = normalise(argv);
  if (!program) return { words: [], flags: new Set() };
  const sub = program === 'git' ? rest.find((w) => !w.startsWith('-')) : undefined;
  const aliases = ALIASES[sub ? `git ${sub}` : program];
  const words = [program];
  const flags = new Set();
  for (const word of rest) {
    if (!word.startsWith('-') || word === '-' || word === '--') {
      if (word === '--') continue;
      words.push(word);
      // "+ref" forces that ref, ":ref" deletes it.
      if (sub === 'push' && word.startsWith('+')) flags.add('--force');
      if (sub === 'push' && /^:./.test(word)) flags.add('--delete');
      continue;
    }
    const bare = word.startsWith('--') ? word.split('=')[0] : word;
    const parts = aliases && /^-[a-zA-Z]{2,}$/.test(bare) ? [...bare.slice(1)].map((l) => `-${l}`) : [bare];
    for (const part of parts) for (const flag of (aliases?.[part] ?? part).split(' ')) flags.add(flag);
  }
  return { words, flags };
}

export function matches(rule, line) {
  const wanted = parseCommand(rule.trim().split(/\s+/));
  return (
    wanted.words.length > 0 &&
    wanted.words.every((w, i) => line.words[i] === w) &&
    [...wanted.flags].every((f) => line.flags.has(f))
  );
}

const git = (dir, args) => {
  const r = spawnSync('git', ['-C', dir, ...args], { encoding: 'utf8', timeout: 3000 });
  return r.status === 0 ? r.stdout.trim() : '';
};

/** The default branch this command would push to, or undefined. */
export function defaultBranchPush(argv, cwd) {
  const { words } = parseCommand(argv);
  if (words[0] !== 'git' || words[1] !== 'push') return undefined;
  const at = argv.indexOf('-C');
  const dir = at === -1 ? cwd : path.resolve(cwd, argv[at + 1] ?? '.');
  const remoteHead = git(dir, ['symbolic-ref', '--short', 'refs/remotes/origin/HEAD']).replace(/^origin\//, '');
  const defaults = new Set(['main', 'master', remoteHead].filter(Boolean));
  const current = () => git(dir, ['symbolic-ref', '--short', 'HEAD']);
  const refspecs = words.slice(3); // words[2] is the remote
  const targets = refspecs.length
    ? refspecs.map((r) => {
        const to = r.replace(/^\+/, '').split(':').pop().replace(/^refs\/heads\//, '');
        return to === 'HEAD' ? current() : to;
      })
    : [current()];
  return targets.find((t) => defaults.has(t));
}
