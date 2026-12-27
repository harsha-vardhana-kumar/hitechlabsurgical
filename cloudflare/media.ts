import type { MediaAsset } from "@hitech/types/admin";
import { validateMedia, validateUpload, validateUploadBytes, uploadPolicy } from "@hitech/validation";
import { ApiError, type Database } from "./store";
import { adminStore, readCatalogue } from "./catalogue";
import { digest, privateHeaders, readBytes, sameOrigin } from "./http";
import { rateLimit } from "./auth";
export interface MediaStorage {
  put(key:string,value:ArrayBuffer):Promise<void>;
  get(key:string,type:"arrayBuffer"):Promise<ArrayBuffer|null>;
  delete(key:string):Promise<void>;
}
export interface MediaEnv { DB?:Database; MEDIA?:MediaStorage; PUBLIC_SITE_URL?:string; }
export function imageDimensions(b: Uint8Array, mime:string) {
  validateUploadBytes(b,mime);
  const v=new DataView(b.buffer,b.byteOffset,b.byteLength);
  const fail=()=>{throw new ApiError(422,"Image is incomplete or unsupported. Save it as a PNG, JPEG or non-animated WebP.");};
  if(mime==="image/png") {
    if(b.length<45 || v.getUint32(8)!==13 || String.fromCharCode(...b.slice(12,16))!=="IHDR") return fail();
    let cursor=8, data=false, end=false;
    while(cursor+12<=b.length) {
      const length=v.getUint32(cursor), tag=String.fromCharCode(...b.slice(cursor+4,cursor+8));
      if(cursor+12+length>b.length || tag==="acTL") return fail();
      if(tag==="IDAT") data=true;
      cursor+=12+length;
      if(tag==="IEND") {end=length===0 && cursor===b.length;break;}
    }
    if(!data||!end) return fail();
    return {width:v.getUint32(16),height:v.getUint32(20)};
  }
  if(mime==="image/jpeg") {
    if(b.length<12 || b.at(-2)!==255 || b.at(-1)!==217) return fail();
    let i=2;
    while(i+9<b.length) {
      if(b[i++]!==255) return fail();
      while(b[i]===255) i++;
      const marker=b[i++];
      if(marker===0xda || marker===0xd9) break;
      const length=v.getUint16(i);
      if(length<2 || i+length>b.length) return fail();
      if([0xc0,0xc1,0xc2].includes(marker)) return {height:v.getUint16(i+3),width:v.getUint16(i+5)};
      i+=length;
    }
    return fail();
  }
  if(b.length<30 || v.getUint32(4,true)+8!==b.length) return fail();
  const tag=String.fromCharCode(...b.slice(12,16));
  if(tag==="VP8X") {
    if(b[20]&2) return fail();
    return {width:1+b[24]+(b[25]<<8)+(b[26]<<16),height:1+b[27]+(b[28]<<8)+(b[29]<<16)};
  }
  if(tag==="VP8 " && b[23]===0x9d && b[24]===1 && b[25]===0x2a) return {width:v.getUint16(26,true)&0x3fff,height:v.getUint16(28,true)&0x3fff};
  if(tag==="VP8L" && b[20]===0x2f) {const bits=v.getUint32(21,true);return {width:(bits&0x3fff)+1,height:((bits>>>14)&0x3fff)+1};}
  return fail();
}
export async function uploadMedia(req:Request,env:MediaEnv,actor:{id:string;name:string}) {
  sameOrigin(req);
  if(!env.DB||!env.MEDIA||!env.PUBLIC_SITE_URL) throw new ApiError(503,"Media storage is not configured.");
  await rateLimit(env.DB,"uploads",50,86400);
  const bytes=await readBytes(req,uploadPolicy.maxBytes);
  const name=decodeURIComponent(req.headers.get("x-file-name")||""),alt=decodeURIComponent(req.headers.get("x-alt-text")||"");
  const mime=req.headers.get("content-type")||"";
  const dimensions=imageDimensions(bytes,mime);
  validateUpload({name,type:mime,size:bytes.length},dimensions);
  const revision=Number(req.headers.get("x-workspace-revision"));
  if(!Number.isSafeInteger(revision)||revision<0) throw new ApiError(422,"Reload the workspace and retry.");
  const id=crypto.randomUUID(),storageKey="images/"+id;
  const m:MediaAsset={id,fileName:name,alt,caption:"",type:"image",mime,bytes:bytes.length,...dimensions,storageKey,source:"managed-upload",url:new URL("/api/public/media/"+id,env.PUBLIC_SITE_URL).href,uploadedAt:new Date().toISOString()};
  validateMedia(m);
  if(!alt.trim()) throw new ApiError(422,"Describe the image in its alt text.");
  const store=adminStore(env.DB),w=await store.load();
  if(w.revision!==revision) throw new ApiError(409,"Workspace changed. Reload before uploading.");
  if(w.media.reduce((n,m)=>n+(m.source==="managed-upload"?m.bytes:0),0)+m.bytes>100*1024*1024) throw new ApiError(413,"The 100 MB media allowance is full. Remove unused images first.");
  await env.MEDIA.put(storageKey,bytes.buffer);
  try {
    return await store.transact({requestId:crypto.randomUUID(),actor:actor.id,digest:await digest(id),commandType:"media.upload",expectedRevision:revision},state=>{
      state.media.push(m);
      state.activity.unshift({id:crypto.randomUUID(),actor:actor.name,actorId:actor.id,action:"media.uploaded",entity:"Media",entityId:id,timestamp:m.uploadedAt,metadata:{bytes:m.bytes}});
      return id;
    });
  } catch(e) {await env.MEDIA.delete(storageKey);throw e;}
}
export async function serveMedia(id:string,env:MediaEnv,publishedOnly:boolean) {
  if(!env.DB||!env.MEDIA||!/^[a-f0-9-]{36}$/.test(id)) throw new ApiError(404,"Image not found.");
  if(publishedOnly && !(await readCatalogue(env.DB)).media.some(m=>m.id===id)) throw new ApiError(404,"Image not found.");
  const [r]=await env.DB.batch([env.DB.prepare("SELECT payload FROM workspace_records WHERE collection='media' AND record_id=?").bind(id)]);
  const m=r.results?.[0]?JSON.parse(String(r.results[0].payload)) as MediaAsset:undefined;
  if(!m || m.source!=="managed-upload") throw new ApiError(404,"Image not found.");
  const data=await env.MEDIA.get(m.storageKey,"arrayBuffer");
  if(!data) throw new ApiError(503,"Image is still becoming available. Retry shortly.");
  return new Response(data,{headers:{...privateHeaders,"Content-Type":m.mime,"Content-Security-Policy":"default-src 'none'; sandbox","Content-Disposition":'inline; filename="image"',"Cache-Control":publishedOnly?"public, max-age=60":"private, no-store"}});
}
