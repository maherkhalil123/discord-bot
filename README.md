# Discord Moderation & Welcome Bot

A dependency-free Discord bot for Cloudflare Workers, scoped to a single server.

- Banned word filter and link blocking with a domain allowlist
- English-only filter
- Welcome messages with `{user}`, `{server}`, `{memberCount}`
- Guild-scoped slash commands: `/badword`, `/domain`, `/english`, `/welcome`

## How it works
A Durable Object holds the Discord Gateway connection (messages, joins). The Worker serves slash commands at `/interactions`. A 30s alarm and a 1-minute cron restore the connection, and it is resumed every 14 minutes.

## Setup
1. **Discord Developer Portal**: create an app. Under *Bot*, enable **Server Members Intent** and **Message Content Intent**, then copy the token. Copy the Application ID and Public Key from *General Information*.
2. **Invite the bot** (replace `APP_ID`):
   `https://discord.com/oauth2/authorize?client_id=APP_ID&scope=bot+applications.commands&permissions=274877983744`
3. **Install** (Node 22+):
   ```bash
   npm install
   cp .env.example .env   # fill in the values
   npm test
   ```
4. **Deploy**:
   ```bash
   npx wrangler login
   npx wrangler secret put DISCORD_TOKEN
   npx wrangler secret put DISCORD_PUBLIC_KEY
   npm run deploy
   ```
5. In the portal set **Interactions Endpoint URL** to `https://<your-worker>.workers.dev/interactions`.
6. `npm run register`
7. Wait about a minute, then open the Worker URL. It should show `"connected": true`.

## Configuration
Set these in `wrangler.jsonc` under `vars`:

| Variable | Purpose |
|---|---|
| `ALLOWED_GUILD_ID` | Only server the bot acts in |
| `WELCOME_CHANNEL_ID` | Welcome channel |
| `WELCOME_MESSAGE` | Default welcome text |
| `BANNED_WORDS`, `ALLOWED_DOMAINS` | Comma-separated initial lists |
| `ENGLISH_ONLY` | `true` / `false` |
| `EXEMPT_ROLE_IDS` | Roles that skip moderation |

Once any slash command is used, the settings are saved in the Durable Object and override these defaults for lists, English-only and welcome text.

## Limitations
- Non-Latin scripts are detected reliably. Latin-script languages (French, Spanish, Arabizi...) use a conservative heuristic, so some messages will pass.
- Bare domains are detected for common TLDs only; `http(s)://` links are always checked.
- The Gateway keeps the Durable Object running all day. One object fits within the Free plan's daily duration allowance at the time of writing; check current limits and your other usage.

## Security
Never commit tokens. If one is exposed, reset it immediately in the Developer Portal.

## License
MIT
