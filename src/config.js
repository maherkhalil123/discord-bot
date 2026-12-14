export const guildId = (env) => env.ALLOWED_GUILD_ID || "1565676951073722440";
export const welcomeChannelId = (env) => env.WELCOME_CHANNEL_ID || "1565676951899869206";

export const DEFAULT_WELCOME = "Welcome {user} to **{server}**! You are member #{memberCount}.";

export const list = (value) =>
  (value || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);

/** Initial settings. Slash command changes are stored in the Durable Object. */
export const defaultSettings = (env) => ({
  bannedWords: list(env.BANNED_WORDS),
  allowedDomains: list(env.ALLOWED_DOMAINS),
  englishOnly: env.ENGLISH_ONLY !== "false",
  exemptChannels: [],
  allowedWords: [],
  welcomeMessage: env.WELCOME_MESSAGE || DEFAULT_WELCOME,
});
