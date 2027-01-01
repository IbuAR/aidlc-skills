// Claude Code PreToolUse. Its payload is already the shape the checks read.
// Saying nothing leaves the normal permissions in place.
export default {
  calls: (payload) => [payload],
  answer: ({ decision, reason }) =>
    console.log(
      JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: decision, permissionDecisionReason: reason } }),
    ),
  block: (message) => {
    console.error(message);
    process.exitCode = 2;
  },
};
