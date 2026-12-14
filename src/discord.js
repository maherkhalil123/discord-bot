const API = "https://discord.com/api/v10";

export async function api(env, method, path, body, retry = true) {
  const res = await fetch(API + path, {
    method,
    headers: {
      Authorization: `Bot ${env.DISCORD_TOKEN}`,
      "Content-Type": "application/json",
      "User-Agent": "DiscordBot (https://github.com, 1.0.0)",
    },
    body: body && JSON.stringify(body),
  });
  if (res.status === 429 && retry) {
    const { retry_after = 1 } = await res.json().catch(() => ({}));
    await new Promise((r) => setTimeout(r, retry_after * 1000));
    return api(env, method, path, body, false);
  }
  if (!res.ok) throw new Error(`Discord ${method} ${path}: ${res.status}`);
  return res.status === 204 ? null : res.json();
}

/** Only the listed user can be pinged, never @everyone or roles. */
export const sendMessage = (env, channelId, content, userId) =>
  api(env, "POST", `/channels/${channelId}/messages`, {
    content: content.slice(0, 2000),
    allowed_mentions: { parse: [], users: userId ? [userId] : [] },
  });
