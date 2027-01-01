// An apply_patch body as one Write or Edit call per file it names, so each file is checked.
const PATCH_FILE = /^\s*\*\*\* (Add File|Update File|Delete File|Move to): (.+?)\s*$/gm;

export function patchCalls(patch, cwd) {
  const files = [...String(patch).matchAll(PATCH_FILE)];
  if (!files.length) throw new Error('No file could be read from this patch.');
  return files.map(([, kind, file_path]) => ({
    tool_name: kind === 'Add File' || kind === 'Move to' ? 'Write' : 'Edit',
    tool_input: { file_path },
    cwd,
  }));
}
