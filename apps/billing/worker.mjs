import nextWorker from "./.open-next/worker.js";
import { verifyAccess } from "../../cloudflare/access.ts";
import { handleWorkspaceApi } from "../../cloudflare/api.ts";
const worker = {
  async fetch(request, env, ctx) {
    if (new URL(request.url).pathname.startsWith("/api/hitech/")) {
      return handleWorkspaceApi("billing", request, env);
    }
    // Worker-level Cloudflare Access also covers assets and custom domains.
    // Never publish an app with this flag unless the Access policy is verified.
    if (!env.ACCESS_TEAM_DOMAIN || !env.ACCESS_AUDIENCE || !env.HITECH_OWNER_EMAIL) {
      return new Response("Secure workspace setup required", { status: 503, headers: {"Cache-Control":"no-store","X-Robots-Tag":"noindex, nofollow"} });
    }
    try { await verifyAccess(request,env); } catch {
      return new Response("Sign in through Cloudflare Access", {status:401,headers:{"Cache-Control":"no-store","X-Robots-Tag":"noindex, nofollow"}});
    }
    const result = await nextWorker.fetch(request, env, ctx);
    const headers = new Headers(result.headers);
    headers.set("Cache-Control", "private, no-store");
    headers.set("X-Robots-Tag", "noindex, nofollow");
    return new Response(result.body, {status:result.status,statusText:result.statusText,headers});
  },
};
export default worker;
