import assert from 'assert';
import fs from 'fs';
import installModule from 'install-module-linked-compat';
import Module from 'module';
import path from 'path';
import url from 'url';
import { commands } from '../../src/constants.ts';

const _require = typeof require !== 'undefined' ? require : Module.createRequire(import.meta.url);
const __dirname = path.dirname(typeof __filename !== 'undefined' ? __filename : url.fileURLToPath(import.meta.url));
const packageRoot = path.join(__dirname, '..', '..');
const nodeModules = path.join(packageRoot, '.tmp', 'pinned-commands', 'node_modules');
// entries are keyed by exact version, so the cache is reused across runs
const cachePath = path.join(packageRoot, '.cache', 'iml');

const pinned: Record<string, string> = JSON.parse(fs.readFileSync(path.join(packageRoot, 'tsdsrc.json'), 'utf8')).commands;

function installedVersion(name: string): string {
  return JSON.parse(fs.readFileSync(path.join(nodeModules, name, 'package.json'), 'utf8')).version;
}

describe('pinned commands', () => {
  it('pins every default command', () => {
    assert.deepEqual(Object.keys(pinned).sort(), Object.keys(commands).sort());
  });

  Object.keys(pinned).forEach((command) => {
    const entry = pinned[command];
    const at = entry.lastIndexOf('@');
    const name = entry.slice(0, at);
    const version = entry.slice(at + 1);

    it(`installs and loads ${entry}`, (done) => {
      installModule(entry, nodeModules, { exact: true, cachePath }, (err) => {
        if (err) return done(err);
        assert.strictEqual(installedVersion(name), version);
        const mod = _require(path.join(nodeModules, name));
        assert.strictEqual(typeof (mod.default || mod), 'function');
        done();
      });
    });
  });

  it('replaces an older linked version', (done) => {
    const name = 'tsds-validate';
    const entry = pinned.validate;
    const older = `${name}@1.8.0`;
    assert.notStrictEqual(entry, older);
    // removes the current link so the older version is linked first
    const dest = path.join(nodeModules, name);
    if (fs.existsSync(dest)) fs.unlinkSync(dest);
    installModule(older, nodeModules, { exact: true, cachePath }, (err) => {
      if (err) return done(err);
      assert.strictEqual(installedVersion(name), '1.8.0');
      installModule(entry, nodeModules, { exact: true, cachePath }, (err) => {
        if (err) return done(err);
        assert.strictEqual(`${name}@${installedVersion(name)}`, entry);
        done();
      });
    });
  });
});
