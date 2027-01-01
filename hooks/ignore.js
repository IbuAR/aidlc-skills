// gitignore-style matching for .aidlcignore. Matching ignores case: .ENV is the same file on many disks.

/** Turn one gitignore glob (no leading "!" or "/", no trailing "/") into a regex source. */
function globSource(glob) {
  let out = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '*' && glob[i + 1] === '*') {
      if (glob[i + 2] === '/') {
        out += '(?:.*/)?';
        i += 2;
      } else {
        out += '.*';
        i += 1;
      }
    } else if (c === '*') out += '[^/]*';
    else if (c === '?') out += '[^/]';
    else if (c === '[' && glob.indexOf(']', i + 2) !== -1) {
      const end = glob.indexOf(']', i + 2);
      out += `[${glob.slice(i + 1, end).replace(/^!/, '^').replace(/\\/g, '\\\\')}]`;
      i = end;
    } else if (c === '\\' && i + 1 < glob.length) out += glob[++i].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    else out += c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
  return out;
}

export function parseIgnore(text) {
  return text.split(/\r?\n/).flatMap((raw) => {
    let line = raw.trimEnd();
    if (!line || line.startsWith('#')) return [];
    const negated = line.startsWith('!');
    if (negated) line = line.slice(1);
    const dirOnly = line.endsWith('/');
    line = line.replace(/\/+$/, '');
    if (!line) return [];
    // A slash anywhere but the end anchors the pattern to the .aidlcignore folder.
    const anchored = line.includes('/');
    const source = `^${anchored ? '' : '(?:.*/)?'}${globSource(line.replace(/^\//, ''))}$`;
    return [{ negated, dirOnly, re: new RegExp(source, 'i') }];
  });
}

/** `rel` is a path under the .aidlcignore folder. An ignored parent directory cannot be re-included. */
export function isIgnored(rules, rel, isDir = false) {
  const parts = rel.split('/');
  return parts.some((_, i) => {
    const prefix = parts.slice(0, i + 1).join('/');
    const directory = i < parts.length - 1 || isDir;
    const last = rules.findLast((r) => (!r.dirOnly || directory) && r.re.test(prefix));
    return last !== undefined && !last.negated;
  });
}

/** A whole-string matcher for one glob, as used by --glob and by shell wildcards. */
export const globRegex = (glob) => new RegExp(`^${globSource(glob)}$`, 'i');

/** `a{b,c}` is `ab` and `ac`. */
export function expandBraces(word) {
  const m = /\{([^{}]*,[^{}]*)\}/.exec(word);
  if (!m) return [word];
  return m[1].split(',').flatMap((part) => expandBraces(word.slice(0, m.index) + part + word.slice(m.index + m[0].length)));
}
