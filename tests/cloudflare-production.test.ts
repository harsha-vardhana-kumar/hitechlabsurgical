import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { type Database, type Statement, type QueryResult } from "../cloudflare/store";
import { handleWorkspaceApi } from "../cloudflare/api";
import { verifyAccess } from "../cloudflare/access";
import { blankParty, blankProduct, blankDocument, productLine } from "../apps/billing/src/services/commands";
import type { Workspace } from "../apps/billing/src/domain/types";
import type { AdminWorkspace } from "@hitech/types/admin";
class LocalStatement implements Statement {
  args: (string|number)[]=[];
  constructor(readonly sql:string) {}
  bind(...args:(string|number)[]) {this.args=args;return this;}
}
class LocalD1 implements Database {
  readonly sqlite=new DatabaseSync(":memory:");
  constructor(){this.sqlite.exec(readFileSync("cloudflare/migrations/0001_workspace.sql","utf8"));}
  prepare(sql:string){return new LocalStatement(sql);}
  async batch(stmts:Statement[]):Promise<QueryResult[]>{
    this.sqlite.exec("BEGIN");
    try {
      const results=stmts.map(stmt=>{
        const {sql,args}=stmt as LocalStatement;
        const s=this.sqlite.prepare(sql);
        return sql.trim().startsWith("SELECT")
          ? {success:true,results:s.all(...args),meta:{changes:0}}
          : {success:true,results:[],meta:{changes:Number(s.run(...args).changes)}};
      });
      this.sqlite.exec("COMMIT");return results;
    }catch(e){this.sqlite.exec("ROLLBACK");throw e;}
  }
}
const origin="https://sample.example";
const owner=async()=>({id:"test-owner",email:"owner@example.com"});
const encode=(value:unknown)=>Buffer.from(JSON.stringify(value)).toString("base64url");
const get=()=>new Request(origin+"/api/hitech/workspace");
const post=(command:unknown,expectedRevision:number,requestId=crypto.randomUUID(),requestOrigin=origin)=>new Request(origin+"/api/hitech/commands",{method:"POST",headers:{"Content-Type":"application/json",Origin:requestOrigin},body:JSON.stringify({command,expectedRevision,requestId})});
test("Production sample 1: verified billing commands persist, reject stale revisions and replay idempotently",async()=>{
  const db=new LocalD1(),env={DB:db,HITECH_POSTING_APPROVED:"yes"};
  const api=(r:Request)=>handleWorkspaceApi("billing",r,env,owner);
  const initial=await (await api(get())).json() as {workspace:Workspace};
  assert.equal(initial.workspace.documents.length,0);
  assert.equal(initial.workspace.products.length,0);
  const party={...blankParty("customer"),name:"Synthetic customer",organization:"Synthetic customer"};
  const requestId=crypto.randomUUID();
  const c={type:"saveParty",args:[party]};
  const first=await api(post(c,0,requestId));assert.equal(first.status,200);
  const {result:partyId}=await first.json() as {result:string};
  const replay=await api(post(c,0,requestId));assert.equal(replay.status,200);
  assert.equal((await replay.json() as {result:string}).result,partyId);
  assert.equal((await api(post(c,0))).status,409);
  const product={...blankProduct(),name:"Synthetic tube",sku:"SAMPLE-001",unit:"piece",purchasePaise:100,salePaise:200};
  const p=await api(post({type:"saveProduct",args:[product,10000]},1));assert.equal(p.status,200);
  const {workspace}=await (await api(get())).json() as {workspace:Workspace};
  assert.equal(workspace.parties.length,1);assert.equal(workspace.products.length,1);
  assert.equal(workspace.movements.length,1);
  const draft=blankDocument(workspace,"invoice");
  draft.partyId=partyId;draft.items=[productLine(workspace.products[0])];
  const r=await api(post({type:"saveDocument",args:[draft]},2));assert.equal(r.status,200);
  const {result:docId}=await r.json() as {result:string};
  assert.equal((await api(post({type:"finalizeDocument",args:[docId]},3))).status,422);
  const final=await (await api(get())).json() as {workspace:Workspace};
  assert.equal(final.workspace.documents.length,1);assert.equal(final.workspace.documents[0].status,"draft");
  assert.equal(final.workspace.revision,3);
  assert.equal((db.sqlite.prepare("SELECT COUNT(*) n FROM command_receipts").get() as {n:number}).n,3);
  db.sqlite.close();
});
test("Production sample 2: admin catalogue drafts persist with separate store and no demo identities/enquiries",async()=>{
  const db=new LocalD1(),env={DB:db};
  const api=(r:Request)=>handleWorkspaceApi("admin",r,env,owner);
  const initial=await (await api(get())).json() as {workspace:AdminWorkspace};
  const w=initial.workspace;
  assert.equal(w.environment,"production");assert.equal(w.products.length,55);
  assert.equal(w.enquiries.length,0);assert.equal(w.users.length,0);
  const product={...w.products[0],internalNotes:"Synthetic verification note"};
  const res=await api(post({type:"product.save",product,expectedRevision:product.revision},0));
  assert.equal(res.status,200);
  const saved=await (await api(get())).json() as {workspace:AdminWorkspace};
  assert.equal(saved.workspace.products.find(p=>p.id===product.id)?.internalNotes,"Synthetic verification note");
  assert.equal(saved.workspace.activity[0].actorId,"test-owner");
  assert.equal((await api(post({type:"enquiry.createDemo"},1))).status,403);
  assert.equal((await api(post({type:"user.save"},1))).status,403);
  db.sqlite.close();
});
test("Production sample 3: signed Access identity and origin, tampering and unauthorized requests fail closed",async()=>{
  const db=new LocalD1(),keys=await crypto.subtle.generateKey({name:"RSASSA-PKCS1-v1_5",modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:"SHA-256"},true,["sign","verify"]);
  const jwk=await crypto.subtle.exportKey("jwk",keys.publicKey);
  const env={DB:db,ACCESS_TEAM_DOMAIN:"example-test.cloudflareaccess.com",ACCESS_AUDIENCE:"aud-test",HITECH_OWNER_EMAIL:"owner@example.com"};
  const issuer="https://"+env.ACCESS_TEAM_DOMAIN;
  const certs=async()=>Response.json({keys:[{...jwk,kid:"sample-key"}]});
  async function signed(claims:Record<string,unknown>={}){
    const part=encode({alg:"RS256",kid:"sample-key"})+"."+encode({iss:issuer,aud:["aud-test"],sub:"test-owner",email:"owner@example.com",exp:Math.floor(Date.now()/1000)+60,type:"app",...claims});
    const sig=await crypto.subtle.sign("RSASSA-PKCS1-v1_5",keys.privateKey,new TextEncoder().encode(part));
    return part+"."+Buffer.from(sig).toString("base64url");
  }
  const api=(req:Request)=>handleWorkspaceApi("billing",req,env,(r,e)=>verifyAccess(r,e,certs as typeof fetch));
  assert.equal((await api(get())).status,401);
  const valid=await signed();
  const authorized=new Request(get(),{headers:{"Cf-Access-Jwt-Assertion":valid}});
  assert.equal((await api(authorized)).status,200);
  assert.equal((await api(new Request(get(),{headers:{"Cf-Access-Jwt-Assertion":await signed({email:"other@example.com"})}}))).status,403);
  assert.equal((await api(new Request(get(),{headers:{"Cf-Access-Jwt-Assertion":await signed({aud:["wrong"]})}}))).status,401);
  assert.equal((await api(new Request(get(),{headers:{"Cf-Access-Jwt-Assertion":await signed({exp:1})}}))).status,401);
  const forged=valid.slice(0,valid.lastIndexOf(".")+1)+Buffer.alloc(256).toString("base64url");
  assert.equal((await api(new Request(get(),{headers:{"Cf-Access-Jwt-Assertion":forged}}))).status,401);
  const cross=post({type:"saveParty",args:[{name:"Synthetic"}]},0,crypto.randomUUID(),"https://evil.example");
  cross.headers.set("Cf-Access-Jwt-Assertion",valid);
  assert.equal((await api(cross)).status,403);
  assert.equal((db.sqlite.prepare("SELECT COUNT(*) n FROM command_receipts").get() as {n:number}).n,0);
  db.sqlite.close();
});
