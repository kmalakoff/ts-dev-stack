# Changelog

All notable changes to ts-dev-stack are documented here.

## [1.22.11] - 2026-12-29

### Fixed

- Importing the ES module build from node -e, node -p or a script piped to Node no longer resolves files and dependencies from the current directory (or crashes); it now behaves as it does from a script file.
