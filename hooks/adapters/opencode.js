// OpenCode tool calls. Tools are lower case and arguments are camelCase. A plugin can only let a call
// run or throw, so anything that needs approval is blocked.
import { patchCalls } from './patch.js';

const FILE_TOOLS = { read: 'Read', edit: 'Edit', multiedit: 'Edit', write: 'Write' };

export function opencodeCalls(tool, args = {}, directory) {
  const text = (value, what) => {
    if (typeof value !== 'string' || !value) throw new Error(`aidlc: blocked. No ${what} in this ${tool} call.`);
    return value;
  };
  const call = (tool_name, tool_input) => [{ tool_name, tool_input, cwd: args.workdir || directory }];
  if (tool === 'bash' || tool === 'shell') return call('Bash', { command: text(args.command, 'command') });
  if (tool === 'apply_patch' || tool === 'patch') return patchCalls(args.patchText ?? args.patch, directory);
  if (tool === 'grep') return call('Grep', { pattern: args.pattern, path: args.path, glob: args.include });
  if (tool === 'glob') return call('Glob', { pattern: args.pattern, path: args.path });
  if (tool === 'list') return args.path ? call('Glob', { path: args.path }) : [];
  if (!Object.hasOwn(FILE_TOOLS, tool)) return [];
  return call(FILE_TOOLS[tool], { file_path: text(args.filePath ?? args.path, 'file path') });
}
