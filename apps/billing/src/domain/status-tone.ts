/** Presentation only. Stored status values are never changed here. */
export type Tone = "success" | "info" | "warning" | "danger" | "neutral";

const tones: Record<Tone, readonly string[]> = {
  success: ["paid", "active", "received", "accepted"],
  info: ["sent", "issued", "converted", "recorded", "made"],
  warning: [
    "partially-paid",
    "partly-paid",
    "partially-received",
    "low-stock",
    "near-expiry",
  ],
  danger: ["overdue", "expired", "rejected", "cancelled", "quarantined"],
  neutral: ["draft", "archived", "opening", "voided", "empty"],
};
const toneByStatus = new Map(
  (Object.keys(tones) as Tone[]).flatMap((tone) =>
    tones[tone].map((status) => [status, tone] as const),
  ),
);
const key = (status: string) =>
  status.trim().toLowerCase().replace(/[\s_]+/g, "-");

/** An unrecognised status is neutral, never a warning. */
export const statusTone = (status: string): Tone =>
  toneByStatus.get(key(status)) ?? "neutral";

/** Seven movement types, seven looks: related return types use the outlined form. */
const movements: Record<string, { tone: Tone; outline: boolean }> = {
  opening: { tone: "neutral", outline: false },
  purchase: { tone: "success", outline: false },
  "purchase-return": { tone: "success", outline: true },
  sale: { tone: "info", outline: false },
  "sales-return": { tone: "info", outline: true },
  adjustment: { tone: "warning", outline: false },
  reversal: { tone: "danger", outline: false },
};
export const movementTone = (type: string) =>
  movements[type] ?? { tone: "neutral" as Tone, outline: true };

/** "partially-paid" reads "partially paid"; CSS adds the leading capital. */
export const statusText = (status: string) => status.replaceAll("-", " ");
export const sentence = (value: string) =>
  value.charAt(0).toUpperCase() + value.slice(1);
export const statusLabel = (status: string) => sentence(statusText(status));
