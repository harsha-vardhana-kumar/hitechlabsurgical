import { ApiError, type Database } from "./store";
import { readCatalogue, adminStore } from "./catalogue";
import { serveMedia, type MediaEnv } from "./media";
import { digest, readJson } from "./http";
import { rateLimit } from "./auth";
import { blankEnquiry } from "../apps/admin/src/domain/factories";
import { validateEnquiry } from "@hitech/validation";
import { validateQuote } from "../apps/website/src/lib/quote";
import type { QuoteRequest } from "@hitech/types";
export interface PublicEnv extends MediaEnv {
  DB?:Database;
  TURNSTILE_SITE_KEY?:string;
  TURNSTILE_SECRET_KEY?:string;
  PUBLIC_ORIGINS?:string;
}
export async function handlePublicApi(req:Request,env:PublicEnv,http:typeof fetch=fetch) {
  const origin=req.headers.get("origin")||"";
  const origins=(env.PUBLIC_ORIGINS||"").split(",").map(x=>x.trim()).filter(Boolean);
  const headers:Record<string,string>={"X-Content-Type-Options":"nosniff","Cache-Control":"no-store","Vary":"Origin"};
  if(origins.includes(origin)) {headers["Access-Control-Allow-Origin"]=origin;headers["Access-Control-Allow-Methods"]="GET, POST, OPTIONS";headers["Access-Control-Allow-Headers"]="Content-Type";}
  const json=(body:unknown,status=200)=>Response.json(body,{status,headers});
  try {
    const path=new URL(req.url).pathname;
    if(req.method==="OPTIONS") return new Response(null,{status:origins.includes(origin)?204:403,headers});
    if(!env.DB) throw new ApiError(503,"Catalogue is temporarily unavailable.");
    if(req.method==="GET" && path==="/api/public/site") return json(await readCatalogue(env.DB));
    if(req.method==="GET" && path==="/api/public/form-config") return json({siteKey:env.TURNSTILE_SITE_KEY||"",enabled:!!env.TURNSTILE_SECRET_KEY});
    if(req.method==="GET" && path.startsWith("/api/public/media/")) return await serveMedia(path.slice("/api/public/media/".length),env,true);
    if(req.method!=="POST" || path!=="/api/public/enquiries") throw new ApiError(404,"Not found.");
    if(!origins.includes(origin)) throw new ApiError(403,"Submit your enquiry from the Hitech website.");
    if(!env.TURNSTILE_SECRET_KEY) throw new ApiError(503,"Online enquiries are temporarily unavailable. Please contact the business by phone.");
    const body=await readJson(req,12000) as {request?:QuoteRequest;token?:string;requestId?:string;kind?:string};
    if(!body || typeof body.token!=="string" || body.token.length>2048 || typeof body.requestId!=="string" || !/^[a-f0-9-]{36}$/.test(body.requestId)) throw new ApiError(422,"Refresh the verification and try again.");
    const request=body.request;
    const fields=["fullName","organisation","phone","email","city","product","quantity","message"] as const;
    if(!request || fields.some(k=>typeof request[k]!=="string") || Object.keys(validateQuote(request)).length) throw new ApiError(422,"Check the required enquiry fields.");
    // The remote IP comes only from Cloudflare's overwritten request header.
    const ip=req.headers.get("CF-Connecting-IP")||"local";
    await rateLimit(env.DB,"enquiry-ip:"+await digest(ip),10,3600);
    await rateLimit(env.DB,"enquiry-total",200,86400);
    const verified=await http("https://challenges.cloudflare.com/turnstile/v0/siteverify",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({secret:env.TURNSTILE_SECRET_KEY,response:body.token,remoteip:ip,idempotency_key:body.requestId})});
    if(!verified.ok) throw new ApiError(503,"Verification is temporarily unavailable.");
    const check=await verified.json() as {success?:boolean;hostname?:string;action?:string};
    if(!check.success || check.hostname!==new URL(origin).hostname || check.action!=="enquiry") throw new ApiError(422,"Complete the verification again before sending.");
    const enquiry={...blankEnquiry(body.kind==="contact"?"contact":"quote"),id:body.requestId,name:request.fullName.trim(),organisation:request.organisation.trim(),email:request.email.trim(),phone:request.phone.replace(/[^+\d]/g,''),city:request.city.trim(),productName:request.product.trim(),quantity:request.quantity.trim(),message:request.message.trim() || `Please contact me about ${request.product.trim()}.`,submittedAt:new Date().toISOString(),status:"New" as const,demo:false,revision:1};
    validateEnquiry(enquiry);
    const store=adminStore(env.DB), hash=await digest(JSON.stringify({request,kind:enquiry.kind}));
    for(let attempt=0;attempt<3;attempt++) {
      const w=await store.load();
      try {
        await store.transact({requestId:body.requestId,actor:"public-enquiry",digest:hash,commandType:"enquiry.received",expectedRevision:w.revision},state=>{state.enquiries.unshift(enquiry);return enquiry.id;});
        return json({status:"sent",reference:enquiry.id},201);
      } catch(e) {if(!(e instanceof ApiError)||e.status!==409||attempt===2) throw e;}
    }
    throw new ApiError(503,"Please retry shortly.");
  } catch(e) {return json({message:e instanceof ApiError?e.message:"Your enquiry could not be submitted. Check the fields and retry."},e instanceof ApiError?e.status:422);}
}
