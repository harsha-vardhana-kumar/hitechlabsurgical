/** Isolated browser fixture. In-memory SQLite only; never imports live credentials or data. */
import { createServer } from "node:http";
import { randomBytes, createHmac } from "node:crypto";
import { LocalD1 } from "../../tests/helpers/local-d1";
import { handleAuth, verifyOwner } from "../../cloudflare/auth";
import { handleWorkspaceApi } from "../../cloudflare/api";
import { handlePublicApi } from "../../cloudflare/public-api";
const username="BrowserTestOwner", password=randomBytes(32).toString("base64url"), secret=randomBytes(32).toString("hex");
const credentials={OWNER_USERNAME:username,AUTH_SECRET:secret,OWNER_PASSWORD_MAC:createHmac("sha256",secret).update(username+"\0"+password).digest("hex")};
const admin=new LocalD1(),billing=new LocalD1();
for(const [kind,port,nextPort] of [["admin",3317,3217],["billing",3319,3219]] as const) {
  const env={...credentials,DB:kind==='admin'?admin:billing,CATALOG_DB:admin,HITECH_POSTING_APPROVED:"yes",PUBLIC_ORIGINS:"http://localhost:3218",TURNSTILE_SITE_KEY:"test-only",TURNSTILE_SECRET_KEY:"test-only"};
  createServer(async (incoming,outgoing)=>{
    try {
      const path=incoming.url || "/";
      if(path==="/__qa/ready") {outgoing.end("ready");return;}
      if(path==="/__qa/credentials") {outgoing.setHeader("Content-Type","application/json");outgoing.end(JSON.stringify({username,password}));return;}
      const chunks:Buffer[]=[];for await(const chunk of incoming)chunks.push(Buffer.from(chunk));
      const headers=new Headers(); for(const [k,v] of Object.entries(incoming.headers))if(v)headers.set(k,Array.isArray(v)?v.join(","):v);
      const request=new Request(`http://localhost:${port}${path}`,{method:incoming.method,headers,...(chunks.length?{body:Buffer.concat(chunks)}:{})});
      let response:Response;
      if(path.startsWith('/api/public/')) response=await handlePublicApi(request,env,async()=>Response.json({success:true,hostname:'localhost',action:'enquiry'}));
      else if(path==='/login'||path.startsWith('/auth/')) response=await handleAuth(request,env,kind);
      else if(path.startsWith('/api/hitech/')) response=await handleWorkspaceApi(kind,request,env);
      else {
        try {await verifyOwner(request,env);}
        catch {outgoing.writeHead(303,{Location:'/login'});outgoing.end();return;}
        headers.delete('host');headers.delete('connection');
        response=await fetch(`http://localhost:${nextPort}${path}`,{headers,redirect:'manual'});
      }
      outgoing.statusCode=response.status;
      response.headers.forEach((v,k)=>{if(!['content-length','content-encoding','transfer-encoding'].includes(k))outgoing.setHeader(k,v);});
      outgoing.end(Buffer.from(await response.arrayBuffer()));
    } catch {outgoing.writeHead(500);outgoing.end('Fixture request failed');}
  }).listen(port,'127.0.0.1');
}
