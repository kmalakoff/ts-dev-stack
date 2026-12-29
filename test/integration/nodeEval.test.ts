import assert from 'assert';
import spawn from 'cross-spawn-cb';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { runCommand } from 'ts-dev-stack';
import url from 'url';

// `node -e` defines require and __filename as globals, which a dual build must not mistake for its own CJS module scope
const __dirname = path.dirname(typeof __filename !== 'undefined' ? __filename : url.fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..', '..');
const fixturesPath = path.join(__dirname, '..', 'fixtures');
const [nodeMajor, nodeMinor] = process.versions.node.split('.').map(Number);
const canImportESM = nodeMajor > 13 || (nodeMajor === 13 && nodeMinor >= 2) || (nodeMajor === 12 && nodeMinor >= 17);
// runCommand reports an unrecognized command through its callback, after loading tsds-lib, so the message is the same in every module format
const printError = `function (run) { run('nonexistent', [], { cwd: ${JSON.stringify(fixturesPath)} }, function (err) { console.log(err && err.message); }); }`;

function evalScript(script: string, cwd: string, callback: (err?: Error) => void, cleanup?: () => void) {
  runCommand('nonexistent', [], { cwd: fixturesPath }, (expectedErr) => {
    spawn(process.execPath, ['-e', script], { cwd, encoding: 'utf8' }, (err, res) => {
      try {
        if (err) return callback(new Error(`${err.message}\n${(err as { stderr?: string }).stderr || ''}`));
        assert.equal(String(res?.stdout).trim(), String(expectedErr?.message).trim());
        callback();
      } finally {
        if (cleanup) cleanup();
      }
    });
  });
}

describe('node -e', () => {
  it('cjs build by name', (done) => {
    evalScript(`(${printError})(require('ts-dev-stack').runCommand)`, root, done);
  });

  if (!canImportESM) return;

  it('esm build by name', (done) => {
    evalScript(`import('ts-dev-stack').then(function (m) { (${printError})(m.runCommand); })`, root, done);
  });

  it('esm build from a directory with no node_modules above it', (done) => {
    // the eval's global require resolves from the cwd, so the cwd must be outside this repository
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'ts-dev-stack-'));
    const specifier = url.pathToFileURL(path.join(root, 'dist', 'esm', 'index.js')).href;
    evalScript(`import(${JSON.stringify(specifier)}).then(function (m) { (${printError})(m.runCommand); })`, cwd, done, () => {
      fs.rmdirSync(cwd);
    });
  });
});
