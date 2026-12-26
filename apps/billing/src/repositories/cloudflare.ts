import type { Session, Workspace } from "../domain/types";
import type { BillingCommand } from "../services/command-contract";
export async function requestCloudflare<T>(path:string,body?:object):Promise<T>{
  const response=await fetch("/api/hitech/"+path,{
    method:body?"POST":"GET",credentials:"same-origin",cache:"no-store",
    ...(body?{headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}:{})
  });
  if(!response.ok){
    let message=response.status===401?"Sign in again.":response.status===403?"Access denied.":response.status===409?"Workspace changed. Reload and retry.":"Workspace request failed.";
    try { const error=await response.json() as {message?:string}; if(error.message)message=error.message; }catch{}
    throw new Error(message);
  }
  return response.json() as Promise<T>;
}
export const cloudflareBilling={
  load:()=>requestCloudflare<{workspace:Workspace;session:Session}>("workspace"),
  dispatch:(command:BillingCommand,expectedRevision:number)=>requestCloudflare<{workspace:Workspace;result:unknown}>("commands",{command,expectedRevision,requestId:crypto.randomUUID()})
};
