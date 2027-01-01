// Decide the next release from Conventional Commits, and render release notes.
import { isBreaking, parseHeader } from './commits.js';
import { nextVersion } from './version.js';

function parse(message) {
  const h = parseHeader(message.split('\n')[0].trim());
  if (!h) return null;
  if (h.type === 'revert') {
    // `Revert "feat(x): y"` from git revert: read scope and subject from the reverted header. A revert is never breaking.
    const inner = h.revert ? parseHeader(h.subject) : null;
    const release = inner?.type === 'chore' && inner?.scope === 'release';
    return { type: 'revert', scope: inner?.scope, subject: inner?.subject ?? h.subject, breaking: false, release };
  }
  return { type: h.type, scope: h.scope, subject: h.subject, breaking: isBreaking(message), release: h.type === 'chore' && h.scope === 'release' };
}

/**
 * 'major' | 'minor' | 'patch' | null (nothing releasable).
 * While the version is 0.x a breaking change bumps minor; 1.0.0 is cut by hand with scripts/set-version.
 */
export function bumpFor(messages, currentVersion) {
  const pre1 = /^0\./.test(currentVersion);
  let bump = null;
  const rank = { patch: 1, minor: 2, major: 3 };
  const raise = (b) => {
    if (!bump || rank[b] > rank[bump]) bump = b;
  };
  for (const msg of messages) {
    const c = parse(msg);
    if (!c || c.release) continue;
    if (c.breaking) raise(pre1 ? 'minor' : 'major');
    else if (c.type === 'feat') raise('minor');
    else if (c.type === 'fix' || c.type === 'perf' || c.type === 'revert') raise('patch');
  }
  return bump;
}

export function planRelease(messages, currentVersion) {
  const bump = bumpFor(messages, currentVersion);
  return bump ? { bump, version: nextVersion(currentVersion, bump) } : null;
}

/** Markdown for the changelog section: breaking changes, features, fixes, reverts. `commits` = [{ sha, message }]. */
export function renderNotes(commits) {
  const groups = { breaking: [], feat: [], fix: [], revert: [] };
  for (const { sha, message } of commits) {
    const c = parse(message);
    if (!c || c.release) continue;
    const line = `- ${c.scope ? `**${c.scope}:** ` : ''}${c.subject} (${sha.slice(0, 7)})`;
    if (c.breaking) groups.breaking.push(line);
    if (c.type === 'feat') groups.feat.push(line);
    else if (['fix', 'perf'].includes(c.type)) groups.fix.push(line);
    else if (c.type === 'revert') groups.revert.push(line);
  }
  const sections = [
    ['Breaking changes', groups.breaking],
    ['Added', groups.feat],
    ['Fixed', groups.fix],
    ['Reverted', groups.revert],
  ].filter(([, lines]) => lines.length);
  return sections.map(([title, lines]) => `### ${title}\n${lines.join('\n')}`).join('\n\n');
}
