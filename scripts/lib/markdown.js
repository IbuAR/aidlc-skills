// Small markdown helpers. No YAML library: frontmatter is flat `key: value` or `key: [a, b]`.

/** Split text into lines (LF or CRLF), dropping the empty string after a trailing newline. */
export function splitLines(text) {
  const lines = text.split(/\r?\n/);
  if (lines.length && lines[lines.length - 1] === '') lines.pop();
  return lines;
}

/**
 * Parse leading frontmatter.
 * Returns { data, lineOf, endLine, error }. `lineOf[key]` is the 1-based line of each key.
 */
export function parseFrontmatter(lines) {
  if (lines[0]?.trim() !== '---') return { data: {}, lineOf: {}, endLine: 0, error: 'missing frontmatter (file must start with ---)' };
  const end = lines.findIndex((l, i) => i > 0 && l.trim() === '---');
  if (end === -1) return { data: {}, lineOf: {}, endLine: 0, error: 'frontmatter is not closed with ---' };
  const data = {};
  const lineOf = {};
  const rawOf = {};
  for (let i = 1; i < end; i++) {
    const m = /^([A-Za-z_][\w-]*):\s*(.*)$/.exec(lines[i]);
    if (!m) {
      if (lines[i].trim()) return { data, lineOf, rawOf, endLine: end + 1, error: `line ${i + 1}: expected "key: value"` };
      continue;
    }
    let v = m[2].trim();
    rawOf[m[1]] = v;
    if (v.startsWith('[') && v.endsWith(']')) {
      v = v.slice(1, -1).split(',').map((s) => s.trim()).filter(Boolean);
    } else if (/^(["']).*\1$/.test(v)) {
      v = v.slice(1, -1);
    }
    data[m[1]] = v;
    lineOf[m[1]] = i + 1;
  }
  return { data, lineOf, rawOf, endLine: end + 1, error: null };
}

/** All headings outside fenced code: [{ level, text, line }]. */
export function headings(lines) {
  const out = [];
  let fence = null;
  lines.forEach((l, i) => {
    const f = /^\s*(```+|~~~+)/.exec(l);
    if (f) {
      if (!fence) fence = f[1][0];
      else if (f[1][0] === fence) fence = null;
      return;
    }
    if (fence) return;
    const m = /^(#{1,6})\s+(.*?)\s*$/.exec(l);
    if (m) out.push({ level: m[1].length, text: m[2], line: i + 1 });
  });
  return out;
}
