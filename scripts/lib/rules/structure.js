// Structural rules: the skill set, frontmatter, the eight sections, steps, no scripts, agent format.
import { finding } from '../links.js';
import { headings } from '../markdown.js';

export const SKILLS = [
  'aidlc', 'aidlc-onboard', 'aidlc-interview', 'aidlc-spike', 'aidlc-spec', 'aidlc-plan',
  'aidlc-build', 'aidlc-review', 'aidlc-deploy', 'aidlc-explain', 'aidlc-docs', 'aidlc-help',
];
export const USER_INVOKED = ['aidlc', 'aidlc-onboard', 'aidlc-spike', 'aidlc-explain', 'aidlc-docs'];
export const SKILL_SECTIONS = [
  'Purpose', 'When to use', 'Inputs / prerequisites', 'Steps', 'Outputs',
  'Constraints / guardrails', 'Quality checks / definition of done', 'Examples / references',
];

/** Plain (unquoted) YAML scalars cannot hold ": " or " #"; strict parsers reject or truncate them. */
function yamlFindings(doc) {
  const out = [];
  for (const [key, raw] of Object.entries(doc.fm.rawOf ?? {})) {
    if (/^["'\[{]/.test(raw)) continue; // quoted or flow value
    if (/:(\s|$)/.test(raw) || /\s#/.test(raw) || /^[*&!|>%@`]/.test(raw)) {
      out.push(finding(doc.rel, doc.fm.lineOf[key], 'frontmatter-yaml', `"${key}" is not valid YAML as written (": ", " #" or a leading symbol in a plain value); rephrase it or wrap it in quotes`));
    }
  }
  return out;
}

function frontmatterFindings(skill) {
  const { doc } = skill;
  const { data, lineOf, error } = doc.fm;
  if (error) return [finding(doc.rel, 1, 'frontmatter', error)];
  const out = [];
  if (!data.name) out.push(finding(doc.rel, 1, 'frontmatter', 'frontmatter needs a name'));
  else if (data.name !== skill.name) out.push(finding(doc.rel, lineOf.name, 'name-folder', `name "${data.name}" must equal the folder name "${skill.name}"`));
  if (!data.description) out.push(finding(doc.rel, 1, 'frontmatter', 'frontmatter needs a description'));
  const flagged = data['disable-model-invocation'] === 'true';
  const wanted = USER_INVOKED.includes(skill.name);
  if (SKILLS.includes(skill.name) && flagged !== wanted) {
    out.push(finding(doc.rel, lineOf['disable-model-invocation'] ?? 1, 'user-invoked', wanted ? 'a user-invoked skill needs "disable-model-invocation: true"' : 'only user-invoked skills carry "disable-model-invocation: true"'));
  }
  return out;
}

function sectionFindings(doc) {
  const found = headings(doc.lines).filter((h) => h.level === 2).map((h) => h.text);
  const out = [];
  let at = -1;
  for (const name of SKILL_SECTIONS) {
    const i = found.indexOf(name);
    if (i === -1) out.push(finding(doc.rel, 1, 'section-order', `missing required section "## ${name}"`));
    else if (i < at) out.push(finding(doc.rel, 1, 'section-order', `"## ${name}" is out of order; the order is ${SKILL_SECTIONS.join(', ')}`));
    else at = i;
  }
  return out;
}

function stepFindings(doc) {
  const all = headings(doc.lines);
  const start = all.findIndex((h) => h.level === 2 && h.text === 'Steps');
  if (start === -1) return []; // section-order already reports it
  const after = all.slice(start + 1);
  const next = after.findIndex((h) => h.level <= 2);
  const sectionEnd = next === -1 ? doc.lines.length : after[next].line - 1;
  const steps = after.slice(0, next === -1 ? after.length : next).filter((h) => h.level === 3);
  if (!steps.length) return [finding(doc.rel, all[start].line, 'step-done-when', '"## Steps" needs at least one "### " step')];
  return steps.flatMap((step, i) => {
    const end = i + 1 < steps.length ? steps[i + 1].line - 1 : sectionEnd;
    const body = doc.lines.slice(step.line, end).join('\n');
    return body.includes('Done when:') ? [] : [finding(doc.rel, step.line, 'step-done-when', `step "${step.text}" needs a "Done when:" line`)];
  });
}

/** aidlc-help answers from its guide, so a skill missing there is invisible to whoever asks. */
function guideFindings(skill) {
  const guide = skill.references.find((d) => d.rel === `${skill.dir}/references/guide.md`);
  if (!guide) return [];
  const text = guide.lines.join('\n');
  return SKILLS.filter((name) => !text.includes(`\`${name}\``))
    .map((name) => finding(guide.rel, 1, 'guide-skills', `the guide does not name \`${name}\``));
}

export default function structure(repo, opts = {}) {
  const out = [];
  for (const skill of repo.skills) {
    if (!SKILLS.includes(skill.name)) out.push(finding(skill.dir, 1, 'skill-set', `${skill.name} is not one of the ${SKILLS.length} skills`));
    if (!skill.doc) {
      out.push(finding(skill.dir, 1, 'skill-md-missing', `${skill.dir} has no SKILL.md`));
      continue;
    }
    out.push(...frontmatterFindings(skill), ...yamlFindings(skill.doc), ...sectionFindings(skill.doc), ...stepFindings(skill.doc));
    if (skill.name === 'aidlc-help') out.push(...guideFindings(skill));
  }
  if (opts.complete) {
    const present = new Set(repo.skills.map((s) => s.name));
    for (const name of SKILLS.filter((n) => !present.has(n))) out.push(finding('skills', 1, 'skill-set', `missing skill ${name}`));
  }
  for (const f of repo.skillFiles) {
    if (!f.rel.endsWith('.md') || f.exec) out.push(finding(f.rel, 1, 'no-script', 'skills hold non-executable markdown only'));
  }
  for (const doc of repo.agents) {
    const expected = doc.rel.replace(/^agents\//, '').replace(/\.md$/, '');
    const { data, lineOf, error } = doc.fm;
    if (error) out.push(finding(doc.rel, 1, 'agent-format', error));
    else {
      if (data.name !== expected) out.push(finding(doc.rel, lineOf.name ?? 1, 'agent-format', `name must equal the file name "${expected}"`));
      if (!data.description) out.push(finding(doc.rel, 1, 'agent-format', 'frontmatter needs a description'));
    }
    out.push(...yamlFindings(doc));
  }
  return out;
}
