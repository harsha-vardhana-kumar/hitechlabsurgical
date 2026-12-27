import { ApiError } from "./store";
export const privateHeaders = {
  "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "same-origin",
  "X-Frame-Options": "DENY",
};
export function sameOrigin(req: Request) {
  if (req.headers.get("origin") !== new URL(req.url).origin) throw new ApiError(403, "Refresh this page before trying again.");
}
export async function readBytes(req: Request, max: number): Promise<Uint8Array<ArrayBuffer>> {
  if (!req.body) throw new ApiError(400, "Request body required.");
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > max) { await reader.cancel(); throw new ApiError(413, "Request too large."); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const output = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { output.set(chunk, offset); offset += chunk.length; }
  return output;
}
export async function readJson(req: Request, max = 262144): Promise<unknown> {
  if (!req.headers.get("content-type")?.toLowerCase().startsWith("application/json")) throw new ApiError(415, "JSON is required.");
  try { return JSON.parse(new TextDecoder().decode(await readBytes(req, max))); }
  catch (e) { if (e instanceof ApiError) throw e; throw new ApiError(400, "Invalid JSON."); }
}
export const digest = async (value: string) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))), x => x.toString(16).padStart(2,"0")).join("");
export const randomToken = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), x => x.toString(16).padStart(2,"0")).join("");
