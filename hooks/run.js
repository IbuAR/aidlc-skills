// Run checks over one hook payload. The adapter turns the assistant's payload into calls in one shape
// ({ tool_name, tool_input, cwd }, as Claude Code sends them) and turns the verdict back into its answer.

/** deny beats ask; the first of each wins. */
const strictest = (verdicts) => verdicts.find((v) => v.decision === 'deny') ?? verdicts[0];

export async function run(hook, adapter, checks) {
  // Anything that goes wrong blocks the call: a guard that fails must not let it through.
  const block = (why) => adapter.block(`aidlc ${hook}: blocked. ${why}`);
  try {
    let raw = '';
    process.stdin.setEncoding('utf8');
    for await (const chunk of process.stdin) raw += chunk;
    let payload;
    try {
      payload = JSON.parse(raw);
    } catch {
      return block('The hook could not read the tool call (stdin is not JSON).');
    }
    const verdicts = adapter.calls(payload).flatMap((call) => checks.map((check) => check(call)).filter(Boolean));
    if (verdicts.length) adapter.answer(strictest(verdicts));
    else adapter.pass?.();
  } catch (e) {
    block(`The hook failed: ${e.message}`);
  }
}
