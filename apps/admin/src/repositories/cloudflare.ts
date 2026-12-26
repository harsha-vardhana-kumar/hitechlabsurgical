import type { AdminCommand, AdminWorkspace, Session } from "@hitech/types/admin";
import { RepositoryQueries } from "./base";
import type { WorkspaceRepository } from "./contracts";
export class CloudflareAdapter extends RepositoryQueries implements WorkspaceRepository {
  session?:Session;
  private revision=0;
  private async request<T>(path:string,body?:object):Promise<T>{
    const r=await fetch("/api/hitech/"+path,{method:body?"POST":"GET",credentials:"same-origin",cache:"no-store",
      ...(body?{headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}:{})});
    if(!r.ok){
      let message=r.status===409?"Workspace changed. Reload before saving.":"Could not open secure workspace.";
      try {const data=await r.json() as {message?:string};if(data.message) message=data.message;}catch{}
      throw new Error(message);
    }
    return r.json() as Promise<T>;
  }
  async load() {
    const {workspace,session}=await this.request<{workspace:AdminWorkspace;session:Session}>("workspace");
    if(workspace.environment!=="production"||session.demo) throw new Error("Secure workspace required.");
    this.revision=workspace.revision;this.session=session;return workspace;
  }
  async dispatch(command:AdminCommand,session:Session) {
    if(session.demo||!this.session) throw new Error("Sign in required.");
    const {workspace,result}=await this.request<{workspace:AdminWorkspace;result:string}>("commands",{command,expectedRevision:this.revision,requestId:crypto.randomUUID()});
    this.revision=workspace.revision;
    return {workspace,id:result};
  }
  async readBlob(){return undefined;}
  async upload():Promise<AdminWorkspace>{throw new Error("Managed image uploads are not yet enabled. Use bundled images.");}
  subscribe(){return ()=>{};}
}
