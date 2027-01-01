// Cursor: shell commands and reads have their own events, other tools go through preToolUse.
// Only a shell command can be answered with "ask", and a permission hook must always answer.
import path from 'node:path';
import claude from './claude.js';

/** The workspace folder that holds `file`, or the first one. Plugin hooks do not run in the project. */
function workspace(roots, file) {
  const holds = (root) => file && path.resolve(file).startsWith(path.resolve(root) + path.sep);
  return roots?.find(holds) ?? roots?.[0];
}

function filePath(input, tool) {
  const file = input?.file_path ?? input?.path ?? input?.target_file;
  if (typeof file !== 'string') throw new Error(`No file path in this ${tool} call.`);
  return file;
}

function toCall({ hook_event_name: event, tool_name, tool_input: input, command, file_path, cwd, workspace_roots: roots }) {
  const call = (name, args, file) => ({ tool_name: name, tool_input: args, cwd: cwd || workspace(roots, file) });
  if (event === 'beforeShellExecution') return call('Bash', { command });
  if (event === 'beforeReadFile') return call('Read', { file_path: filePath({ file_path }, 'Read') }, file_path);
  if (event === 'preToolUse' && tool_name === 'Grep') return call('Grep', input ?? {}, input?.path);
  if (event === 'preToolUse' && (tool_name === 'Write' || tool_name === 'Delete')) {
    const file = filePath(input, tool_name);
    return call(tool_name === 'Write' ? 'Write' : 'Edit', { file_path: file }, file);
  }
  throw new Error(`Unexpected event: ${event} ${tool_name ?? ''}`);
}

const print = (permission, message) =>
  console.log(JSON.stringify(message ? { permission, user_message: message, agent_message: message } : { permission }));

export default {
  event: undefined,
  calls(payload) {
    this.event = payload?.hook_event_name;
    return [toCall(payload)];
  },
  answer({ decision, reason }) {
    print(decision === 'ask' && this.event !== 'beforeShellExecution' ? 'deny' : decision, reason);
  },
  pass: () => print('allow'),
  block: claude.block,
};
