# Contributing

Characters, materials, poses, fixes and device reports are all welcome.

- **A character:** add its JSON to `characters/`, or a crew to `packs/`. Run `node bin/cli.js validate your-file.json`, and put a screenshot in the pull request.
- **A material or pose:** they live in `src/surfaces.js` and `src/states.js`. The prompt picks up new names by itself. Run `npm run build` so AGENTS.md matches.
- **Speaking mode:** planned but not built. Start from [docs/speaking.md](docs/speaking.md).
- **A native wrapper:** say which device and system version you tried, and what happened.
- **A character that came out wrong:** open an issue with the idea, the model and the JSON it wrote.

Before you open a pull request: `npm run build && npm test`.
