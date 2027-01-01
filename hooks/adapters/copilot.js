// Copilot CLI, configured with the PascalCase PreToolUse event: Claude's tool names, but its own arguments.
// A file is `path`, and an edit can be a patch string. The answer's fields are at the top level.
import claude from './claude.js';
import { patchCalls } from './patch.js';

export default {
  calls(payload) {
    const { tool_name, tool_input, cwd } = payload ?? {};
    if (!['Read', 'Edit', 'Write'].includes(tool_name)) return [payload];
    if (typeof tool_input === 'string') return patchCalls(tool_input, cwd);
    const file_path = tool_input?.path ?? tool_input?.file_path;
    if (typeof file_path !== 'string') throw new Error(`No file path in this ${tool_name} call.`);
    return [{ tool_name, tool_input: { file_path }, cwd }];
  },
  answer: ({ decision, reason }) => console.log(JSON.stringify({ permissionDecision: decision, permissionDecisionReason: reason })),
  block: claude.block,
};
