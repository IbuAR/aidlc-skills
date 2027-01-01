import test from 'node:test';
import assert from 'node:assert/strict';
import { goodRepo, GOOD_FILES } from './good-repo.js';
import { validate } from '../lib/validate.js';
import { formatFinding, extractLinks } from '../lib/links.js';
import { splitLines, parseFrontmatter } from '../lib/markdown.js';

const crlf = (text) => text.replace(/\n/g, '\r\n');
const findings = (root) => validate(root, { complete: true }).map(formatFinding);

test('splitLines drops the carriage return, so CRLF frontmatter parses like LF', () => {
  const lf = '---\nname: a\ndescription: b c\n---\nbody\n';
  assert.deepEqual(splitLines(crlf(lf)), splitLines(lf));
  assert.deepEqual(parseFrontmatter(splitLines(crlf(lf))), parseFrontmatter(splitLines(lf)));
});

test('a repo checked out with CRLF line endings validates exactly like the LF repo', () => {
  const lf = goodRepo({});
  const converted = goodRepo(Object.fromEntries(Object.entries(GOOD_FILES).map(([rel, text]) => [rel, crlf(text)])));
  assert.deepEqual(findings(converted), findings(lf));
});

test('link scanning ignores the carriage return', () => {
  const text = 'see references/x.md\nand agents/y.md\n';
  assert.deepEqual(extractLinks(crlf(text)), extractLinks(text));
});
