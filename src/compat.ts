import Module from 'module';
import os from 'os';

// `node -e`, `node -p` and stdin scripts define require and __filename as globals, so a typeof check alone
// sends the ESM build down the CJS branch there; only the CJS build has module-scoped bindings that differ from the globals.
const _require = typeof require !== 'undefined' && require !== global.require ? require : Module.createRequire(import.meta.url);

// os.homedir() is missing before Node 2.3; the polyfill is only loaded there
export function homedir(): string {
  return typeof os.homedir === 'function' ? os.homedir() : _require('homedir-polyfill')();
}
