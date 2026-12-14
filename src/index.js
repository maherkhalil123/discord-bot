import { handleInteraction } from "./interactions.js";
export { DiscordGateway } from "./gateway.js";

const gateway = (env) => env.GATEWAY.get(env.GATEWAY.idFromName("main"));

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (request.method === "POST" && pathname === "/interactions") {
      return handleInteraction(request, env, gateway(env));
    }
    if (request.method === "GET" && pathname === "/") {
      return Response.json(await gateway(env).status());
    }
    return new Response("Not found", { status: 404 });
  },

  // Cron watchdog: starts the Gateway after deploys and evictions.
  async scheduled(_event, env) {
    await gateway(env).ensure();
  },
};
