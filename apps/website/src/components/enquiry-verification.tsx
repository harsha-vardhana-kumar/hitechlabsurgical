'use client';
import Script from 'next/script';
import { useEffect, useRef, useState } from 'react';
type TurnstileApi={render:(element:HTMLElement,options:Record<string,unknown>)=>string;remove:(id:string)=>void};
export function EnquiryVerification({base,onToken}:{base:string;onToken:(token:string)=>void}) {
  const element=useRef<HTMLDivElement>(null);
  const [key,setKey]=useState(''),[ready,setReady]=useState(false),[error,setError]=useState('');
  useEffect(()=>{
    const controller=new AbortController();
    void fetch(base+'/form-config',{signal:controller.signal}).then(async r=>{
      if(!r.ok) throw Error();
      const data=await r.json() as {siteKey:string;enabled:boolean};
      if(!data.enabled || !data.siteKey) throw Error();
      setKey(data.siteKey);
    }).catch(()=>{if(!controller.signal.aborted)setError('Online enquiries are temporarily unavailable. Please contact us by phone.');});
    return ()=>controller.abort();
  },[base]);
  useEffect(()=>{
    const api=(window as Window & {turnstile?:TurnstileApi}).turnstile;
    if(!ready||!key||!element.current||!api) return;
    const id=api.render(element.current,{sitekey:key,action:'enquiry',size:'flexible',callback:onToken,'expired-callback':()=>onToken(''),'error-callback':()=>{onToken('');setError('Verification failed. Reload the page and retry.');}});
    return ()=>{api.remove(id);onToken('');};
  },[ready,key,onToken]);
  return <div><Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" strategy="afterInteractive" onReady={()=>setReady(true)} onError={()=>setError('Verification could not load. Please check your connection.')} /><div ref={element} />{error&&<p role="alert" className="field-error">{error}</p>}</div>;
}
