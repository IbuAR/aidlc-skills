// Version helpers shared by scripts/set-version and the `versioning` validate rule.
import fs from 'node:fs';
import path from 'node:path';
import { SOURCE, VERSION_FILES } from './manifests.js';

export { SOURCE, VERSION_FILES };

export const SEMVER_RE = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(-[0-9A-Za-z.-]+)?$/;
const VERSION_LINE = /("version"\s*:\s*")([^"]*)(")/;

export function readVersion(text) {
  try {
    const v = JSON.parse(text).version;
    return typeof v === 'string' ? v : undefined;
  } catch {
    return undefined;
  }
}

/** Resolve `major|minor|patch` against the current version, or accept an explicit semver. */
export function nextVersion(current, arg) {
  if (SEMVER_RE.test(arg)) return arg;
  const m = /^(\d+)\.(\d+)\.(\d+)/.exec(current ?? '');
  if (!m || !['major', 'minor', 'patch'].includes(arg)) {
    throw new Error(`"${arg}" is not a semver (x.y.z) or one of major|minor|patch`);
  }
  const [maj, min, pat] = m.slice(1).map(Number);
  if (arg === 'major') return `${maj + 1}.0.0`;
  if (arg === 'minor') return `${maj}.${min + 1}.0`;
  return `${maj}.${min}.${pat + 1}`;
}

/** Replace the version in a manifest's text without reformatting it. Returns undefined if it has none. */
export function withVersion(text, version) {
  return VERSION_LINE.test(text) ? text.replace(VERSION_LINE, `$1${version}$3`) : undefined;
}

/** A multiline regex for the "## [version]" heading, followed by `tail`. */
function versionHeading(version, tail) {
  const esc = version.replace(/[.+]/g, '\\$&');
  return new RegExp(`^##\\s+\\[?v?${esc}\\]?${tail}`, 'm');
}

export function hasChangelogEntry(changelogText, version) {
  return versionHeading(version, '(\\s|$)').test(changelogText);
}

/** Turn "## [Unreleased]" content into a dated release section, leaving a fresh empty Unreleased above it. */
export function rollChangelog(text, version, date, notes = '') {
  if (hasChangelogEntry(text, version)) return text;
  text = stripMarkers(text);
  const m = /^##\s+\[?Unreleased\]?.*$/im.exec(text);
  if (!m) return text;
  const at = m.index + m[0].length;
  const body = notes.trim() ? `\n\n${notes.trim()}\n` : '';
  return `${text.slice(0, at)}\n\n## [${version}] - ${date}${body}${text.slice(at)}`;
}

export const UNRELEASED_START = '<!-- unreleased:start (generated from commits; do not edit between the markers) -->';
export const UNRELEASED_END = '<!-- unreleased:end -->';
const BLOCK = /<!-- unreleased:start[^>]*-->[\s\S]*?<!-- unreleased:end -->\n?/;

function stripMarkers(text) {
  return text.replace(/^<!-- unreleased:(start[^>]*|end) -->\n?/gm, '').replace(/(## \[Unreleased\]\n)\n{2,}/, '$1\n');
}

/**
 * Put generated notes between markers right under "## [Unreleased]", replacing any earlier generated block.
 * Hand-written lines outside the markers are untouched. Empty notes remove the block.
 */
export function refreshUnreleased(text, notes) {
  const block = notes.trim() ? `${UNRELEASED_START}\n${notes.trim()}\n${UNRELEASED_END}\n` : '';
  if (BLOCK.test(text)) return block ? text.replace(BLOCK, block) : text.replace(new RegExp(`${BLOCK.source}\\n?`), '');
  const m = /^##\s+\[?Unreleased\]?.*$/im.exec(text);
  if (!m || !block) return text;
  const at = m.index + m[0].length;
  return `${text.slice(0, at)}\n\n${block}${text.slice(at).replace(/^\n/, '')}`;
}

export function readFileIf(root, rel) {
  const abs = path.join(root, rel);
  return fs.existsSync(abs) ? fs.readFileSync(abs, 'utf8') : undefined;
}

/**
 * Keep the reference-style link block at the bottom of the changelog current:
 * [Unreleased] compares the new tag to HEAD, [version] compares the previous tag to the new one.
 */
export function updateLinks(text, repoUrl, prev, version) {
  if (!repoUrl) return text;
  const base = repoUrl.replace(/\.git$/, '').replace(/\/$/, '');
  const defs = new Map();
  const body = text.replace(/^\[([^\]]+)\]: (\S+)[ \t]*$/gm, (_, k, url) => {
    defs.set(k, url);
    return '';
  }).replace(/\s+$/, '');
  defs.delete('Unreleased');
  defs.set(version, prev ? `${base}/compare/v${prev}...v${version}` : `${base}/releases/tag/v${version}`);
  const order = [...defs.keys()].sort((a, b) => cmp(b, a));
  const links = [`[Unreleased]: ${base}/compare/v${version}...HEAD`, ...order.map((k) => `[${k}]: ${defs.get(k)}`)];
  return `${body}\n\n${links.join('\n')}\n`;
}

function cmp(a, b) {
  const pa = a.split(/[.-]/).map((x) => (/^\d+$/.test(x) ? Number(x) : 0));
  const pb = b.split(/[.-]/).map((x) => (/^\d+$/.test(x) ? Number(x) : 0));
  for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return (pa[i] ?? 0) - (pb[i] ?? 0);
  return 0;
}

/** The body of the "## [version]" section (without its heading or the link block), or '' if absent. */
export function extractSection(text, version) {
  const start = versionHeading(version, '(\\s.*)?$').exec(text);
  if (!start) return '';
  const rest = text.slice(start.index + start[0].length);
  const end = /^(##\s|\[[^\]]+\]: )/m.exec(rest);
  return (end ? rest.slice(0, end.index) : rest).trim();
}
