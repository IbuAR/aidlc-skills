// Antigravity PreToolUse: its own tool and argument names, camelCase payload.
// A hook that exits non-zero is ignored there, so a block is an ordinary "deny" answer.
import path from 'node:path';

const FILE_TOOLS = {
  read_file: 'Read', view_file: 'Read',
  write_file: 'Write', write_to_file: 'Write',
  edit_file: 'Edit', replace_file_content: 'Edit', multi_replace_file_content: 'Edit',
};

const print = (decision, reason) => console.log(JSON.stringify(reason ? { decision, reason } : { decision }));

export default {
  calls({ toolCall, workspacePaths: roots } = {}) {
    const { name, args = {} } = toolCall ?? {};
    const holds = (file) => roots?.find((root) => path.resolve(file).startsWith(path.resolve(root) + path.sep)) ?? roots?.[0];
    const call = (tool_name, tool_input, file) => [{ tool_name, tool_input, cwd: args.Cwd || (file ? holds(file) : roots?.[0]) }];
    const text = (value, what) => {
      if (typeof value !== 'string' || !value) throw new Error(`No ${what} in this ${name} call.`);
      return value;
    };
    if (name === 'run_command') return call('Bash', { command: text(args.CommandLine, 'command') });
    if (name === 'grep_search') {
      const target = text(args.SearchPath, 'search path');
      const globs = [args.Includes].flat().filter(Boolean);
      const glob = globs.length > 1 ? `{${globs.join(',')}}` : globs[0];
      return call('Grep', { pattern: args.Query, path: target, glob }, target);
    }
    if (!Object.hasOwn(FILE_TOOLS, name)) throw new Error(`Unexpected tool: ${name}`);
    const file = text(args.Path ?? args.AbsolutePath ?? args.TargetFile, 'file path');
    return call(FILE_TOOLS[name], { file_path: file }, file);
  },
  // "ask" honours an earlier "always allow"; "force_ask" asks every time, as requireApproval means.
  answer: ({ decision, reason }) => print(decision === 'ask' ? 'force_ask' : decision, reason),
  pass: () => print('allow'),
  block: (message) => print('deny', message),
};
