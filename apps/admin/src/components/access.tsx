"use client";
import type { Permission } from "@hitech/types/admin";
import { LockKeyhole } from "lucide-react";
import { useWorkspace } from "./provider";
export function Access({
  permission,
  children,
}: {
  permission: Permission;
  children: React.ReactNode;
}) {
  const { allowed, session } = useWorkspace();
  return allowed(permission) ? (
    children
  ) : (
    <div className="empty">
      <LockKeyhole size={20} />
      <h1>Permission required</h1>
      <p>
        Your {session.role} demo role cannot open this section. Use the user
        menu to explore another demo role.
      </p>
    </div>
  );
}
