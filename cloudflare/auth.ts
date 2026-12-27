import { ApiError, type Database } from "./store";
import { digest, privateHeaders, randomToken, readBytes, sameOrigin } from "./http";
export interface OwnerEnv {
  DB?: Database;
  OWNER_USERNAME?: string;
  OWNER_PASSWORD_MAC?: string;
  AUTH_SECRET?: string;
}
const COOKIE = "__Host-hitech_session";
const TTL = 8 * 60 * 60;
const escape = (s: string) => s.replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]!);
function config(env: OwnerEnv) {
  if (!env.DB || !/^[A-Za-z0-9._-]{3,64}$/.test(env.OWNER_USERNAME || "") || !/^[a-f0-9]{64}$/.test(env.OWNER_PASSWORD_MAC || "") || !/^[a-f0-9]{64}$/.test(env.AUTH_SECRET || "")) throw new ApiError(503, "Secure workspace setup is not complete.");
  return { db: env.DB, username: env.OWNER_USERNAME!, mac: env.OWNER_PASSWORD_MAC!, secret: env.AUTH_SECRET! };
}
export async function rateLimit(db: Database, key: string, limit: number, seconds = 900) {
  const now = Math.floor(Date.now()/1000), period = Math.floor(now/seconds);
  const bucket = `${key}:${period}`, expires = (period + 1) * seconds;
  const [,r] = await db.batch([
    db.prepare("INSERT INTO request_limits(bucket,attempts,expires_at) VALUES (?,1,?) ON CONFLICT(bucket) DO UPDATE SET attempts=attempts+1").bind(bucket,expires),
    db.prepare("SELECT attempts FROM request_limits WHERE bucket=?").bind(bucket),
    db.prepare("DELETE FROM request_limits WHERE expires_at < ?").bind(now),
  ]);
  if (Number(r.results?.[0]?.attempts) > limit) throw new ApiError(429,"Too many attempts. Please try again later.");
}
function sessionToken(req: Request) {
  const token = req.headers.get("cookie")?.split(";").map(s=>s.trim()).find(s=>s.startsWith(COOKIE+"="))?.slice(COOKIE.length+1);
  return token && /^[a-f0-9]{64}$/.test(token) ? token : undefined;
}
export async function verifyOwner(req: Request, env: OwnerEnv) {
  const c = config(env), token = sessionToken(req);
  if (!token) throw new ApiError(401,"Sign in required.");
  const [r] = await c.db.batch([c.db.prepare("SELECT expires_at FROM owner_sessions WHERE token_hash=? AND credential_version=? AND expires_at>?").bind(await digest(token), c.mac, Math.floor(Date.now()/1000))]);
  if (!r.results?.length) throw new ApiError(401,"Your session expired. Sign in again.");
  return {id:"owner", name:c.username, email:""};
}
function loginPage(app: string, message = "", status = 200) {
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sign in · Hitech ${escape(app)}</title><style>\n*{box-sizing:border-box}body{margin:0;background:#f4f7fa;color:#14263b;font:16px system-ui,sans-serif;min-height:100dvh;display:grid;place-items:center;padding:20px}main{width:min(100%,420px);background:#fff;border:1px solid #dce4ec;border-radius:14px;padding:30px;box-shadow:0 8px 30px #14263b0c}h1{font-size:24px;margin:8px 0}p{color:#526476;line-height:1.5}.brand{font-size:12px;letter-spacing:.08em;font-weight:700;color:#087c7d}label{display:block;font-size:14px;font-weight:600;margin-top:20px}input,button{width:100%;font:inherit;border-radius:6px;padding:12px}input{border:1px solid #bdcad6;margin-top:7px;min-width:0}button{background:#087c7d;border:0;color:white;font-weight:650;margin-top:24px;cursor:pointer}input:focus-visible,button:focus-visible{outline:3px solid #138c9c;outline-offset:3px}[role=alert]{background:#fff1f1;color:#963636;padding:12px;border-radius:6px;font-size:14px}.note{font-size:12px;margin-bottom:0}</style></head><body><main><div class="brand">HITECH LIFE SCIENCE &amp; SURGICALS</div><h1>${escape(app)} sign in</h1><p>Sign in to your secure business workspace.</p>${message?`<p role="alert">${escape(message)}</p>`:""}<form method="post" action="/auth/login"><label for="username">Username</label><input id="username" name="username" autocomplete="username" required maxlength="64" autocapitalize="none" spellcheck="false"><label for="password">Password</label><input id="password" name="password" type="password" autocomplete="current-password" required maxlength="256"><button type="submit">Sign in</button></form><p class="note">Only authorized staff may access this workspace.</p></main></body></html>`,{status,headers:{...privateHeaders,"Content-Type":"text/html;charset=utf-8","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"}});
}
/** Single-owner generated access password: 256 random bits, never user-chosen.
 * HMAC verifies this high-entropy credential with Web Crypto, not a fast hash of
 * a memorable password. Only the generator can rotate it; rotation revokes all
 * sessions. Future user-chosen passwords require a managed password provider. */
export async function handleAuth(req: Request, env: OwnerEnv, app: string): Promise<Response> {
  try {
    const c = config(env), path = new URL(req.url).pathname;
    if (req.method === "GET" && path === "/login") return loginPage(app);
    if (req.method !== "POST") return new Response("Not found",{status:404,headers:privateHeaders});
    sameOrigin(req);
    if (path === "/auth/logout") {
      const token = sessionToken(req);
      if (token) await c.db.batch([c.db.prepare("DELETE FROM owner_sessions WHERE token_hash=?").bind(await digest(token))]);
      return new Response(null,{status:303,headers:{...privateHeaders,Location:"/login","Set-Cookie":`${COOKIE}=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0`}});
    }
    if (path !== "/auth/login") throw new ApiError(404,"Not found.");
    // Cloudflare overwrites CF-Connecting-IP; no client X-Forwarded-For trust.
    const ip = await digest(c.secret + ":" + (req.headers.get("CF-Connecting-IP") || "local"));
    await rateLimit(c.db,"login-ip:"+ip,10);
    await rateLimit(c.db,"login-total",100);
    if (!req.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded")) throw new ApiError(415,"Invalid form.");
    const body = new URLSearchParams(new TextDecoder().decode(await readBytes(req,2048)));
    const username=body.get("username") || "", password=body.get("password") || "";
    const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(c.secret),{name:"HMAC",hash:"SHA-256"},false,["verify"]);
    const ok=await crypto.subtle.verify("HMAC",key,Uint8Array.from(c.mac.match(/../g)!,x=>parseInt(x,16)),new TextEncoder().encode(username+"\0"+password));
    if (!ok || username !== c.username) return loginPage(app,"Username or password is incorrect.",401);
    const token=randomToken(), now=Math.floor(Date.now()/1000);
    await c.db.batch([
      c.db.prepare("DELETE FROM owner_sessions WHERE expires_at<=? OR credential_version<>?").bind(now,c.mac),
      c.db.prepare("INSERT INTO owner_sessions(token_hash,credential_version,expires_at) VALUES (?,?,?)").bind(await digest(token),c.mac,now+TTL),
    ]);
    return new Response(null,{status:303,headers:{...privateHeaders,Location:"/","Set-Cookie":`${COOKIE}=${token}; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=${TTL}`}});
  } catch(e) {
    return loginPage(app,e instanceof ApiError?e.message:"Sign in is temporarily unavailable. Please retry.",e instanceof ApiError?e.status:503);
  }
}
