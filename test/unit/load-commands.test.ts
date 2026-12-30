import assert from 'assert';
import fs from 'fs';
import path from 'path';
import url from 'url';
import loadCommands, { type Commands, parseEntry } from '../../src/load-commands.ts';
import runCommand from '../../src/run-command.ts';

const __dirname = path.dirname(typeof __filename !== 'undefined' ? __filename : url.fileURLToPath(import.meta.url));
const tmpPath = path.join(__dirname, '..', '..', '.tmp', 'load-commands');
const builtinFile = path.join(tmpPath, 'builtin.json');
const userFile = path.join(tmpPath, 'user.json');
const missingFile = path.join(tmpPath, 'missing.json');

function load(project: Commands, files?: { builtinFile?: string; userFile?: string }) {
  return loadCommands({
    defaults: { a: 'a-default', b: 'b-default', c: 'c-default', d: 'd-default' },
    builtinFile,
    userFile,
    project,
    projectFile: 'project-file',
    ...files,
  });
}

function write(file: string, contents: string) {
  fs.writeFileSync(file, contents);
}

describe('loadCommands', () => {
  before(() => {
    if (!fs.existsSync(path.dirname(tmpPath))) fs.mkdirSync(path.dirname(tmpPath));
    if (!fs.existsSync(tmpPath)) fs.mkdirSync(tmpPath);
  });
  beforeEach(() => {
    write(builtinFile, JSON.stringify({ commands: { b: 'b-builtin@1.0.0', c: 'c-builtin@1.0.0', d: 'd-builtin@1.0.0' } }));
    write(userFile, JSON.stringify({ commands: { c: 'c-user', d: 'd-user' }, source: 'ignored' }));
  });

  it('takes each command from the most specific layer', () => {
    const { commands, sources } = load({ d: 'd-project' });
    assert.deepEqual(commands, { a: 'a-default', b: 'b-builtin@1.0.0', c: 'c-user', d: 'd-project' });
    assert.deepEqual(sources, { a: 'default commands', b: builtinFile, c: userFile, d: 'project-file' });
  });

  it('keeps null from any layer', () => {
    write(userFile, JSON.stringify({ commands: { b: null } }));
    const { commands } = load({ c: null });
    assert.strictEqual(commands.b, null);
    assert.strictEqual(commands.c, null);
  });

  it('skips missing files', () => {
    const { commands } = load({}, { builtinFile: missingFile, userFile: missingFile });
    assert.deepEqual(commands, { a: 'a-default', b: 'b-default', c: 'c-default', d: 'd-default' });
  });

  it('skips an invalid builtin file', () => {
    write(builtinFile, '{');
    assert.strictEqual(load({}).commands.b, 'b-default');
  });

  it('skips a file without commands', () => {
    write(userFile, 'null');
    assert.strictEqual(load({}).commands.c, 'c-builtin@1.0.0');
  });

  it('errors on invalid user JSON, naming the file', () => {
    write(userFile, '{');
    assert.throws(
      () => load({}),
      (err: Error) => err.message.indexOf(userFile) >= 0
    );
  });
});

describe('parseEntry', () => {
  it('reads an exact version', () => {
    assert.deepEqual(parseEntry('build', 'tsds-build@1.2.3', 'file'), { name: 'tsds-build', exact: true });
    assert.deepEqual(parseEntry('build', '@scope/build@1.2.3-rc.1+meta', 'file'), { name: '@scope/build', exact: true });
  });

  it('reads a bare name', () => {
    assert.deepEqual(parseEntry('build', 'tsds-build', 'file'), { name: 'tsds-build', exact: false });
    assert.deepEqual(parseEntry('build', '@scope/build', 'file'), { name: '@scope/build', exact: false });
  });

  it('rejects any other version form, naming the source', () => {
    const entries = ['tsds-build@^1.2.3', 'tsds-build@latest', 'tsds-build@1.2', 'tsds-build@', '@scope/build@~1.0.0'];
    for (let i = 0; i < entries.length; i++) {
      assert.throws(
        () => parseEntry('build', entries[i], 'the-file'),
        (err: Error) => err.message === `tsds: build must name an exact version or none: ${entries[i]} (the-file)`
      );
    }
  });

  it('is reported by runCommand', (done) => {
    runCommand('build', [], { config: { commands: { build: 'tsds-build@^1.0.0' } } }, (err) => {
      assert.ok(err);
      assert.strictEqual(err.message, 'tsds: build must name an exact version or none: tsds-build@^1.0.0 (options.config)');
      done();
    });
  });
});
