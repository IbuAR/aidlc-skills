// Conventional Commits check, shared by scripts/check-commits and its tests.
export const TYPES = ['feat', 'fix', 'docs', 'style', 'refactor', 'perf', 'test', 'build', 'ci', 'chore', 'revert'];

const HEADER = new RegExp(`^(${TYPES.join('|')})(\\([a-z0-9][a-z0-9._/-]*\\))?(!)?: (\\S.*)$`);
const REVERT = /^Revert "(.+)"$/;
const MAX_HEADER = 72;

/**
 * Split a commit header into { type, scope, breaking, subject, revert }, or null if it does not conform.
 * A git-generated `Revert "<original header>"` parses as type 'revert' with revert: true.
 */
export function parseHeader(header) {
  const r = REVERT.exec(header);
  if (r) return { type: 'revert', scope: undefined, breaking: false, subject: r[1], revert: true };
  const m = HEADER.exec(header);
  if (!m) return null;
  return { type: m[1], scope: m[2]?.slice(1, -1), breaking: Boolean(m[3]), subject: m[4], revert: false };
}

/** Return a list of problems with a commit message; empty means it conforms. */
export function lintCommit(message) {
  const lines = message.replace(/\r/g, '').split('\n').filter((l) => !l.startsWith('#'));
  const header = (lines[0] ?? '').trimEnd();
  if (/^(Merge |Revert ")/.test(header) || /^(fixup|squash)! /.test(header)) return [];

  const problems = [];
  const m = parseHeader(header);
  if (!m) {
    problems.push(`header must be "<type>(<scope>)?: <subject>" with type one of ${TYPES.join(', ')}`);
  } else if (m.subject.endsWith('.')) {
    problems.push('subject must not end with a period');
  }
  if (header.length > MAX_HEADER) problems.push(`header is ${header.length} chars, limit is ${MAX_HEADER}`);
  if (lines.length > 1 && lines[1].trim() !== '') problems.push('leave a blank line between header and body');
  return problems;
}

/** True when the message marks a breaking change (`!` in the header or a BREAKING CHANGE footer). */
export function isBreaking(message) {
  return /^[a-z]+(\([^)]*\))?!:/.test(message) || /^BREAKING[ -]CHANGE: /m.test(message);
}
