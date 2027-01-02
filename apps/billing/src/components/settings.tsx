"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import type { BusinessSettings, DocumentKind } from "../domain/types";
import { documentLabels } from "../domain/types";
import { audit } from "../services/commands";
import { emptyWorkspace, demoWorkspace } from "../data/demo";
import { authorize } from "../domain/permissions";
import { useWorkspace } from "./provider";
import { RecordForm, options, type FormField } from "./forms";
import { PageHeader, Panel } from "./ui";
export const settingsSections = [
  "profile",
  "tax",
  "documents",
  "numbering",
  "banking",
  "preferences",
  "workspace",
];
const fields: Record<string, FormField<BusinessSettings>[]> = {
  profile: [
    { key: "name", label: "Business display name", required: true },
    { key: "legalName", label: "Legal business name" },
    { key: "phone", label: "Phone" },
    { key: "email", label: "Email", type: "email" },
    { key: "address", label: "Business address", type: "textarea" },
    { key: "city", label: "City" },
    { key: "state", label: "State / UT" },
    {
      key: "stateCode",
      label: "State / UT code",
      hint: "Required to determine GST jurisdiction. Confirm before enabling GST.",
    },
    { key: "pincode", label: "Pincode" },
    { key: "country", label: "Country" },
    { key: "gstin", label: "GSTIN" },
    { key: "pan", label: "PAN" },
    { key: "website", label: "Website" },
    {
      key: "logo",
      label: "Document logo",
      type: "select",
      hint: "Documents print the compact logo with your business display name under it.",
      options: [
        { value: "/brand/hitech-logo.svg", label: "Primary Hitech logo" },
        {
          value: "/brand/hitech-logo-compact.svg",
          label: "Compact Hitech logo",
        },
      ],
    },
  ],
  tax: [
    { key: "gstEnabled", label: "Enable GST by default", type: "checkbox" },
    {
      key: "inclusive",
      label: "Rates include GST by default",
      type: "checkbox",
    },
    { key: "defaultTaxBps", label: "Default product GST (%)", type: "percent" },
    {
      key: "stateCode",
      label: "Business state / UT code",
      hint: "No business location is assumed by this demo.",
    },
    {
      key: "stateTaxLabel",
      label: "Local tax label",
      type: "select",
      options: options(["SGST", "UTGST"]),
    },
    {
      key: "rounding",
      label: "Document rounding",
      type: "select",
      options: [
        { value: "paise", label: "Nearest paise" },
        { value: "rupee", label: "Nearest rupee" },
      ],
    },
    {
      key: "financialYearStart",
      label: "Financial year starting month (1–12)",
      type: "integer",
      hint: "4 means April. Confirm the required accounting year.",
    },
  ],
  documents: [
    { key: "invoiceTerms", label: "Default invoice terms", type: "textarea" },
    {
      key: "quotationTerms",
      label: "Default quotation terms",
      type: "textarea",
    },
    { key: "notes", label: "Default document notes", type: "textarea" },
    { key: "footer", label: "Document footer", type: "textarea" },
    {
      key: "signature",
      label: "Signature label",
      hint: "Printed label only; no digital signature is applied.",
    },
    {
      key: "transportEnabled",
      label: "Show transport / delivery reference",
      type: "checkbox",
    },
  ],
  banking: [
    { key: "bankName", label: "Bank name" },
    { key: "accountName", label: "Account holder name" },
    { key: "accountNumber", label: "Account number" },
    { key: "ifsc", label: "IFSC" },
    { key: "branch", label: "Branch" },
    { key: "upi", label: "UPI ID" },
  ],
};
export function Settings({ section = "profile" }: { section?: string }) {
  const { w, session, run, runCommand, confirm } = useWorkspace(),
    nav = useRef<HTMLElement>(null);
  // On phones the sections scroll sideways; bring the current one into view.
  useEffect(() => {
    const bar = nav.current,
      tab = bar?.querySelector<HTMLElement>("[aria-current]");
    if (bar && tab)
      bar.scrollLeft =
        tab.offsetLeft - bar.offsetLeft - (bar.clientWidth - tab.offsetWidth) / 2;
  }, [section]);
  const title =
      {
        profile: "Business profile",
        tax: "Tax & financial year",
        documents: "Document preferences",
        numbering: "Document numbering",
        banking: "Bank & payment details",
        preferences: "Workspace preferences",
        workspace: session.demo ? "Demo workspace" : "Workspace",
      }[section] || "Settings";
  async function save(values: BusinessSettings) {
    await runCommand("saveSettings", values);
  }
  function exportData() {
    const url = URL.createObjectURL(
        new Blob([JSON.stringify(w, null, 2)], { type: "application/json" }),
      ),
      a = document.createElement("a");
    a.href = url;
    a.download = session.demo ? "hitech-demo-workspace.json" : "hitech-private-workspace.json";
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  return (
    <>
      <PageHeader
        title="Settings"
        section={title}
        eyebrow="Workspace configuration"
        description="Confirm business details before issuing documents."
      />
      <div className="settings-layout">
        <nav
          className="settings-nav no-print"
          aria-label="Settings sections"
          ref={nav}
        >
          {settingsSections.map((s) => (
            <Link
              key={s}
              href={`/settings/${s}`}
              className={section === s ? "active" : ""}
              aria-current={section === s ? "page" : undefined}
            >
              {
                {
                  profile: "Business profile",
                  tax: "Tax & financial year",
                  documents: "Documents",
                  numbering: "Numbering",
                  banking: "Banking",
                  preferences: "Preferences",
                  workspace: session.demo ? "Demo workspace" : "Workspace",
                }[s]
              }
            </Link>
          ))}
        </nav>
        <div className="settings-content">
          <Panel title={title}>
            {fields[section] ? (
              <RecordForm
                key={`${section}-${w.revision}`}
                initial={w.settings}
                fields={fields[section]}
                onSave={save}
              />
            ) : section === "numbering" ? (
              <div className="padded">
                <p className="notice">
                  Numbers are reserved when a draft is first saved and never
                  reused, including cancelled documents. Financial-year reset
                  always includes the year to prevent collisions.
                </p>
                {Object.entries(w.settings.numbering).map(([kind, rule]) => (
                  <div className="numbering-section" key={kind}>
                    <h3>{documentLabels[kind as DocumentKind]}</h3>
                    <RecordForm
                      key={`${kind}-${w.revision}`}
                      initial={rule}
                      fields={[
                        { key: "prefix", label: "Prefix", required: true },
                        {
                          key: "next",
                          label: "Next sequence",
                          type: "integer",
                        },
                        {
                          key: "padding",
                          label: "Minimum digits",
                          type: "integer",
                        },
                        {
                          key: "includeFY",
                          label: "Include financial year",
                          type: "checkbox",
                        },
                        {
                          key: "resetFY",
                          label: "Restart sequence each financial year",
                          type: "checkbox",
                        },
                      ]}
                      onSave={(v) =>
                        save({
                          ...w.settings,
                          numbering: { ...w.settings.numbering, [kind]: v },
                        })
                      }
                    />
                  </div>
                ))}
              </div>
            ) : section === "preferences" ? (
              <RecordForm
                key={w.revision}
                initial={{
                  paymentMethods: w.settings.paymentMethods.join("\n"),
                  expenseCategories: w.settings.expenseCategories.join("\n"),
                  nearExpiryDays: w.settings.nearExpiryDays,
                }}
                fields={[
                  {
                    key: "paymentMethods",
                    label: "Payment methods",
                    type: "textarea",
                    hint: "One per line.",
                  },
                  {
                    key: "expenseCategories",
                    label: "Expense categories",
                    type: "textarea",
                    hint: "One per line.",
                  },
                  {
                    key: "nearExpiryDays",
                    label: "Near-expiry warning (days)",
                    type: "integer",
                  },
                ]}
                onSave={(v) =>
                  save({
                    ...w.settings,
                    paymentMethods: [
                      ...new Set(
                        v.paymentMethods
                          .split("\n")
                          .map((x) => x.trim())
                          .filter(Boolean),
                      ),
                    ],
                    expenseCategories: [
                      ...new Set(
                        v.expenseCategories
                          .split("\n")
                          .map((x) => x.trim())
                          .filter(Boolean),
                      ),
                    ],
                    nearExpiryDays: v.nearExpiryDays,
                  })
                }
              />
            ) : !session.demo ? (
              <div className="workspace-settings padded"><h3>Secure shared workspace</h3><p>Saved records are stored in the private database. Export only to an approved secure location.</p><button onClick={exportData}>Export workspace JSON</button></div>
            ) : (
              <div className="workspace-settings padded">
                <span className="badge info">Demo workspace</span>
                <h3>Local to this browser</h3>
                <p>
                  Records are saved in this browser’s IndexedDB. They are not
                  synchronized to a server or shared with another device.
                  Clearing site data removes the local workspace.
                </p>
                <p>
                  Demo Admin is a demonstration session, not production
                  authentication. Do not use this workspace as your only copy of
                  real business records.
                </p>
                <button onClick={exportData}>Export workspace JSON</button>
                <hr />
                <h3>Sample workspace</h3>
                <p>
                  Restore the artificial example contacts, prices, quantities,
                  documents and payments. The 55 product names reflect the
                  approved public catalogue; commercial values are demonstration
                  values only.
                </p>
                <button
                  className="secondary"
                  onClick={() =>
                    confirm(
                      "Replace this workspace with sample data?",
                      "All current local records will be replaced. Export anything you want to keep first.",
                      () =>
                        run((w, s) => {
                          authorize(s, "settings.manage");
                          const revision = w.revision;
                          Object.assign(w, demoWorkspace(), { revision });
                          audit(
                            w,
                            s,
                            "Demo restored",
                            "settings",
                            "Sample data restored",
                          );
                        }, "Sample workspace restored"),
                      { label: "Replace with sample data", danger: true },
                    )
                  }
                >
                  Restore sample data
                </button>
                <hr />
                <h3>Start with an empty workspace</h3>
                <p>
                  Remove all records and return business settings to their blank
                  defaults. Known brand name and website are retained.
                </p>
                <button
                  className="secondary danger-text"
                  onClick={() =>
                    confirm(
                      "Clear this local workspace?",
                      "This replaces all contacts, products, documents and settings in this browser. Export your data before continuing.",
                      () =>
                        run((w, s) => {
                          authorize(s, "settings.manage");
                          const revision = w.revision;
                          Object.assign(w, emptyWorkspace(), { revision });
                          audit(
                            w,
                            s,
                            "Workspace cleared",
                            "settings",
                            "Empty demo workspace created",
                          );
                        }, "Empty workspace ready"),
                      { label: "Clear workspace", danger: true },
                    )
                  }
                >
                  Start empty
                </button>
              </div>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}
