import { DurableObject } from "cloudflare:workers";
import { defaultSettings, guildId, welcomeChannelId, list } from "./config.js";
import { api, sendMessage } from "./discord.js";
import { checkMessage } from "./filters.js";
import { runCommand } from "./commands.js";

// GUILDS | GUILD_MEMBERS | GUILD_MESSAGES | MESSAGE_CONTENT
const INTENTS = (1 << 0) | (1 << 1) | (1 << 9) | (1 << 15);
const FATAL_CODES = [4004, 4010, 4011, 4012, 4013, 4014];
// An outbound socket only keeps a Durable Object alive for 15 minutes, so rotate earlier.
const ROTATE_MS = 14 * 60 * 1000;
const WATCHDOG_MS = 30 * 1000;

export class DiscordGateway extends DurableObject {
  ws = null;
  session = null; // { id, url, seq }
  connecting = false;
  acked = true;

  async ensure() {
    await this.ctx.storage.setAlarm(Date.now() + WATCHDOG_MS);
    if (this.ws && Date.now() - this.connectedAt < ROTATE_MS) return;
    if (this.ws) this.disconnect();
    await this.connect();
  }

  alarm() {
    return this.ensure();
  }

  async status() {
    return { connected: Boolean(this.ws), lastError: (await this.ctx.storage.get("fatal")) ?? null };
  }

  async connect() {
    if (this.connecting || this.ws || !this.env.DISCORD_TOKEN) return;
    this.connecting = true;
    try {
      const fatal = await this.ctx.storage.get("fatal");
      if (fatal && Date.now() - fatal.at < 60 * 60 * 1000) return; // don't hammer Discord
      this.session ??= (await this.ctx.storage.get("session")) ?? null;

      const base = (this.session?.url ?? "wss://gateway.discord.gg").replace("wss://", "https://");
      const res = await fetch(`${base}/?v=10&encoding=json`, { headers: { Upgrade: "websocket" } });
      const ws = res.webSocket;
      if (!ws) throw new Error(`Gateway upgrade failed: ${res.status}`);
      ws.accept();
      this.ws = ws;
      this.connectedAt = Date.now();
      this.acked = true;

      ws.addEventListener("message", (event) => {
        if (ws !== this.ws) return;
        this.onPayload(JSON.parse(event.data)).catch((err) => console.error(err));
      });
      ws.addEventListener("close", (event) => {
        if (ws !== this.ws) return;
        this.disconnect();
        console.warn("Gateway closed", event.code);
        if (event.code === 4007 || event.code === 4009) { // session can't be resumed
          this.session = null;
          this.ctx.storage.delete("session");
        }
        if (FATAL_CODES.includes(event.code)) {
          this.ctx.storage.put("fatal", { code: event.code, at: Date.now() });
        } // otherwise the alarm reconnects
      });
    } catch (err) {
      console.error(err);
    } finally {
      this.connecting = false;
    }
  }

  /** Close code 4000 keeps the session resumable. */
  disconnect() {
    clearTimeout(this.firstBeat);
    clearInterval(this.beat);
    const ws = this.ws;
    this.ws = null;
    try { ws?.close(4000, "reconnect"); } catch {}
  }

  send(op, d) {
    this.ws?.send(JSON.stringify({ op, d }));
  }

  heartbeat() {
    if (!this.acked) { // zombie connection
      this.disconnect();
      return this.connect();
    }
    this.acked = false;
    this.send(1, this.session?.seq ?? null);
    return this.saveSession();
  }

  async saveSession() {
    if (this.session) await this.ctx.storage.put("session", this.session);
  }

