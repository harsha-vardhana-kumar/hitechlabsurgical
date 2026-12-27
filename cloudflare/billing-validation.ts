import { blankParty, blankProduct, blankDocument, productLine } from "../apps/billing/src/services/commands";
import { defaultSettings, emptyWorkspace } from "../apps/billing/src/data/demo";
import { documentLabels } from "../apps/billing/src/domain/types";
import type { BillingCommand } from "../apps/billing/src/services/command-contract";
import { ApiError } from "./store";
function reject(message="Check the billing fields."):never {throw new ApiError(422,message);}
function shape(value:unknown, template:unknown, depth=0):void {
  if(depth>8) reject();
  if(typeof template==="string") {if(typeof value!=="string" || value.length>16000 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value)) reject();return;}
  if(typeof template==="number") {if(!Number.isSafeInteger(value)) reject("Amounts and quantities must use exact integer units.");return;}
  if(typeof template==="boolean") {if(typeof value!=="boolean") reject();return;}
  if(Array.isArray(template)) {if(!Array.isArray(value)||value.length>500) reject();for(const item of value) shape(item,template[0] ?? "",depth+1);return;}
  if(!value || typeof value!=="object" || Array.isArray(value)) reject();
  const record=value as Record<string,unknown>;
  if(Object.keys(record).some(k=>["__proto__","constructor","prototype"].includes(k))) reject();
  for(const [key,entry] of Object.entries(template as object)) shape(record[key],entry,depth+1);
}
export function validateBillingCommand(command:BillingCommand) {
  if(!command || !Array.isArray(command.args)) reject();
  const [a,b]=command.args;
  switch(command.type) {
    case "saveParty": shape(a,blankParty("customer"));if(!["customer","supplier"].includes(command.args[0].kind)) reject();break;
    case "saveProduct": shape(a,blankProduct());if(b!==undefined) shape(b,0);if(command.args[0].catalogueProductId!==undefined)shape(command.args[0].catalogueProductId,"");break;
    case "saveDocument": {
      shape(a,{...blankDocument(emptyWorkspace(),"invoice"),items:[productLine(blankProduct())]});
      if(!Object.hasOwn(documentLabels,command.args[0].kind)||!["SGST","UTGST"].includes(command.args[0].taxPolicy.stateTaxLabel)||!["paise","rupee"].includes(command.args[0].taxPolicy.rounding)) reject("Choose valid document and GST settings.");
      break;
    }
    case "saveSettings": shape(a,defaultSettings());if(!["SGST","UTGST"].includes(command.args[0].stateTaxLabel)||!["paise","rupee"].includes(command.args[0].rounding))reject();break;
    case "saveBatch": shape(a,{id:"",productId:"",lot:"",manufactured:"",expires:"",costPaise:0,salePaise:0,status:""});if(!["active","quarantined"].includes(command.args[0].status))reject();if(b!==undefined)shape(b,0);break;
    case "recordPayment": shape(a,{direction:"",documentId:"",partyId:"",date:"",amountPaise:0,method:"",reference:"",notes:""});if(!["received","made"].includes(command.args[0].direction))reject();break;
    case "saveExpense": shape(a,{id:"",date:"",category:"",vendor:"",amountPaise:0,taxPaise:0,method:"",reference:"",notes:"",attachmentName:"",archived:false});break;
    case "quotationStatus": shape(a,"");if(!["accepted","rejected"].includes(command.args[1]))reject();break;
    case "adjustStock":shape(a,"");shape(b,"");shape(command.args[2],0);shape(command.args[3],"");break;
    case "duplicateDocument":shape(a,"");if(b!=null && !Object.hasOwn(documentLabels,b))reject();break;
    case "finalizeDocument":case "cancelDocument":case "voidPayment":shape(a,"");break;
    default:reject("Unsupported billing command.");
  }
}
