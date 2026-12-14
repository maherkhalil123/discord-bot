// ===== Default values =====
const DEFAULTS = {
  guildId: "1565676951073722440",
  welcomeChannelId: "1565676951899869206",
  welcomeMessage: "Welcome {user} to **{server}**! You are member #{memberCount}.",
};

export const DEFAULT_WELCOME = DEFAULTS.welcomeMessage;

// ===== IDs =====
export function guildId(env) {
  return env.ALLOWED_GUILD_ID || DEFAULTS.guildId;
}

export function welcomeChannelId(env) {
  return env.WELCOME_CHANNEL_ID || DEFAULTS.welcomeChannelId;
}

// ===== Turns "a, B, c" into ["a", "b", "c"] =====
export function list(value = "") {
  const items = [];
  for (const part of value.split(",")) {
    const item = part.trim().toLowerCase();
    if (item) items.push(item);
  }
  return items;
}

// ===== Initial settings (slash commands can change them later) =====
export function defaultSettings(env) {
  const { BANNED_WORDS, ALLOWED_DOMAINS, ENGLISH_ONLY, WELCOME_MESSAGE } = env;

  return {
    // Moderation
    bannedWords: list(BANNED_WORDS),
    allowedDomains: list(ALLOWED_DOMAINS),

    // English-only rule
    englishOnly: ENGLISH_ONLY !== "false",
    exemptChannels: [],
    allowedWords: [],

    // Welcome
    welcomeMessage: WELCOME_MESSAGE || DEFAULT_WELCOME,
  };
}
