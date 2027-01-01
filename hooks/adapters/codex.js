// Codex PreToolUse. Same shape as Claude Code's, with two differences: a file edit arrives as one
// apply_patch call, and "ask" is not supported (Codex reports an error and runs the call), so ask is deny.
import claude from './claude.js';
import { patchCalls } from './patch.js';

export default {
  calls(payload) {
    if (payload?.tool_name !== 'apply_patch') return [payload];
    return patchCalls(payload.tool_input?.command, payload.cwd);
  },
  answer({ decision, reason }) {
    const blocked = decision === 'ask' ? `${reason} Codex hooks cannot ask, so it is blocked: run it yourself if you want it.` : reason;
    claude.answer({ decision: 'deny', reason: blocked });
  },
  block: claude.block,
};
