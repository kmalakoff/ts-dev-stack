import fs from 'fs';

export type Commands = Record<string, string | null | undefined>;

export interface CommandLayers {
  defaults: Commands;
  builtinFile: string;
  userFile: string;
  project: Commands;
  projectFile: string;
}

export interface LoadedCommands {
  commands: Commands;
  sources: Record<string, string>;
}

export interface CommandEntry {
  name: string;
  exact: boolean;
}

// https://semver.org/#is-there-a-suggested-regular-expression-regex-to-check-a-semver-string
const EXACT_VERSION = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(-((0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(\.(0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(\+([0-9a-zA-Z-]+(\.[0-9a-zA-Z-]+)*))?$/;

function fileCommands(contents: string): Commands {
  const data = JSON.parse(contents);
  return data && typeof data.commands === 'object' && data.commands ? data.commands : {};
}

// the generated defaults are optional: a missing or unreadable file leaves the layers below it
function builtinCommands(file: string): Commands {
  try {
    return fileCommands(fs.readFileSync(file, 'utf8'));
  } catch (_err) {
    return {};
  }
}

function userCommands(file: string): Commands {
  try {
    return fileCommands(fs.readFileSync(file, 'utf8'));
  } catch (err) {
    const error = err as NodeJS.ErrnoException;
    if (error.code === 'ENOENT') return {};
    throw new Error(`tsds: could not read ${file}: ${error.message}`);
  }
}

/** Merges the command layers per command, the last one winning, and records where each entry came from. */
export default function loadCommands(layers: CommandLayers): LoadedCommands {
  const ordered: [string, Commands][] = [
    ['default commands', layers.defaults],
    [layers.builtinFile, builtinCommands(layers.builtinFile)],
    [layers.userFile, userCommands(layers.userFile)],
    [layers.projectFile, layers.project],
  ];
  const commands: Commands = {};
  const sources: Record<string, string> = {};
  for (let i = 0; i < ordered.length; i++) {
    const source = ordered[i][0];
    const layer = ordered[i][1];
    for (const command in layer) {
      commands[command] = layer[command];
      sources[command] = source;
    }
  }
  return { commands, sources };
}

/** Splits `name` or `name@<exact version>`; any other version form is an error. */
export function parseEntry(command: string, entry: string, source: string): CommandEntry {
  const at = entry.lastIndexOf('@');
  // an '@' that starts a path segment is a scope, not a version
  if (at <= entry.lastIndexOf('/') + 1) return { name: entry, exact: false };
  if (!EXACT_VERSION.test(entry.slice(at + 1))) throw new Error(`tsds: ${command} must name an exact version or none: ${entry} (${source})`);
  return { name: entry.slice(0, at), exact: true };
}