  async onPayload({ op, d, s, t }) {
    if (s && this.session) this.session.seq = s;

    if (op === 10) { // HELLO
      this.firstBeat = setTimeout(() => {
        this.heartbeat();
        this.beat = setInterval(() => this.heartbeat(), d.heartbeat_interval);
      }, d.heartbeat_interval * Math.random());
      const token = this.env.DISCORD_TOKEN;
      if (this.session?.id) {
        this.send(6, { token, session_id: this.session.id, seq: this.session.seq });
      } else {
        this.send(2, { token, intents: INTENTS, properties: { os: "linux", browser: "worker", device: "worker" } });
      }
    } else if (op === 11) {
      this.acked = true;
    } else if (op === 1) {
      this.send(1, this.session?.seq ?? null);
    } else if (op === 7) {
      this.disconnect();
      await this.connect();
    } else if (op === 9) { // invalid session
      if (!d) {
        this.session = null;
        await this.ctx.storage.delete("session");
      }
      this.disconnect(); // the alarm reconnects
    } else if (op === 0) {
      await this.onDispatch(t, d, s);
    }
  }

  async onDispatch(type, data, seq) {
    if (type === "READY") {
      this.session = { id: data.session_id, url: data.resume_gateway_url, seq };
      await this.ctx.storage.delete("fatal");
      return this.saveSession();
    }
    // Strict scoping: every other event must belong to the allowed guild.
    const eventGuild = type === "GUILD_CREATE" ? data.id : data.guild_id;
    if (eventGuild !== guildId(this.env)) return;

    if (type === "GUILD_CREATE") {
      await this.ctx.storage.put("guild", { name: data.name, count: data.member_count });
    } else if (type === "GUILD_MEMBER_ADD") {
      await this.welcome(data);
    } else if (type === "GUILD_MEMBER_REMOVE") {
      const guild = await this.ctx.storage.get("guild");
      if (guild) await this.ctx.storage.put("guild", { ...guild, count: guild.count - 1 });
    } else if (type === "MESSAGE_CREATE" || type === "MESSAGE_UPDATE") {
      await this.moderate(data);
    }
  }

  async settings() {
    return { ...defaultSettings(this.env), ...(await this.ctx.storage.get("settings")) };
  }

  async welcome({ user }) {
    await this.saveSession(); // avoid a duplicate welcome if events are replayed
    const guild = (await this.ctx.storage.get("guild")) ?? { name: "the server", count: 0 };
    guild.count += 1;
    await this.ctx.storage.put("guild", guild);
    if (user.bot) return;
    const { welcomeMessage } = await this.settings();
    await sendMessage(this.env, welcomeChannelId(this.env), this.render(welcomeMessage, user.id, guild), user.id);
  }

  render(template, userId, guild) {
    const values = { user: `<@${userId}>`, server: guild.name, memberCount: guild.count };
    return template.replace(/\{(user|server|memberCount)\}/g, (_, key) => String(values[key]));
  }

  async moderate(message) {
    const { author, content, webhook_id, member, channel_id, id } = message;
    if (!content || !author || author.bot || webhook_id) return;
    const exempt = list(this.env.EXEMPT_ROLE_IDS);
    if (member?.roles?.some((role) => exempt.includes(role))) return;

    const reason = checkMessage(content, await this.settings(), channel_id);
    if (!reason) return;
    // If deletion fails (already deleted / no permission) this throws and no warning is sent.
    await api(this.env, "DELETE", `/channels/${channel_id}/messages/${id}`);
    const warning = await sendMessage(this.env, channel_id, `<@${author.id}>, ${reason}.`, author.id);
    setTimeout(() => {
      api(this.env, "DELETE", `/channels/${channel_id}/messages/${warning.id}`).catch(() => {});
    }, 8000);
  }

  /** Called over RPC by the interactions handler. */
  async command(interaction) {
    const settings = await this.settings();
    const guild = (await this.ctx.storage.get("guild")) ?? { name: "the server", count: 0 };
    const reply = runCommand(interaction, settings, (tpl) => this.render(tpl, interaction.member.user.id, guild));
    await this.ctx.storage.put("settings", settings);
    return reply;
  }
}
