import { WorkspaceStore, ApiError, type Database } from "./store";
import { verifyOwner, type OwnerEnv } from "./auth";
import type { AccessEnv } from "./access";
import { ValidationError as AdminValidation } from "@hitech/validation";
import { ValidationError as BillingValidation } from "../apps/billing/src/domain/validation";
import { readCatalogue, syncCatalogue } from "./catalogue";
import { serveMedia, uploadMedia, type MediaEnv } from "./media";
import { cleanAdmin, cleanBilling } from "./seed";
import { executeBilling } from "./billing-command";
import { execute as executeAdmin } from "../apps/admin/src/services/commands";
import type { AdminCommand } from "../packages/types/src/admin";
import type { Session as BillingSession } from "../apps/billing/src/domain/types";
import type { Session as AdminSession } from "../packages/types/src/admin";
export interface Env extends OwnerEnv, MediaEnv, AccessEnv { DB?: Database; CATALOG_DB?:Database; HITECH_POSTING_APPROVED?: string }
export type AppKind = "billing" | "admin";
const headers = {"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex, nofollow","Referrer-Policy":"no-referrer"};
const response = (body: unknown, status=200) => Response.json(body,{status,headers});
async function boundedBody(req: Request) {
  if (!req.body) throw new ApiError(400,"Request body required.");
  const reader=req.body.getReader();
  const decoder=new TextDecoder();
  let body="", size=0;
  try {
    while(true) {
      const {done,value}=await reader.read();
      if(done) break;
      size+=value.byteLength;
      if(size>262144) {await reader.cancel(); throw new ApiError(413,"Request too large.");}
      body+=decoder.decode(value,{stream:true});
    }
    return body+decoder.decode();
  } finally {reader.releaseLock();}
}
const digest = async (value:string) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value))),x=>x.toString(16).padStart(2,"0")).join("");
/** Private API uses the server-verified Owner session and D1.
 * No client-supplied role or demo session can authorize an action. */
export async function handleWorkspaceApi(kind:AppKind, req:Request, env:Env, identity: (req:Request,env:Env)=>Promise<{id:string;email?:string;name?:string}>=verifyOwner) {
  try {
    const actor=await identity(req,env);
    if(!env.DB) throw new ApiError(503,"Production database is not configured.");
    const pathname=new URL(req.url).pathname;
    const session:BillingSession & AdminSession={id:actor.id,name:actor.name || actor.email || "Owner",role:"Owner",demo:false};
    const admin=new WorkspaceStore(env.DB,cleanAdmin);
    const billing=new WorkspaceStore(env.DB,cleanBilling);
    if(req.method==="GET" && pathname==="/api/hitech/workspace") {
      const workspace=kind==="admin" ? await admin.load() : await billing.load();
      const catalogue=kind==="billing" && env.CATALOG_DB ? await readCatalogue(env.CATALOG_DB) : undefined;
      const pending=catalogue && "documents" in workspace ? catalogue.products.some(p=>!workspace.products.some(x=>x.catalogueProductId===p.id || x.id==="catalogue:"+p.id || (p.sku && x.sku.toLowerCase()===p.sku.toLowerCase()))) : false;
      return response({workspace,session,cataloguePending:!!pending});
    }
    if(req.method==="GET" && pathname==="/api/hitech/backup") return new Response(JSON.stringify(kind==="admin"?await admin.load():await billing.load()),{headers:{...headers,"Content-Type":"application/json","Content-Disposition":`attachment; filename="hitech-${kind}-backup.json"`}});
    if(kind==="admin" && req.method==="GET" && pathname.startsWith("/api/hitech/media/")) return await serveMedia(pathname.slice("/api/hitech/media/".length),env,false);
    if(kind==="admin" && req.method==="POST" && pathname==="/api/hitech/media") return response(await uploadMedia(req,env,{id:actor.id,name:session.name}));
    if(req.method!=="POST" || !["/api/hitech/commands","/api/hitech/sync-catalogue"].includes(pathname)) throw new ApiError(404,"Not found.");
    if(req.headers.get("origin")!==new URL(req.url).origin || !req.headers.get("content-type")?.toLowerCase().startsWith("application/json"))
      throw new ApiError(403,"Cross-origin requests are not permitted.");
    const raw=await boundedBody(req);
    let payload;
    try {payload=JSON.parse(raw);} catch {throw new ApiError(400,"Invalid JSON.");}
    if(!payload || !Number.isSafeInteger(payload.expectedRevision) || payload.expectedRevision<0 ||
      typeof payload.requestId!=="string" || !/^[a-f0-9-]{36}$/i.test(payload.requestId) ||
      typeof payload.command?.type!=="string") throw new ApiError(422,"Invalid command envelope.");
    const input={requestId:payload.requestId,expectedRevision:payload.expectedRevision,actor:actor.id,digest:await digest(raw),commandType:payload.command.type};
    if(pathname==="/api/hitech/sync-catalogue") {
      if(kind!=="billing"||!env.CATALOG_DB||payload.command.type!=="syncCatalogue") throw new ApiError(404,"Catalogue connection is unavailable.");
      const catalogue=await readCatalogue(env.CATALOG_DB);
      return response(await billing.transact(input,w=>syncCatalogue(w,catalogue,{...session,role:"Owner"})));
    }
    if(kind==="admin") {
      const c=payload.command as AdminCommand;
      // Users are provisioned externally and uploads must use a dedicated validated server route.
      if(["user.save","enquiry.createDemo"].includes(c.type)) throw new ApiError(403,"This action is not available in the owner workspace.");
      const result=await admin.transact(input,w=>executeAdmin(w,session,c));
      if(c.type==="media.delete" && env.MEDIA) await env.MEDIA.delete("images/"+c.id);
      return response(result);
    }
    if(env.HITECH_POSTING_APPROVED!=="yes" && ["finalizeDocument","recordPayment","voidPayment","cancelDocument"].includes(payload.command.type)) throw new ApiError(403,"Financial posting is disabled until client launch approval.");
    return response(await billing.transact(input,w=>executeBilling(w,session,payload.command)));
  } catch(e) {
    if(e instanceof ApiError) return response({message:e.message},e.status);
    if(e instanceof AdminValidation || e instanceof BillingValidation) return response({message:e.message},422);
    // Do not leak PII, request bodies, SQL or internal traces.
    return response({message:"Command could not be completed. Check the fields or retry."},422);
  }
}
