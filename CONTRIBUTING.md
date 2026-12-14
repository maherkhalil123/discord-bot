# Contributing

1. Fork the repository and create a branch (`feat/...` or `fix/...`).
2. Run `npm install` and `npm test`. For local runs, copy `.env.example` to `.dev.vars` and use a **test** bot and server, then `npm run dev`.
3. Keep filters pure (`src/filters.js`) and add a test for every new rule or false positive.
4. Keep every event and command scoped to `ALLOWED_GUILD_ID`.
5. Never include tokens or secrets in commits, issues or logs.
6. Open a pull request describing what changed and how you tested it.
