// The OpenCode plugin. OpenCode 1 calls server(), OpenCode 2 calls setup(); both apply the same checks.
import fs from 'node:fs';
import { opencodeCalls } from './adapters/opencode.js';
import { commandSafety } from './checks/command-safety.js';
import { aidlcIgnore } from './checks/aidlc-ignore.js';

/** Throw, which stops the tool call, when a check objects. */
function guard(tool, args, directory) {
  for (const call of opencodeCalls(tool, args, directory)) {
    for (const verdict of [commandSafety(call), aidlcIgnore(call)]) {
      if (!verdict) continue;
      const how = verdict.decision === 'ask' ? ' This plugin cannot ask, so it is blocked: run it yourself if you want it.' : '';
      throw new Error(`${verdict.reason}${how}`);
    }
  }
}

/** The reviewer in agents/, which OpenCode does not read from a plugin by itself. */
function reviewer() {
  const text = fs.readFileSync(new URL('../agents/aidlc-reviewer.md', import.meta.url), 'utf8');
  const [, head, body] = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  return { mode: 'subagent', description: head.match(/^description: (.+)$/m)[1].trim(), prompt: body.trim() };
}

export default {
  id: 'aidlc-skills',
  async server({ directory }) {
    return {
      config: async (config) => {
        config.agent ??= {};
        config.agent['aidlc-reviewer'] ??= reviewer();
      },
      'tool.execute.before': async ({ tool }, { args }) => guard(tool, args, directory),
    };
  },
  async setup(ctx) {
    const directory = ctx.location?.directory ?? process.cwd();
    await ctx.tool.hook('execute.before', (event) => guard(event.tool, event.input, directory));
  },
};
