import nextWorker from "./.open-next/worker.js";
import { verifyOwner, handleAuth } from "../../cloudflare/auth.ts";
import { handleWorkspaceApi } from "../../cloudflare/api.ts";
import { privateHeaders } from "../../cloudflare/http.ts";
import { handlePublicApi } from "../../cloudflare/public-api.ts";
const worker = {
  async fetch(request, env, ctx) {
    const path = new URL(request.url).pathname;
    if (path.startsWith("/api/public/")) return handlePublicApi(request, env);
    if (path === "/login" || path.startsWith("/auth/")) return handleAuth(request, env, "Admin");
    if (path.startsWith("/api/hitech/")) return handleWorkspaceApi("admin", request, env);
    try { await verifyOwner(request, env); }
    catch (error) {
      if (error.status === 401) return new Response(null, {status:303, headers:{...privateHeaders, Location:"/login"}});
      return new Response("Secure workspace setup required", {status:503, headers:privateHeaders});
    }
    const result = await nextWorker.fetch(request, env, ctx);
    const headers = new Headers(result.headers);
    for (const [name, value] of Object.entries(privateHeaders)) headers.set(name, value);
    return new Response(result.body, {status:result.status, statusText:result.statusText, headers});
  },
};

export default worker;
