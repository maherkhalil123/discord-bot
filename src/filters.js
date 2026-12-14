// Pure functions: no Discord or Cloudflare dependencies, so they are easy to test.

const ZERO_WIDTH = /[\u200B-\u200F\u2060\uFEFF\u00AD]/g;
export const normalize = (text) => text.normalize("NFKC").replace(ZERO_WIDTH, "").toLowerCase();
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function findBannedWord(content, words) {
  const text = normalize(content);
  return words.find((word) =>
    new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegex(normalize(word))}(?![\\p{L}\\p{N}])`, "u").test(text));
}

const SCHEME_URL = /https?:\/\/[^\s<>()\[\]"'`|]+/giu;
const BARE_DOMAIN =
  /(?<![@\p{L}\p{N}.-])(?:[\p{L}\p{N}-]+\.)+(?:com|net|org|gg|io|co|me|ly|xyz|ru|tk|info|biz|app|dev|link|gift|shop|site|online|top|tv|cc|sa|ae|uk)(?![\p{L}\p{N}-])(?:\/[^\s<>()]*)?/giu;

export function toHost(value) {
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    return url.hostname.replace(/^www\./, "").replace(/\.$/, "");
  } catch {
    return null;
  }
}

export function findBlockedLink(content, allowed) {
  const text = content.replace(ZERO_WIDTH, "");
  const links = [
    ...(text.match(SCHEME_URL) || []),
    ...(text.replace(SCHEME_URL, " ").match(BARE_DOMAIN) || []),
  ];
  return links.find((link) => {
    const host = toHost(link);
    return !host || !allowed.some((d) => host === d || host.endsWith(`.${d}`));
  });
}

/** Removes everything that carries no language: links, mentions, custom emojis, timestamps. */
function stripNeutral(content) {
  return content
    .replace(SCHEME_URL, " ")
    .replace(BARE_DOMAIN, " ")
    .replace(/<a?:\w+:\d+>|<\/[^:>]+:\d+>|<(?:@[!&]?|#)\d+>|<t:-?\d+(?::\w)?>/g, " ")
    .replace(/@everyone|@here/g, " ")
    .replace(/[ツシッಠʘᴥωдﾉノ]/g, " "); // common kaomoji faces
}

// Conservative list: only words that are very unlikely to appear in English.
const FOREIGN_WORDS = new Set(
  ("que pero porque estoy está gracias hola bueno bonjour merci je suis avec pourquoi oui " +
   "ich nicht und ist danke bitte não você obrigado então ciao grazie sono perché " +
   "merhaba değil nasılsın teşekkürler saya tidak bisa kamu salam shukran wallah yalla inshallah").split(" "));

export function isNonEnglish(content, allowedWords = []) {
  const allowed = new Set(allowedWords.map(normalize));
  const words = (normalize(stripNeutral(content)).match(/[\p{L}\p{M}']+/gu) || [])
    .filter((w) => !allowed.has(w));
  const letters = words.join("").match(/\p{L}/gu) || [];

  // 1) Non-Latin scripts (Arabic, Cyrillic, CJK...). One stray symbol such as π is fine.
  if (letters.filter((l) => !/\p{Script=Latin}/u.test(l)).length >= 2) return true;

  // 2) Latin-script languages: heuristic, needs at least two clear hits.
  const hits = words.filter((w) => FOREIGN_WORDS.has(w)).length;
  return hits >= 2 && hits / words.length >= 0.3;
}

export function checkMessage(content, settings, channelId) {
  if (findBlockedLink(content, settings.allowedDomains)) return "links from that domain are not allowed";
  if (findBannedWord(content, settings.bannedWords)) return "that word is not allowed here";
  if (settings.englishOnly && !settings.exemptChannels.includes(channelId) &&
      isNonEnglish(content, settings.allowedWords)) return "please write in English";
  return null;
}
