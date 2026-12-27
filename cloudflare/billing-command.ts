import { dispatchBilling, type BillingCommand } from "../apps/billing/src/services/command-contract";
import type { Workspace, Session } from "../apps/billing/src/domain/types";
import { ApiError } from "./store";
import { validateBillingCommand } from "./billing-validation";
export type { BillingCommand };
export function executeBilling(w: Workspace, s: Session, command: BillingCommand): unknown {
  validateBillingCommand(command);
  if (command?.type === "finalizeDocument" && (!w.settings.address.trim() || !w.settings.city.trim() ||
      !w.settings.pincode.trim() || !w.settings.gstin.trim())) {
    throw new ApiError(422,"Complete the approved business address and GST details before posting documents.");
  }
  if(command.type === "finalizeDocument") {
    const document=w.documents.find(d=>d.id===command.args[0]);
    if(document?.kind==='invoice' && (!document.taxPolicy.enabled || document.items.some(i=>!/^\d{4,8}$/.test(i.hsn)))) throw new ApiError(422,"Enable GST and enter verified HSN codes for every invoice item before finalizing.");
  }
  return dispatchBilling(w,s,command);
}
