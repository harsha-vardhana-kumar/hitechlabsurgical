"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { X } from "lucide-react";
import type { Session, Workspace } from "../domain/types";
import { BillingService } from "../services/billing";
import { DemoLocalAdapter } from "../repositories/workspace";
import { DemoAuthAdapter } from "../domain/permissions";
import { cloudflareBilling } from "../repositories/cloudflare";
import { dispatchBilling, type BillingCommand, type CommandType, type CommandArgs, type CommandResult } from "../services/command-contract";
import { environment } from "../config/environment";
import { Brand } from "./brand";
type Command<T> = (w: Workspace, s: Session) => T;
export interface ConfirmOptions {
  /** What the confirming button says. Name the action, not "OK". */
  label: string;
  /** The button that leaves everything as it is. */
  cancelLabel?: string;
  /** Use for actions that void, cancel, discard or replace something. */
  danger?: boolean;
}
interface Context {
  w: Workspace;
  session: Session;
  busy: boolean;
  run<T>(command: Command<T>, message?: string): Promise<T>;
  runCommand<K extends CommandType>(type: K, ...args: CommandArgs<K>): Promise<CommandResult<K>>;
  confirm(
    title: string,
    detail: string,
    action: () => Promise<unknown>,
    options?: ConfirmOptions,
  ): void;
  notify(message: string): void;
}
const WorkspaceContext = createContext<Context | null>(null);
export function useWorkspace() {
  const c = useContext(WorkspaceContext);
  if (!c) throw new Error("Workspace is not ready.");
  return c;
}
export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const production=environment.mode === "cloudflare";
  const [service] = useState(
    () => new BillingService(new DemoLocalAdapter(), new DemoAuthAdapter()),
  );
  const [w, setW] = useState<Workspace>(),
    [session, setSession] = useState<Session>(),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [toast, setToast] = useState("");
  const [confirmation, setConfirmation] = useState<
      {
        title: string;
        detail: string;
        action: () => Promise<unknown>;
      } & ConfirmOptions
    >(),
    [confirmError, setConfirmError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const load = useCallback(() => {
    const result =
      production ? cloudflareBilling.load() : environment.mode === "demo"
        ? service.load()
        : Promise.reject(
            new Error(
              "Production authentication and API adapters are not configured. Set NEXT_PUBLIC_BILLING_MODE=demo for the local demo.",
            ),
          );
    return result
      .then((r) => {
        setW((current) =>
          !current || r.workspace.revision >= current.revision
            ? r.workspace
            : current,
        );
        setSession(r.session);
        setError("");
      })
      .catch((e) =>
        setError(e instanceof Error ? e.message : "Unable to open workspace."),
      );
  }, [service, production]);
  useEffect(() => {
    void load();
    if (production) {
      const refresh=()=>{ if(document.visibilityState==='visible') void load(); };
      window.addEventListener('focus',refresh);
      return ()=>window.removeEventListener('focus',refresh);
    }
    return service.subscribe(() => {
      void load();
    });
  }, [load, service, production]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 6000);
    return () => clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    if (confirmation) dialog.current?.showModal();
    else dialog.current?.close();
  }, [confirmation]);
  async function run<T>(command: Command<T>, message = "Saved successfully") {
    if(production) throw new Error("Demo commands cannot run in production.");
    setBusy(true);
    try {
      const r = await service.execute(command);
      setW((current) =>
        !current || r.workspace.revision >= current.revision
          ? r.workspace
          : current,
      );
      setToast(message);
      return r.result;
    } catch (e) {
      setToast(
        e instanceof Error ? e.message : "Unable to save. Please retry.",
      );
      throw e;
    } finally {
      setBusy(false);
    }
  }
  async function runCommand<K extends CommandType>(type: K, ...args: CommandArgs<K>): Promise<CommandResult<K>> {
    const command={type,args} as BillingCommand;
    if(!production) return run((workspace,actor)=>dispatchBilling(workspace,actor,command) as CommandResult<K>);
    if(!w || !session || session.demo) throw new Error("Sign in required.");
    setBusy(true);
    try {
      const r=await cloudflareBilling.dispatch(command,w.revision);
      setW(current=>!current || r.workspace.revision>=current.revision?r.workspace:current);
      setToast("Saved successfully");
      return r.result as CommandResult<K>;
    } catch(e) {
      setToast(e instanceof Error?e.message:"Could not save.");
      throw e;
    } finally {setBusy(false);}
  }
  if (!w || !session)
    return (
      <main className="startup">
        <Brand />
        <h1>{error ? "Workspace unavailable" : "Opening your workspace…"}</h1>
        <p>{error || "Opening your workspace…"}</p>
        {error && <button onClick={() => void load()}>Retry</button>}
      </main>
    );
  return (
    <WorkspaceContext.Provider
      value={{
        w,
        session,
        busy,
        run,
        runCommand,
        confirm: (title, detail, action, options) => {
          setConfirmError("");
          setConfirmation({ title, detail, action, label: "Confirm", ...options });
        },
        notify: setToast,
      }}
    >
      {children}
      <div className="toast" role="status" aria-live="polite" hidden={!toast}>
        <span>{toast}</span>
        <button
          className="icon-button"
          aria-label="Dismiss message"
          onClick={() => setToast("")}
        >
          <X size={16} aria-hidden />
        </button>
      </div>
      <dialog
        ref={dialog}
        className="confirm-dialog"
        aria-labelledby="confirmation-title"
        aria-describedby="confirmation-detail"
        onCancel={(e) => {
          e.preventDefault();
          if (!busy) setConfirmation(undefined);
        }}
      >
        <h2 id="confirmation-title">{confirmation?.title}</h2>
        <p id="confirmation-detail">{confirmation?.detail}</p>
        {confirmError && (
          <div className="error-summary" role="alert">
            {confirmError}
          </div>
        )}
        <div className="actions">
          <button
            className="secondary"
            disabled={busy}
            onClick={() => setConfirmation(undefined)}
          >
            {confirmation?.cancelLabel || "Go back"}
          </button>
          <button
            className={confirmation?.danger ? "danger" : ""}
            disabled={busy}
            onClick={async () => {
              setConfirmError("");
              try {
                await confirmation?.action();
                setConfirmation(undefined);
              } catch (e) {
                // Keep the dialog open and say why, so the person can correct it.
                setConfirmError(
                  e instanceof Error
                    ? e.message
                    : "Unable to save. Please retry.",
                );
              }
            }}
          >
            {busy ? "Saving…" : confirmation?.label || "Confirm"}
          </button>
        </div>
      </dialog>
    </WorkspaceContext.Provider>
  );
}
/** True only while a click the person already confirmed is being replayed. */
let leaving = false;
/**
 * Guards a form with unsaved changes. Closing or reloading the tab uses the
 * browser's own prompt; following a link inside the app asks in our dialog.
 */
