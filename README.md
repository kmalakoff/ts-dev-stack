# ts-dev-stack

Opinionated build, test, format, documentation, versioning, and publishing
commands for TypeScript libraries. Use it when you want one `tsds` CLI to run a
consistent library toolchain.

## Install

Install the CLI and its shared TypeScript and Biome presets:

```bash
npm install --save-dev ts-dev-stack tsds-config
```

Extend the TypeScript preset in `tsconfig.json`:

```json
{
  "extends": "tsds-config/tsconfig.json"
}
```

## Use

Add the commands your project needs to `package.json`:

```json
{
  "scripts": {
    "build": "tsds build",
    "format": "tsds format",
    "test": "tsds test:node --no-timeouts"
  }
}
```

Then run them through npm:

```bash
npm run build
npm test
```

The CLI also provides `coverage`, `docs`, `install`, `link`, `publish`,
`test:browser`, `unlink`, `validate`, and `version`. Run `npx tsds --help` for
the current command list. Command packages are installed on first use when they
are not already available, so the first run may access the npm registry.

## Configuration

`tsds` looks up each command in three places and uses the first one that names it:

1. The project: `.tsdsrc.json` in the project folder, or the `tsds` field in `package.json`. Use one or the other, not both.
2. The user: `~/.config/tsds/tsdsrc.json`, which applies to every project on the machine.
3. The release: each ts-dev-stack release pins the exact version of every default command.

The project and user files use the same `commands` format:

```json
{
  "commands": {
    "validate": "tsds-validate@1.8.1",
    "docs": null
  }
}
```

An entry is one of:

- a package name, installed on first use and kept;
- a package name with an exact version, installed and replaced if a different version is installed;
- `null`, which disables the command.

A range or tag such as `tsds-validate@^1.8.0` or `@latest` is an error that names the file it came from. A different package name replaces the command.

In `package.json`, the same settings go under the `tsds` field. `source`, the
entry file to build, is required:

```json
{
  "source": "src/index.ts",
  "tsds": {
    "commands": {
      "docs": null
    }
  }
}
```

For other builds, such as a bundled browser build, see
[parser-multipart](https://github.com/kmalakoff/parser-multipart).
