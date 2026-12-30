import fs from 'fs';
import getopts from 'getopts-compat';
import Module from 'module';
import path from 'path';
import type { CommandCallback, CommandOptions, Config } from 'tsds-lib';
import url from 'url';
import { homedir } from './compat.ts';
import * as constants from './constants.ts';
import loadCommands, { type CommandEntry, type LoadedCommands, parseEntry } from './load-commands.ts';

// `node -e`, `node -p` and stdin scripts define require and __filename as globals, so a typeof check alone
// sends the ESM build down the CJS branch there; only the CJS build has module-scoped bindings that differ from the globals.
const _require = typeof require !== 'undefined' && require !== global.require ? require : Module.createRequire(import.meta.url);
const _dirname = path.dirname(typeof __filename !== 'undefined' && __filename !== global.__filename ? __filename : url.fileURLToPath(import.meta.url));
const nodeModules = path.join(_dirname, '..', '..', 'node_modules');
const builtinFile = path.join(_dirname, '..', '..', 'tsdsrc.json');

function projectSource(cwd: string): string {
  const rcFile = path.join(cwd, '.tsdsrc.json');
  return fs.existsSync(rcFile) ? rcFile : path.join(cwd, 'package.json');
}

function run(specifier: string, args: string[], options: CommandOptions, callback: CommandCallback) {
  try {
    const mod = _require(specifier);
    const fn = mod.default || mod;
    fn(args, options, callback);
  } catch (err) {
    return callback(err instanceof Error ? err : new Error(String(err)));
  }
}

export default function runCommand(name: string, args: string[], options: CommandOptions, callback: CommandCallback): void {
  // deferred: tsds-lib's whole tree is only needed to read project config for a real command
  const loadConfig = _require('tsds-lib').loadConfig;
  const provided = !!options.config;
  let config: Config;
  try {
    config = loadConfig(options);
  } catch (err) {
    return callback(err as Error);
  }
  let loaded: LoadedCommands;
  try {
    loaded = loadCommands({
      defaults: constants.commands,
      builtinFile,
      userFile: path.join(homedir(), '.config', 'tsds', 'tsdsrc.json'),
      project: (config || {}).commands || {},
      projectFile: provided ? 'options.config' : projectSource((options.cwd as string) || process.cwd()),
    });
  } catch (err) {
    return callback(err as Error);
  }
  const command = loaded.commands[name];
  // Check if command is explicitly disabled (null) vs not found
  if (command === null) return callback(new Error(`Command disabled: ${name}`));
  if (!command) return callback(new Error(`Unrecognized command: ${name} ${args.join(' ')}`));
  const { _, ...opts } = getopts(args, { stopEarly: true, alias: { 'dry-run': 'dr' }, boolean: ['dry-run'] });
  if (opts['dry-run']) return callback();
  const cwd: string = (options.cwd as string) || process.cwd();
  const runOptions = { ...options, cwd, stdio: 'inherit' } as CommandOptions;
  let entry: CommandEntry;
  try {
    entry = parseEntry(name, command, loaded.sources[name]);
  } catch (err) {
    return callback(err as Error);
  }
  if (entry.exact) {
    // deferred: install-module-linked-compat is only needed to install
    const installModule = _require('install-module-linked-compat');
    // a link already at this version is kept without network access; another version's link is replaced
    installModule(command, nodeModules, { exact: true }, (err?: Error | null) => {
      err ? callback(err) : run(entry.name, args, runOptions, callback);
    });
    return;
  }
  try {
    // deferred: resolve is only needed for this existence check, not for the --dry-run path above
    const resolveSync = _require('resolve').sync;
    resolveSync(path.join(command, 'package.json'), { basedir: _dirname }); // pass basedir because internally resolveSync doesn't properly handle file://basedir on esm
    return run(command, args, runOptions, callback);
  } catch (_err) {
    // deferred: install-module-linked-compat is only needed on this install-fallback path
    const installModule = _require('install-module-linked-compat');
    installModule(command, nodeModules, (err?: Error | null) => {
      console.log(`Module missing: ${command}. ${err ? `Failed install: ${err.message}` : 'Installed'}`);
      err ? callback(err) : run(command, args, runOptions, callback);
    });
  }
}
