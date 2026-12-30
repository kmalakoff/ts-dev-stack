// Writes tsdsrc.json, the release's pinned default commands: the newest version of each at the time it runs.
import fs from 'fs';
import { resolveSpecifier } from 'install-module-linked-compat';
import path from 'path';
import url from 'url';
import { commands } from '../src/constants.ts';

const file = path.join(path.dirname(url.fileURLToPath(import.meta.url)), '..', 'tsdsrc.json');
const names = Object.keys(commands) as (keyof typeof commands)[];
const specifiers = await Promise.all(names.map((name) => resolveSpecifier(commands[name])));

const pinned: Record<string, string> = {};
for (let i = 0; i < names.length; i++) pinned[names[i]] = specifiers[i];

const tempFile = `${file}.${process.pid}.tmp`;
fs.writeFileSync(tempFile, `${JSON.stringify({ commands: pinned }, null, 2)}\n`);
fs.renameSync(tempFile, file);
