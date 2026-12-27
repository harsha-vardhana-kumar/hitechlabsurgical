"use client";
import Link from "next/link";
import { useState } from "react";
import {
  Save,
  CloudUpload,
  ShieldCheck,
  Plus,
  Check,
  Minus,
} from "lucide-react";
import type { AdminUser, Role } from "@hitech/types/admin";
import type { BusinessProfile } from "@hitech/types/business";
import { uniqueId } from "@hitech/utils";
import { brand } from "@hitech/brand";
import { useWorkspace, useDraft } from "./provider";
import {
  PageHeader,
  Panel,
  Field,
  ErrorSummary,
  Modal,
  DataTable,
  Status,
} from "./ui";
import { SeoFields } from "./seo-fields";
import { MediaImage } from "./media-image";
import { roles, permissions, rolePermissions } from "../domain/permissions";
import { Access } from "./access";
const tabs = [
  ["business", "Business profile"],
  ["contact", "Contact information"],
  ["website", "Website settings"],
  ["brand", "Brand settings"],
  ["users", "Users & roles"],
];
export default function Settings({ section }: { section: string }) {
  return (
    <Access
      permission={section === "users" ? "users.manage" : "settings.manage"}
    >
      {section === "users" ? (
        <Users />
      ) : (
        <SettingsForm section={section} key={section} />
      )}
    </Access>
  );
}
function SettingsForm({ section }: { section: string }) {
  const { workspace: w, run, notify, busy } = useWorkspace();
  const { value: s, setValue, dirty, clean } = useDraft(w.settings);
  const [error, setError] = useState("");
  const setBusiness = (key: keyof BusinessProfile, value: string) =>
    setValue({ ...s, business: { ...s.business, [key]: value } });
  const save = async () => {
    setError("");
    try {
      await run({
        type: "settings.save",
        settings: s,
        expectedRevision: s.revision,
      });
      clean({ ...s, revision: s.revision + 1 });
      notify(
        "Shared configuration draft saved. All admin views now use these values.",
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed.");
    }
  };
  const publish = async () => {
    try {
      await run({ type: "settings.publish", expectedRevision: s.revision });
      notify("Public configuration published.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Publish failed.");
    }
  };
  const fields = (entries: [keyof BusinessProfile, string, string?][]) =>
    entries.map(([key, label, hint]) => (
      <Field label={label} key={key} hint={hint}>
        <input
          value={s.business[key]}
          type={key === "email" ? "email" : key === "website" ? "url" : "text"}
          onChange={(e) => setBusiness(key, e.target.value)}
          maxLength={300}
        />
      </Field>
    ));
  return (
    <>
      <PageHeader
        title={tabs.find(([k]) => k === section)?.[1] || "Settings"}
        description="One business configuration, with explicit boundaries for public and private fields."
        actions={
          <>
            <button
              className="button secondary"
              disabled={busy}
              onClick={() => void save()}
            >
              <Save size={16} />
              Save changes
            </button>
            <button
              className="button"
              disabled={dirty || busy}
              onClick={() => void publish()}
            >
              <CloudUpload size={16} />
              Publish settings
            </button>
          </>
        }
      />
      <div className="tabs settings-tabs">
        {tabs
          .filter(([id]) => id !== "users")
          .map(([id, name]) => (
            <Link
              className={section === id ? "active" : ""}
              href={`/settings/${id}`}
              key={id}
            >
              {name}
            </Link>
          ))}
      </div>
      <ErrorSummary message={error} />
      <div className="editor-grid">
        <div>
          {section === "business" && (
            <>
              <Panel title="Legal & trade identity">
                <div className="form-grid">
                  {fields([
                    ["legalName", "Legal name *"],
                    ["tradeName", "Trade name *"],
                    ["gstin", "GSTIN"],
                    ["pan", "PAN", "Enter only if separately confirmed."],
                    ["state", "Business state *"],
                    ["stateCode", "GST state code *"],
                  ])}
                </div>
              </Panel>
              <Panel title="Business address">
                <div className="form-grid">
                  {fields([
                    ["addressLine1", "Address line 1"],
                    ["addressLine2", "Address line 2"],
                    ["city", "City"],
                    ["district", "District"],
                    ["pincode", "Pincode"],
                  ])}
                </div>
                <p className="panel-note">
                  Confirm the full principal place of business against the GST
                  certificate before production use.
                </p>
              </Panel>
            </>
          )}
          {section === "contact" && (
            <>
              <Panel title="Business contact details">
                <div className="form-grid">
                  {fields([
                    [
                      "phone1",
                      "Phone 1",
                      "10–15 digits; optional + country prefix.",
                    ],
                    ["phone2", "Phone 2"],
                    ["email", "Official email"],
                    ["whatsapp", "Official WhatsApp"],
                    ["website", "Website URL"],
                  ])}
                </div>
              </Panel>
              <Panel title="Public address">
                <div className="form-grid">
                  {fields([
                    ["addressLine1", "Address line 1"],
                    ["addressLine2", "Address line 2"],
                    ["city", "City"],
                    ["district", "District"],
                    ["pincode", "Pincode"],
                  ])}
                </div>
              </Panel>
              <p className="callout">
                Enter the phone numbers and registered address after the
                business confirms them. Contact fields start blank.
              </p>
            </>
          )}
          {section === "website" && (
            <>
              <Panel title="Website configuration">
                <div className="form-grid">
                  <Field label="Site name">
                    <input
                      value={s.site.siteName}
                      onChange={(e) =>
                        setValue({
                          ...s,
                          site: { ...s.site, siteName: e.target.value },
                        })
                      }
                    />
                  </Field>
                  <Field label="Website URL">
                    <input
                      type="url"
                      value={s.site.websiteUrl}
                      onChange={(e) =>
                        setValue({
                          ...s,
                          site: { ...s.site, websiteUrl: e.target.value },
                        })
                      }
                    />
                  </Field>
                  <label className="check wide">
                    <input
                      type="checkbox"
                      checked={s.site.publicContacts}
                      onChange={(e) =>
                        setValue({
                          ...s,
                          site: { ...s.site, publicContacts: e.target.checked },
                        })
                      }
                    />
                    Include contact and address fields in the public
                    configuration
                  </label>
                </div>
              </Panel>
              <Panel title="Default SEO">
                <SeoFields
                  value={s.site.defaultSeo}
                  onChange={(seo) =>
                    setValue({ ...s, site: { ...s.site, defaultSeo: seo } })
                  }
                />
              </Panel>
              <Panel title="Analytics-ready metadata">
                <div className="form-grid">
                  <Field label="GA4 measurement ID">
                    <input
                      value={s.site.analyticsMeasurementId}
                      placeholder="G-XXXXXXXXXX"
                      onChange={(e) =>
                        setValue({
                          ...s,
                          site: {
                            ...s.site,
                            analyticsMeasurementId: e.target.value,
                          },
                        })
                      }
                    />
                  </Field>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={s.site.analyticsEnabled}
                      onChange={(e) =>
                        setValue({
                          ...s,
                          site: {
                            ...s.site,
                            analyticsEnabled: e.target.checked,
                          },
                        })
                      }
                    />
                    Enable analytics metadata
                  </label>
                </div>
                <p className="panel-note">
                  This stores configuration only. The website does not inject
                  tracking scripts or fabricate visitor statistics.
                </p>
              </Panel>
            </>
          )}
          {section === "brand" && (
            <>
              <Panel title="Approved brand assets">
                <div className="brand-preview">
                  <MediaImage id={s.site.logoId} />
                </div>
                <div className="form-grid">
                  <Field label="Website logo">
                    <select
                      value={s.site.logoId}
                      onChange={(e) =>
                        setValue({
                          ...s,
                          site: { ...s.site, logoId: e.target.value },
                        })
                      }
                    >
                      {w.media
                        .filter((m) => m.type === "logo")
                        .map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.fileName}
                          </option>
                        ))}
                    </select>
                  </Field>
                  <Field label="Favicon">
                    <select
                      value={s.site.faviconId}
                      onChange={(e) =>
                        setValue({
                          ...s,
                          site: { ...s.site, faviconId: e.target.value },
                        })
                      }
                    >
                      {w.media
                        .filter((m) => m.type === "logo")
                        .map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.fileName}
                          </option>
                        ))}
                    </select>
                  </Field>
                </div>
                <p className="panel-note">
                  The approved H + flask artwork is preserved exactly, including
                  its existing descriptor. The confirmed trade name is displayed
                  separately. Updating the logo artwork requires a separately
                  approved brand change.
                </p>
              </Panel>
              <Panel title="Identity tokens">
                <div className="brand-swatches">
                  {[
                    ["Deep navy", brand.navy],
                    ["Scientific teal", brand.teal],
                    ["White", brand.white],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <span style={{ background: value }} />
                      <strong>{label}</strong>
                      <small>{value}</small>
                    </div>
                  ))}
                </div>
                <p className="panel-note">
                  Typography: {brand.font}. Color and typography tokens are
                  shared; this workspace does not allow arbitrary theme code.
                </p>
              </Panel>
            </>
          )}
        </div>
        <aside>
          <Panel title="Shared configuration">
            <div className="stack">
              <ShieldCheck size={26} className="teal" />
              <strong>{w.settings.business.tradeName}</strong>
              <p className="small-text muted">
                Admin screens read the same settings record. Public projections
                omit legal name, GSTIN and PAN. Publishing creates a separate
                public-safe snapshot.
              </p>
              <Status
                value={
                  w.settings.revision === w.settings.publishedRevision
                    ? "Published"
                    : "Draft"
                }
              />
              <small>Revision {w.settings.revision}</small>
            </div>
          </Panel>
          <Panel title="Deployment boundary">
            <p className="small-text muted">
              Published public settings are read by the website. Legal and financial settings remain private; Billing controls its document and tax settings.
            </p>
            <Link className="text-link" href="/publishing">
              Review published values →
            </Link>
          </Panel>
        </aside>
      </div>
      <div className="form-bottom">
        <span className="muted">
          {dirty ? "Unsaved changes" : "Configuration saved"}
        </span>
        <button className="button" disabled={busy} onClick={() => void save()}>
          <Save size={16} />
          Save changes
        </button>
      </div>
    </>
  );
}
function Users() {
  const { workspace: w, session } = useWorkspace();
  const [editing, setEditing] = useState<AdminUser>();
  if(!session.demo) return <><PageHeader title="Users & roles" description="Authorized access to the Hitech workspace." /><Panel title="Owner"><p>{session.name} · Owner</p><p>Product publishing, enquiries, content, settings and billing access are verified by the server. Credential rotation signs out all existing sessions.</p></Panel></>;
  return (
    <>
      <PageHeader
        title="Users & roles"
        description="Explore permissions with sample identities. No invitations or real accounts are created."
        actions={
          <button
            className="button"
            onClick={() =>
              setEditing({
                id: uniqueId("demo-user"),
                name: "",
                email: "",
                role: "Viewer",
                active: true,
                demo: true,
              })
            }
          >
            <Plus size={16} />
            Add demo user
          </button>
        }
      />
      <p className="callout">
        This is a role-permissions demonstration. Production requires Cognito
        identity verification, MFA policies and server-side authorization.
      </p>
      <Panel title="Demo workspace users">
        <DataTable
          rows={w.users}
          search={(u) => `${u.name} ${u.email} ${u.role}`}
          columns={[
            {
              key: "name",
              title: "User",
              primary: true,
              value: (u) => u.name,
              render: (u) => (
                <div className="record-name">
                  <strong>{u.name}</strong>
                  <small>{u.email || "No email configured"}</small>
                </div>
              ),
            },
            { key: "role", title: "Role", value: (u) => u.role },
            {
              key: "status",
              title: "Status",
              value: (u) => (u.active ? "Active" : "Inactive"),
              render: (u) => (
                <Status value={u.active ? "Active" : "Inactive"} />
              ),
            },
            {
              key: "actions",
              title: "Actions",
              value: (u) => u.id,
              render: (u) => (
                <button className="text-link" onClick={() => setEditing(u)}>
                  Edit user →
                </button>
              ),
            },
          ]}
        />
      </Panel>
      <Panel title="Permission matrix">
        <div className="table-scroll permission-table">
          <table>
            <thead>
              <tr>
                <th>Permission</th>
                {roles.map((r) => (
                  <th key={r}>{r}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {permissions.map((p) => (
                <tr key={p}>
                  <th>{p.replaceAll(".", " · ")}</th>
                  {roles.map((r) => (
                    <td key={r}>
                      {rolePermissions[r].includes(p) ? (
                        <Check
                          aria-label="Allowed"
                          size={17}
                          className="teal"
                        />
                      ) : (
                        <Minus
                          aria-label="Not allowed"
                          size={15}
                          className="muted"
                        />
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      {editing && (
        <UserEditor
          key={editing.id}
          initial={editing}
          onClose={() => setEditing(undefined)}
        />
      )}
    </>
  );
}
function UserEditor({
  initial,
  onClose,
}: {
  initial: AdminUser;
  onClose: () => void;
}) {
  const { run, notify, busy, session } = useWorkspace();
  const [u, setUser] = useState(initial);
  const [error, setError] = useState("");
  const save = async () => {
    try {
      await run({ type: "user.save", user: u });
      notify("Demo user permissions saved.");
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed.");
    }
  };
  return (
    <Modal title="Demo user" onClose={onClose}>
      <ErrorSummary message={error} />
      <div className="stack">
        <Field label="Display name *">
          <input
            value={u.name}
            maxLength={150}
            onChange={(e) => setUser({ ...u, name: e.target.value })}
          />
        </Field>
        <Field label="Sample email (optional)">
          <input
            type="email"
            value={u.email}
            onChange={(e) => setUser({ ...u, email: e.target.value })}
          />
        </Field>
        <Field label="Role">
          <select
            disabled={u.id === session.id}
            value={u.role}
            onChange={(e) => setUser({ ...u, role: e.target.value as Role })}
          >
            {roles.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </Field>
        <label className="check">
          <input
            disabled={u.id === session.id}
            type="checkbox"
            checked={u.active}
            onChange={(e) => setUser({ ...u, active: e.target.checked })}
          />
          Active user
        </label>
        <p className="small-text muted">
          No password is stored and no invitation is sent. At least one active
          Owner is required.
        </p>
        <button className="button" disabled={busy} onClick={() => void save()}>
          Save demo user
        </button>
      </div>
    </Modal>
  );
}
