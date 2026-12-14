import { COMMANDS } from "../src/commands.js";
import { guildId } from "../src/config.js";
import { api } from "../src/discord.js";

const env = process.env;
if (!env.DISCORD_TOKEN || !env.DISCORD_APPLICATION_ID) {
  console.error("Set DISCORD_TOKEN and DISCORD_APPLICATION_ID in .env");
  process.exit(1);
}
const result = await api(env, "PUT",
  `/applications/${env.DISCORD_APPLICATION_ID}/guilds/${guildId(env)}/commands`, COMMANDS);
console.log(`Registered ${result.length} guild commands.`);
