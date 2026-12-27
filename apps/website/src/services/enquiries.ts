import type { QuoteTransport } from '@hitech/types';
import { formatQuote, validateQuote } from '../lib/quote';
import type { QuoteRequest, QuoteResult } from '@hitech/types';
export const contentApi = process.env.NEXT_PUBLIC_CONTENT_API_URL?.replace(/\/$/,'') || '';
export async function submitEnquiry(request:QuoteRequest,token:string,requestId:string):Promise<QuoteResult> {
  if(!contentApi) return enquiryTransport.submit(request);
  if(!token) throw new Error('Complete the verification before sending.');
  const response=await fetch(contentApi+'/enquiries',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({request,token,requestId})});
  const result=await response.json() as {status?:string;reference?:string;message?:string};
  if(!response.ok || result.status!=='sent' || !result.reference) throw new Error(result.message || 'Enquiry could not be sent. Please retry.');
  return {status:'sent',reference:result.reference};
}

// Safe Vercel-preview adapter: no network request, PII logging, or browser storage.
// Replace this transport with a server-backed API integration when approved.
export const enquiryTransport: QuoteTransport = {
  async submit(request) {
    if (Object.keys(validateQuote(request)).length) throw new Error('Please check the highlighted fields.');
    return { status: 'preview', summary: formatQuote(request) };
  },
};
