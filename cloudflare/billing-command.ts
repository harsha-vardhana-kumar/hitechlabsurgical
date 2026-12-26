import { dispatchBilling, type BillingCommand } from "../apps/billing/src/services/command-contract";
import type { Workspace, Session } from "../apps/billing/src/domain/types";
import { ApiError } from "./store";
export type { BillingCommand };
export function executeBilling(w: Workspace, s: Session, command: BillingCommand): unknown {
  if (command?.type === "finalizeDocument" && (!w.settings.address.trim() || !w.settings.city.trim() ||
      !w.settings.pincode.trim() || !w.settings.gstin.trim())) {
    throw new ApiError(422,"Complete the approved business address and GST details before posting documents.");
  }
  return dispatchBilling(w,s,command);
}