export function useUnsaved(dirty: boolean) {
  const { confirm } = useWorkspace(),
    ask = useRef(confirm);
  useEffect(() => {
    ask.current = confirm;
  });
  useEffect(() => {
    if (!dirty) return;
    const before = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    const click = (e: MouseEvent) => {
      const a = (e.target as Element).closest("a");
      if (
        leaving ||
        !a ||
        a.target === "_blank" ||
        a.hasAttribute("download") ||
        a.href === location.href ||
        // These open the link elsewhere and leave the form in place.
        e.ctrlKey ||
        e.metaKey ||
        e.shiftKey
      )
        return;
      e.preventDefault();
      e.stopImmediatePropagation();
      // The phone menu or search would otherwise stay open over the form.
      a.closest("dialog")?.close();
      ask.current(
        "Leave without saving?",
        "Your changes on this form have not been saved. If you leave now they will be lost.",
        async () => {
          // Replay the same click so the link behaves exactly as it normally would.
          setTimeout(() => {
            leaving = true;
            a.click();
            leaving = false;
          });
        },
        {
          label: "Discard changes",
          cancelLabel: "Keep editing",
          danger: true,
        },
      );
    };
    window.addEventListener("beforeunload", before);
    document.addEventListener("click", click, true);
    return () => {
      window.removeEventListener("beforeunload", before);
      document.removeEventListener("click", click, true);
    };
  }, [dirty]);
}
