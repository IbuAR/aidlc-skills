// Static checks. Each rule is a pure function: repo model in, findings out.
import { loadRepo } from './repo.js';
import structure from './rules/structure.js';
import links from './rules/links.js';
import adapters from './rules/adapters.js';
import vocabulary from './rules/vocabulary.js';
import versioning from './rules/versioning.js';
import marketplace from './rules/marketplace.js';
import setupVersion from './rules/setup-version.js';

export const RULES = [structure, links, adapters, vocabulary, versioning, marketplace, setupVersion];

export function validate(root, opts = {}) {
  const repo = loadRepo(root);
  const findings = RULES.flatMap((rule) => rule(repo, opts));
  return findings.sort((a, b) => a.path.localeCompare(b.path) || a.line - b.line || a.rule.localeCompare(b.rule));
}
