// Read Conventional Commits from git. Shared by scripts/next-version and scripts/update-changelog.
import { spawnSync } from 'node:child_process';

const git = (root, ...args) => spawnSync('git', args, { cwd: root, encoding: 'utf8' });

/** Latest v* tag, or undefined. */
export function lastTag(root) {
  const d = git(root, 'describe', '--tags', '--abbrev=0', '--match', 'v*');
  return d.status === 0 ? d.stdout.trim() : undefined;
}

/** [{ sha, message }] for every commit in `since..HEAD`. Throws on git failure. */
export function commitsSince(root, since) {
  const log = git(root, 'log', '--format=%H%x1f%B%x1e', `${since}..HEAD`);
  if (log.status !== 0) throw new Error(`git log failed: ${log.stderr.trim()}`);
  return log.stdout.split('\x1e').map((r) => r.trim()).filter(Boolean).map((rec) => {
    const [sha, ...rest] = rec.split('\x1f');
    return { sha, message: rest.join('\x1f') };
  });
}
