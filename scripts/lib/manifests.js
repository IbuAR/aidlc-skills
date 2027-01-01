// The plugin manifests, listed once. A leaf module: it imports nothing.

/** plugin.json is the source of truth; the others are kept in sync with it. */
export const SOURCE = 'plugin.json';
export const VERSION_FILES = [SOURCE, '.claude-plugin/plugin.json', '.codex-plugin/plugin.json', '.cursor-plugin/plugin.json', '.antigravity-plugin/plugin.json'];

/** Every manifest the validators read: the version files plus the catalog and the hooks. */
export const MANIFESTS = [...VERSION_FILES, '.claude-plugin/marketplace.json', 'hooks/hooks.json', 'hooks/codex.json', 'hooks/copilot.json', 'hooks/cursor.json', 'hooks.json'];
