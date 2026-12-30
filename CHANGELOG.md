# Changelog

All notable changes to ts-dev-stack are documented here.

## [1.23.1] - 2026-12-30

The README documents configuration: where `tsds` looks for commands, the order it uses, the `commands` format and allowed entries, with `.tsdsrc.json` and `package.json` examples.

### Fixed

- A project with both `.tsdsrc.json` and `tsds` settings in package.json now gets the "Conflicting tsds configuration" message instead of a crash.

## [1.23.0] - 2026-12-30

### Added

- Each release pins the exact versions of its default commands. A pinned command is installed, and an older copy installed by ts-dev-stack is replaced.
- `~/.config/tsds/tsdsrc.json` overrides default commands for every project on a machine; a project's own `commands` still win.
- A `commands` entry may name an exact version (`name@1.2.3`). Ranges and tags are rejected.

## [1.22.11] - 2026-12-29

### Fixed

- Importing the ES module build from node -e, node -p or a script piped to Node no longer resolves files and dependencies from the current directory (or crashes); it now behaves as it does from a script file.
