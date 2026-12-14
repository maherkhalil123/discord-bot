import { guildId } from "./config.js";

const hex = (s) => Uint8Array.from(s.match(/.{2}/g) ?? [], (b) => parseInt(b, 16));
const reply = (content) =>
  Response.json({ type: 4, data: { content, flags: 64, allowed_mentions: { parse: [] } } });

async function verify(request, body, publicKey) {
  const signature = request.headers.get("x-signature-ed25519");
  const timestamp = request.headers.get("x-signature-timestamp");
  if (!signature || !timestamp || !publicKey) return false;
  try {
    const key = await crypto.subtle.importKey("raw", hex(publicKey), { name: "Ed25519" }, false, ["verify"]);
    return await crypto.subtle.verify("Ed25519", key, hex(signature), new TextEncoder().encode(timestamp + body));
  } catch {
    return false;
  }
}

export async function handleInteraction(request, env, gateway) {
  const body = await request.text();
  if (!(await verify(request, body, env.DISCORD_PUBLIC_KEY))) {
    return new Response("Bad signature", { status: 401 });
  }
  const interaction = JSON.parse(body);
  if (interaction.type === 1) return Response.json({ type: 1 }); // PING
  if (interaction.type !== 2) return new Response("Unsupported", { status: 400 });
  if (interaction.guild_id !== guildId(env)) return reply("This bot is not available in this server.");

  const permissions = BigInt(interaction.member?.permissions ?? "0");
  if ((permissions & (8n | 32n)) === 0n) return reply("You need the Manage Server permission.");

  await gateway.ensure();
  return reply(await gateway.command(interaction));
}
