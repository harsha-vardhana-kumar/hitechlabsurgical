import { ApiError } from "./store";
export interface AccessEnv {
  ACCESS_TEAM_DOMAIN?: string;
  ACCESS_AUDIENCE?: string;
  HITECH_OWNER_EMAIL?: string;
}
export interface VerifiedActor { id: string; email: string; }
type Cert = JsonWebKey & { kid?: string };
const decode = (part: string) => {
  const binary = atob(part.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(binary, c => c.charCodeAt(0));
};
const obj = (part: string) => JSON.parse(new TextDecoder().decode(decode(part)));
let cached: { issuer: string; expires: number; keys: Cert[] } | undefined;
/** Never trust the email header. Verify Access's signature, expiry, audience and exact allowlist. */
export async function verifyAccess(req: Request, env: AccessEnv, http: typeof fetch = fetch): Promise<VerifiedActor> {
  const team = env.ACCESS_TEAM_DOMAIN;
  const aud = env.ACCESS_AUDIENCE;
  const owner = env.HITECH_OWNER_EMAIL?.trim().toLowerCase();
  if (!team || !/^[a-z0-9-]+\.cloudflareaccess\.com$/.test(team) || !aud || !owner) throw new ApiError(503, "Secure access is not configured.");
  const token = req.headers.get("Cf-Access-Jwt-Assertion");
  if (!token || token.length > 16000) throw new ApiError(401, "Sign in required.");
  const issuer = "https://" + team;
  let header, claims, signature: Uint8Array;
  const parts = token.split(".");
  try {
    if (parts.length !== 3) throw Error();
    header = obj(parts[0]); claims = obj(parts[1]); signature = decode(parts[2]);
  } catch { throw new ApiError(401,"Invalid access session."); }
  const now = Math.floor(Date.now()/1000);
  if (header.alg !== "RS256" || typeof header.kid !== "string" || claims.iss !== issuer ||
      claims.type !== "app" || !Array.isArray(claims.aud) || !claims.aud.includes(aud) ||
      !Number.isSafeInteger(claims.exp) || claims.exp <= now ||
      (claims.nbf !== undefined && (!Number.isSafeInteger(claims.nbf) || claims.nbf > now)) ||
      typeof claims.email !== "string" || typeof claims.sub !== "string" || !claims.sub) throw new ApiError(401,"Invalid access session.");
  if (claims.email.toLowerCase() !== owner) throw new ApiError(403,"This account is not authorized.");
  try {
    if (!cached || cached.issuer !== issuer || cached.expires <= Date.now() || !cached.keys.some(k=>k.kid===header.kid)) {
      const r = await http(issuer + "/cdn-cgi/access/certs");
      if (!r.ok) throw Error();
      const data = await r.json() as { keys: Cert[] };
      if (!Array.isArray(data.keys)) throw Error();
      cached = { issuer, expires: Date.now()+300000, keys: data.keys };
    }
    const jwk = cached.keys.find(k=>k.kid===header.kid && k.kty==="RSA");
    if (!jwk) throw Error();
    const key = await crypto.subtle.importKey("jwk",jwk,{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["verify"]);
    const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, signature as Uint8Array<ArrayBuffer>, new TextEncoder().encode(parts[0]+"."+parts[1]));
    if (!ok) throw Error();
  } catch { throw new ApiError(401,"Invalid access session."); }
  return {id:claims.sub,email:claims.email.toLowerCase()};
}
