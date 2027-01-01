// Denies any call that would show or change a path in
// .aidlcignore, and asks before the safety files themselves change. A hook only sees the call, not what a program
// opens once it runs: aidlc-onboard also writes the assistant's own deny rules and sandbox settings.
import { findUp } from '../config.js';
import { loadGuard } from '../guard.js';

/** The verdict on a file, search or shell call, or undefined. */
export function aidlcIgnore(call) {
  const input = call?.tool_input ?? {};
  const cwd = call?.cwd ?? process.cwd();
  const root = findUp(cwd, '.aidlcignore') ?? findUp(cwd, '.aidlc/aidlc-config.json');
  if (!root) return undefined;

  const guard = loadGuard(root, cwd);
  const verdict = {
    Read: () => guard.path(input.file_path),
    Edit: () => guard.protected(input.file_path) ?? guard.path(input.file_path),
    Write: () => guard.protected(input.file_path) ?? guard.path(input.file_path),
    NotebookEdit: () => guard.path(input.notebook_path),
    Glob: () => guard.path(input.path) ?? guard.path(input.pattern),
    Grep: () => guard.path(input.path) ?? guard.path(input.glob) ?? guard.search(input.path ?? '.', input.glob),
    Bash: () => (typeof input.command === 'string' ? guard.shell(input.command) : undefined),
  }[call?.tool_name]?.();

  return verdict && { decision: verdict.decision, reason: `aidlc-ignore: ${verdict.reason}` };
}
