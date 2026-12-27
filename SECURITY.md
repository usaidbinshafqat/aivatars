# Security Policy

## Supported Versions

Security updates are provided for the latest release on the `main` branch.

| Version | Supported |
| ------- | --------- |
| 0.1.x   | Yes       |

## Reporting a Vulnerability

Please **do not** report security vulnerabilities through public GitHub issues, pull requests, or discussions.

Instead, report them privately using GitHub's Private Vulnerability Reporting:

https://github.com/usaidbinshafqat/aivatars/security/advisories/new

When reporting, please include:

- A description of the vulnerability and its potential impact.
- Steps to reproduce or a minimal proof of concept (such as a character/item JSON spec or HTML snippet).
- Affected versions and environment details (browser, Node.js version, or native platform wrapper).

We aim to acknowledge reports within 72 hours and provide an initial assessment or remediation plan as soon as possible. Please allow time for a fix to be released before any public disclosure.

## Scope Notes

- **Untrusted character, pack, and item JSON**: Specs rendered by `<ai-avatar>`, `dist/player.html`, or the native WebView wrappers should be treated as untrusted input—XSS, script injection, prototype pollution, or denial-of-service issues via crafted specs are in scope.
- **CLI `--ask` flag**: `aivatars pack --ask "<command>"` intentionally executes a user-supplied shell command locally; do not pass untrusted input to `--ask`.
