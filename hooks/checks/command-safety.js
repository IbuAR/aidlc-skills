// Applies commandSafety.requireApproval (ask) and permissions.deny (deny) from
// .aidlc/aidlc-config.json to every command a line would run. A rule matches the command's opening words;
// its flags may appear anywhere, in any order or spelling. A push to the default branch always asks.
import fs from 'node:fs';
import path from 'node:path';
import { findUp } from '../config.js';
import { parseCommandLine } from '../shell.js';
import { parseCommand, matches, defaultBranchPush } from '../rules.js';

const CONFIG = '.aidlc/aidlc-config.json';
export const DEFAULT_APPROVAL = [
  'rm -rf', 'git reset --hard', 'git push --force', 'git push --delete', 'git push --mirror', 'git push --all',
  'git push --no-verify', 'git commit --no-verify', 'git clean -fd', 'git branch -D',
];

/** The verdict on a shell call, or undefined to leave it to the normal permissions. */
export function commandSafety(call) {
  if (call?.tool_name !== 'Bash') return undefined;
  const command = call.tool_input?.command;
  if (typeof command !== 'string') return { decision: 'ask', reason: 'aidlc command-safety: this Bash call has no command string.' };

  const cwd = call.cwd ?? process.cwd();
  let config = {};
  const root = findUp(cwd, CONFIG);
  if (root) {
    try {
      config = JSON.parse(fs.readFileSync(path.join(root, CONFIG), 'utf8'));
    } catch {
      return { decision: 'ask', reason: `aidlc command-safety: ${CONFIG} is not valid JSON, so its rules cannot be applied.` };
    }
  }

  const { commands, error } = parseCommandLine(command);
  if (error) return { decision: 'ask', reason: `aidlc command-safety: the command line could not be parsed (${error}).` };
  const lines = commands.map((c) => parseCommand(c.argv));

  const matching = (rules) => (Array.isArray(rules) ? rules : []).find((rule) => lines.some((line) => matches(String(rule), line)));

  const denied = matching(config.permissions?.deny);
  if (denied) return { decision: 'deny', reason: `aidlc command-safety: "${denied}" is in permissions.deny and never runs.` };
  const asked = matching(config.commandSafety?.requireApproval ?? DEFAULT_APPROVAL);
  if (asked) return { decision: 'ask', reason: `aidlc command-safety: "${asked}" needs your approval every time.` };
  const branch = commands.map((c) => defaultBranchPush(c.argv, cwd)).find(Boolean);
  if (branch) return { decision: 'ask', reason: `aidlc command-safety: this pushes to "${branch}", a default branch.` };
}
