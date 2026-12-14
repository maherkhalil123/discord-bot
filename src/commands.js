import { DEFAULT_WELCOME } from "./config.js";
import { toHost, normalize } from "./filters.js";

const sub = (name, description, options = []) => ({ type: 1, name, description, options });
const str = (description) => [{ type: 3, name: "value", description, required: true, max_length: 1500 }];
const command = (name, description, options) => ({
  name, description, options,
  default_member_permissions: "32", // Manage Server
  contexts: [0],
});

export const COMMANDS = [
  command("badword", "Manage banned words", [
    sub("add", "Ban a word or phrase", str("Word or phrase")),
    sub("remove", "Unban a word", str("Word or phrase")),
    sub("list", "Show banned words"),
  ]),
  command("domain", "Manage the link allowlist", [
    sub("add", "Allow a domain", str("example.com")),
    sub("remove", "Remove a domain", str("example.com")),
    sub("list", "Show allowed domains"),
  ]),
  command("english", "Manage the English-only rule", [
    sub("on", "Enable the rule"),
    sub("off", "Disable the rule"),
    sub("status", "Show current rules"),
    sub("exempt", "Toggle the exemption for this channel"),
    sub("allow-word", "Toggle an ignored word (names, slang)", str("Word")),
  ]),
  command("welcome", "Manage the welcome message", [
    sub("set", "Placeholders: {user} {server} {memberCount}", str("Message")),
    sub("preview", "Preview the message"),
    sub("reset", "Restore the default message"),
  ]),
];

const toggle = (items, value) =>
  items.includes(value) ? items.filter((i) => i !== value) : [...items, value];
const show = (items) => items.join(", ").slice(0, 1800) || "(empty)";

/** Mutates settings and returns the reply text. */
export function runCommand(interaction, settings, render) {
  const { name, options } = interaction.data;
  const action = options[0].name;
  const value = options[0].options?.[0]?.value?.trim() ?? "";

  if (name === "badword" || name === "domain") {
    const key = name === "badword" ? "bannedWords" : "allowedDomains";
    if (action === "list") return show(settings[key]);
    const item = name === "badword" ? normalize(value) : toHost(value);
    if (!item || (name === "domain" && !item.includes("."))) return "Invalid value.";
    settings[key] = settings[key].filter((i) => i !== item);
    if (action === "add") settings[key].push(item);
    return `${action === "add" ? "Added" : "Removed"}: ${item}`;
  }

  if (name === "english") {
    if (action === "on" || action === "off") settings.englishOnly = action === "on";
    if (action === "exempt") settings.exemptChannels = toggle(settings.exemptChannels, interaction.channel_id);
    if (action === "allow-word") settings.allowedWords = toggle(settings.allowedWords, normalize(value));
    return `English-only: ${settings.englishOnly ? "on" : "off"}\n` +
      `Exempt channels: ${show(settings.exemptChannels.map((id) => `<#${id}>`))}\n` +
      `Ignored words: ${show(settings.allowedWords)}`;
  }

  if (action === "set") settings.welcomeMessage = value;
  if (action === "reset") settings.welcomeMessage = DEFAULT_WELCOME;
  return render(settings.welcomeMessage).slice(0, 2000);
}
