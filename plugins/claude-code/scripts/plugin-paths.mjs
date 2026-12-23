// Where the plugin keeps its data. Pure, so it is tested (`plugin-paths.test.mjs`).

import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CACHED_PLUGIN = /^(.*)[\\/]cache[\\/]([^\\/]+)[\\/]([^\\/]+)[\\/][^\\/]+[\\/]?$/;

/**
 * A skill's shell doesn't get `CLAUDE_PLUGIN_DATA`, but Claude Code substitutes it in the skill's text, so the skills
 * pass the folder as an argument. Works for every kind of install, plugins synced from claude.ai included.
 * An argument that is empty or was left unsubstituted is ignored.
 */
export function useDataDirArgument(argument, env = process.env) {
  if (!env.CLAUDE_PLUGIN_DATA && argument && !argument.includes('${')) {
    env.CLAUDE_PLUGIN_DATA = argument;
  }
}

/**
 * Hooks and skills must agree on the folder (the pause flag, the saved den). Without `CLAUDE_PLUGIN_DATA` (a script
 * run by hand) it is derived the way Claude Code lays out plugins from marketplaces:
 * `…/plugins/cache/<marketplace>/<plugin>/<version>` → `…/plugins/data/<plugin>-<marketplace>`.
 */
export function pluginDataDir(pluginRoot, env = process.env) {
  if (env.CLAUDE_PLUGIN_DATA) {
    return env.CLAUDE_PLUGIN_DATA;
  }
  const match = CACHED_PLUGIN.exec(pluginRoot);
  if (match) {
    const [, pluginsDir, marketplace, plugin] = match;
    return join(pluginsDir, 'data', `${plugin}-${marketplace}`);
  }
  return join(tmpdir(), 'agent-den');
}
