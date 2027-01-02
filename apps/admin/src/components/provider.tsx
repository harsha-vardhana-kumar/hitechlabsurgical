"use client";
import Image from "next/image";
import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import type {
  AdminWorkspace,
  AdminCommand,
  Session,
  Permission,
} from "@hitech/types/admin";
import type { WorkspaceRepository } from "../repositories/contracts";
import { CloudflareAdapter } from "../repositories/cloudflare";
import { DemoLocalAdapter } from "../repositories/demo-local";
import { can } from "../domain/permissions";
import { X } from "lucide-react";
import { Modal } from "./ui";
import { useUnsavedNavigation } from "./unsaved-navigation";
type Confirm = {
  title: string;
  message: string;
  /** Names what will happen, e.g. "Archive product". */
  confirmLabel: string;
  /** Names what stays as it is, e.g. "Keep product". */
  cancelLabel: string;
  /** Use "danger" when records are removed or edits are lost. */
  tone?: "default" | "danger";
};
interface Context {
  workspace: AdminWorkspace;
  session: Session;
  repository: WorkspaceRepository;
  busy: boolean;
  notify: (s: string) => void;
  run: (c: AdminCommand) => Promise<string>;
  upload: (file: File, alt: string) => Promise<void>;
  allowed: (p: Permission) => boolean;
  confirm: (q: Confirm) => Promise<boolean>;
  switchUser: (id: string) => void;
  setDirty: (v: boolean) => void;
  dirty: boolean;
}
const Context = createContext<Context | null>(null);
export function Provider({ children }: { children: ReactNode }) {
  const production = process.env.NEXT_PUBLIC_ADMIN_MODE === "cloudflare";
  const [repository] = useState<WorkspaceRepository>(() => production ? new CloudflareAdapter() : new DemoLocalAdapter());
  const [workspace, setWorkspace] = useState<AdminWorkspace>();
  const [error, setError] = useState("");
  const [userId, setUserId] = useState("demo-admin");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [dirty, setDirty] = useState(false);
  const [question, setQuestion] = useState<Confirm>();
  const resolver = useRef<((v: boolean) => void) | null>(null);
  const router = useRouter();
  const confirm = useCallback(
    (q: Confirm) =>
      new Promise<boolean>((resolve) => {
        if (resolver.current) {
          resolve(false);
          return;
        }
        resolver.current = resolve;
        setQuestion(q);
      }),
    [],
  );
  const answer = (ok: boolean) => {
    resolver.current?.(ok);
    resolver.current = null;
    setQuestion(undefined);
  };
  const reload = useCallback(
    () =>
      repository
        .load()
        .then((w) => {
          setWorkspace(w);
          setError("");
        })
        .catch((e: unknown) =>
          setError(production ? (e instanceof Error ? e.message : "Could not open secure workspace.") : "Could not open the demo workspace. Allow browser storage and retry. Existing records have not been erased."),
        ),
    [repository, production],
  );
  useEffect(() => {
    void reload();
    return repository.subscribe(() => {
      void reload();
    });
  }, [repository, reload]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 6000);
    return () => clearTimeout(timer);
  }, [notice]);
  const clearDirty = useCallback(() => setDirty(false), []);
  useUnsavedNavigation(dirty, confirm, clearDirty);
  if (!workspace)
    return (
      <div className="startup" role={error ? "alert" : "status"}>
        <Image
          src="/brand/hitech-mark.svg"
          width="54"
          height="54"
          alt="Hitech"
        />
        <h1>{error ? "Workspace unavailable" : "Opening your workspace"}</h1>
        <p>{error || "Loading catalogue…"}</p>
        {error && (
          <button className="button" onClick={() => void reload()}>
            Retry
          </button>
        )}
      </div>
    );
  const user =
    workspace.users.find((u) => u.id === userId && u.active) ||
    workspace.users.find((u) => u.active && u.role === "Viewer") ||
    workspace.users.find((u) => u.active)!;
  const session: Session = repository instanceof CloudflareAdapter && repository.session ? repository.session : {
    id: user.id,
    name: user.name,
    role: user.role,
    demo: true,
  };
  const run = async (c: AdminCommand) => {
    setBusy(true);
    try {
      const result = await repository.dispatch(c, session);
      setWorkspace(result.workspace);
      return result.id;
    } finally {
      setBusy(false);
    }
  };
  const upload = async (file: File, alt: string) => {
    setBusy(true);
    try {
      setWorkspace(await repository.upload(file, alt, session));
    } finally {
      setBusy(false);
    }
  };
  const switchUser = (id: string) => {
    if(production) return;
    if (dirty) {
      void confirm({
        title: "Switch demo role?",
        message:
          "Your unsaved edits will be discarded. Saved records will remain available.",
        confirmLabel: "Discard and switch",
        cancelLabel: "Keep editing",
        tone: "danger",
      }).then((ok) => {
        if (ok) {
          setDirty(false);
          setUserId(id);
          router.push("/");
        }
      });
    } else {
      setUserId(id);
      router.push("/");
    }
  };
  return (
    <Context.Provider
      value={{
        workspace,
        session,
        repository,
        busy,
        run,
        upload,
        allowed: (p) => can(session, p) && (!production || p !== "users.manage"),
        confirm,
        switchUser,
        setDirty,
        dirty,
        notify: setNotice,
      }}
    >
      {children}
      {notice && (
        <div className="toast" role="status">
          <span>{notice}</span>
          <button
            type="button"
            className="icon-button"
            aria-label="Dismiss notification"
            onClick={() => setNotice("")}
          >
            <X size={18} />
          </button>
        </div>
      )}
      {question && (
        <Modal title={question.title} onClose={() => answer(false)}>
          <p>{question.message}</p>
          <div className="dialog-actions">
            <button
              className="button secondary"
              onClick={() => answer(false)}
              autoFocus
            >
              {question.cancelLabel}
            </button>
            <button
              className={`button ${question.tone === "danger" ? "danger" : ""}`}
              onClick={() => answer(true)}
            >
              {question.confirmLabel}
            </button>
          </div>
        </Modal>
      )}
    </Context.Provider>
  );
}
export function useWorkspace() {
  const c = useContext(Context);
  if (!c) throw new Error("Workspace provider required.");
  return c;
}
export function useDraft<T>(initial: T) {
  const { setDirty } = useWorkspace();
  const [value, setValue] = useState<T>(() => structuredClone(initial));
  const [baseline, setBaseline] = useState(() => JSON.stringify(initial));
  const dirty = JSON.stringify(value) !== baseline;
  useEffect(() => {
    setDirty(dirty);
    return () => setDirty(false);
  }, [dirty, setDirty]);
  const clean = (next: T) => {
    setValue(structuredClone(next));
    setBaseline(JSON.stringify(next));
    setDirty(false);
  };
  return { value, setValue, dirty, clean };
}
