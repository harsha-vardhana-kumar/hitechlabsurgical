import * as operations from "./commands";
import type { Session, Workspace } from "../domain/types";
const commands = {
  saveParty: operations.saveParty, saveProduct: operations.saveProduct,
  saveBatch: operations.saveBatch, adjustStock: operations.adjustStock,
  saveDocument: operations.saveDocument, finalizeDocument: operations.finalizeDocument,
  duplicateDocument: operations.duplicateDocument, cancelDocument: operations.cancelDocument,
  quotationStatus: operations.quotationStatus, recordPayment: operations.recordPayment,
  voidPayment: operations.voidPayment, saveExpense: operations.saveExpense, saveSettings: operations.saveSettings
};
type Args<T> = T extends (w: Workspace, s: Session, ...args: infer A) => unknown ? A : never;
export type CommandType = keyof typeof commands;
export type CommandArgs<K extends CommandType> = Args<(typeof commands)[K]>;
export type CommandResult<K extends CommandType> = ReturnType<(typeof commands)[K]>;
export type BillingCommand = {[K in CommandType]: {type: K; args: CommandArgs<K>}}[CommandType];
export function dispatchBilling(w: Workspace,s: Session, command: BillingCommand): unknown {
  if (!command || !Object.hasOwn(commands,command.type) || !Array.isArray(command.args)) throw new Error("Unsupported billing command.");
  const handler=commands[command.type] as (w:Workspace,s:Session,...args:unknown[])=>unknown;
  return handler(w,s,...command.args);
}
