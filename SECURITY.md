# Security

## Reporting a vulnerability

Please use **Security > Report a vulnerability** on this repository to open a private report. Do not open a public issue for security problems. Include the version, the steps to reproduce and the impact you see.

Only the latest release receives fixes.

## Design

- The tool is a static page. It has no server component, account, cookie or storage.
- A Content Security Policy limits scripts, styles, fonts and connections to the page origin.
- Parsers treat every file as hostile: lengths and offsets are checked, and damaged headers are part of the tests.
- CSV cells that could start a formula are defused.
