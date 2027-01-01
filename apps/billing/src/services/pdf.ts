import {
  PDFDocument,
  rgb,
  pushGraphicsState,
  popGraphicsState,
  concatTransformationMatrix,
  type PDFFont,
  type PDFPage,
  type RGB,
} from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import type { BillingDocument, Workspace } from "../domain/types";
import { documentLabels } from "../domain/types";
import { money } from "../domain/dates";
import { status } from "../domain/selectors";
import { statusText, statusTone, type Tone } from "../domain/status-tone";
import { documentContent } from "./document-content";
export interface PdfAssets {
  regular: Uint8Array;
  semibold: Uint8Array;
  logo: string;
}
const PAGE_W = 595.28,
  PAGE_H = 841.89,
  LEFT = 36,
  WIDTH = PAGE_W - LEFT * 2,
  BOTTOM = 55;
const navy = rgb(11 / 255, 43 / 255, 69 / 255),
  teal = rgb(8 / 255, 124 / 255, 128 / 255),
  muted = hex("#526a79"),
  rule = rgb(0.88, 0.92, 0.94),
  grandFill = rgb(0.91, 0.96, 0.95);
/** The same status colours the screen uses. */
const toneColor: Record<Tone, RGB> = {
  success: hex("#1f6b43"),
  info: hex("#1d5f9e"),
  warning: hex("#8a5a00"),
  danger: hex("#a8393e"),
  neutral: muted,
};
/** Printable width between the page margins. */
export const PDF_CONTENT_WIDTH = WIDTH;
const fixedColumns = [
  { label: "#", width: 20 },
  { label: "Description", width: 176 },
  { label: "HSN", width: 46 },
  { label: "Qty", width: 42, right: true },
  { label: "Rate", width: 68, right: true },
  { label: "Disc.", width: 34, right: true },
  { label: "GST", width: 32, right: true },
];
/** The amount column takes what the others leave, so the table always fills the page width exactly. */
export const PDF_ITEM_COLUMNS: {
  label: string;
  width: number;
  right?: boolean;
}[] = [
  ...fixedColumns,
  {
    label: "Amount",
    width: WIDTH - fixedColumns.reduce((n, column) => n + column.width, 0),
    right: true,
  },
];
export const PDF_TABLE_HEADER_SIZE = 7.5;
function hex(value: string) {
  return rgb(
    parseInt(value.slice(1, 3), 16) / 255,
    parseInt(value.slice(3, 5), 16) / 255,
    parseInt(value.slice(5, 7), 16) / 255,
  );
}
function drawLogo(
  page: PDFPage,
  svg: string,
  x: number,
  top: number,
  width: number,
) {
  const viewBox = svg
      .match(/viewBox="([^"]+)"/)?.[1]
      .split(/\s+/)
      .map(Number),
    scale = width / (viewBox?.[2] || 392);
  // Only the trusted, local, path-only Hitech logo is consumed here. No SVG scripts, remote resources or fonts.
  for (const match of svg.matchAll(/<path\b([^>]+)\/?\s*>/g)) {
    const attrs = Object.fromEntries(
      [...match[1].matchAll(/([\w-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]),
    );
    if (!attrs.d) continue;
    const translate = attrs.transform
        ?.match(/translate\(([^)]+)\)/)?.[1]
        .split(/[ ,]+/)
        .map(Number) || [0, 0],
      s = attrs.transform
        ?.match(/scale\(([^)]+)\)/)?.[1]
        .split(/[ ,]+/)
        .map(Number) || [1, 1];
    page.pushOperators(
      pushGraphicsState(),
      concatTransformationMatrix(
        scale * s[0],
        0,
        0,
        scale * (s[1] ?? s[0]),
        x + scale * translate[0],
        top - scale * (translate[1] || 0),
      ),
    );
    page.drawSvgPath(attrs.d, {
      x: 0,
      y: 0,
      color: attrs.fill?.startsWith("#") ? hex(attrs.fill) : navy,
    });
    page.pushOperators(popGraphicsState());
  }
}
interface Row {
  text: string;
  size: number;
  bold?: boolean;
  color?: RGB;
  /** Space above the row. */
  gap?: number;
}
export async function createDocumentPdf(
  w: Workspace,
  d: BillingDocument,
  assets: PdfAssets,
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const regular = await pdf.embedFont(assets.regular, { subset: true }),
    semibold = await pdf.embedFont(assets.semibold, { subset: true });
  const c = documentContent(w, d),
    label = documentLabels[d.kind],
    number = d.number || "Draft";
  pdf.setTitle(`${label} ${d.number}`);
  pdf.setAuthor(c.business.name);
  pdf.setSubject("Demo document — not for accounting use");
  let page!: PDFPage;
  let y = 0;
  const fontOf = (bold = false) => (bold ? semibold : regular);
  const clean = (value: string) =>
    value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
  function text(
    value: string,
    x: number,
    at: number,
    size = 9,
    bold = false,
    color = navy,
    align: "left" | "right" = "left",
  ) {
    const font = fontOf(bold),
      safe = clean(value);
    page.drawText(safe, {
      x: align === "right" ? x - font.widthOfTextAtSize(safe, size) : x,
      y: at,
      size,
      font,
      color,
    });
  }
  function wrap(
    value: string,
    width: number,
    size = 9,
    font: PDFFont = regular,
  ) {
    const lines: string[] = [];
    for (const paragraph of clean(value).replace(/\r/g, "").split("\n")) {
      let line = "";
      for (const word of paragraph.split(/\s+/)) {
        if (!word) continue;
        const candidate = line ? `${line} ${word}` : word;
        if (font.widthOfTextAtSize(candidate, size) <= width) {
          line = candidate;
          continue;
        }
        if (line) {
          lines.push(line);
          line = "";
        }
        if (font.widthOfTextAtSize(word, size) <= width) line = word;
        else {
          for (const char of word) {
            if (font.widthOfTextAtSize(line + char, size) > width && line) {
              lines.push(line);
              line = "";
            }
            line += char;
          }
        }
      }
      lines.push(line);
    }
    return lines;
  }
  function line(at: number, color = rule, thickness = 0.5) {
    page.drawLine({
      start: { x: LEFT, y: at },
      end: { x: PAGE_W - LEFT, y: at },
      color,
      thickness,
    });
  }
  function startPage(first = false) {
    page = pdf.addPage([PAGE_W, PAGE_H]);
    text(
      "DEMO DOCUMENT · NOT FOR ACCOUNTING USE",
      LEFT,
      813,
      7,
      false,
      muted,
    );
    drawLogo(page, assets.logo, LEFT, first ? 800 : 802, first ? 138 : 92);
    if (first) {
      y = 748;
      return;
    }
    // Later pages repeat enough to identify a loose sheet.
    text(`${label} ${number}`, PAGE_W - LEFT, 786, 9, true, navy, "right");
    line(770);
    y = 752;
  }
  function ensure(height: number) {
    if (y - height < BOTTOM) startPage();
  }
  function paragraph(row: Row, width = WIDTH) {
    y -= row.gap || 0;
    for (const v of wrap(row.text, width, row.size, fontOf(row.bold))) {
      ensure(row.size + 7);
      text(v, LEFT, y, row.size, row.bold, row.color);
      y -= row.size + 5;
    }
  }
  const heightOf = (rows: Row[], width: number) =>
    rows.reduce(
      (n, r) =>
        n +
        (r.gap || 0) +
        wrap(r.text, width, r.size, fontOf(r.bold)).length * (r.size + 5),
      0,
    );
  function stack(rows: Row[], x: number, from: number, width: number) {
    let at = from;
    for (const row of rows) {
      at -= row.gap || 0;
      for (const v of wrap(row.text, width, row.size, fontOf(row.bold))) {
        text(v, x, at, row.size, row.bold, row.color);
        at -= row.size + 5;
      }
    }
    return at;
  }
  /** Two columns that wrap inside their own width. Text too tall for the page runs full width instead, so nothing overlaps. */
  function columns(left: Row[], right: Row[], leftWidth = 270) {
    const rightX = LEFT + leftWidth + 24,
      rightWidth = PAGE_W - LEFT - rightX,
      height = Math.max(heightOf(left, leftWidth), heightOf(right, rightWidth));
    if (height <= Math.min(y - BOTTOM, 430)) {
      const from = y;
      y = Math.min(
        stack(left, LEFT, from, leftWidth),
        stack(right, rightX, from, rightWidth),
      );
    } else for (const row of [...left, ...right]) paragraph(row);
  }
  startPage(true);
  const currentStatus = status(w, d),
    titleX = PAGE_W - LEFT,
    titleWidth = 228;
  // Title block, right aligned beside the business details.
  let titleY = 783;
  text(label, titleX, titleY, 17, true, navy, "right");
  titleY -= 19;
  for (const v of wrap(number, titleWidth, 10, semibold)) {
    text(v, titleX, titleY, 10, true, navy, "right");
    titleY -= 14;
  }
  for (const v of c.dates) {
    text(v, titleX, titleY, 8, false, muted, "right");
    titleY -= 13;
  }
  text(
    statusText(currentStatus).toUpperCase(),
    titleX,
    titleY - 1,
    7.5,
    true,
    toneColor[statusTone(currentStatus)],
    "right",
  );
  titleY -= 14;
  const business: Row[] = [
    { text: c.business.name, size: 10.5, bold: true, color: navy },
    ...c.businessLines.map((v) => ({ text: v, size: 8, color: muted })),
  ];
  const businessWidth = WIDTH - titleWidth - 20;
  if (heightOf(business, businessWidth) <= 300)
    y = stack(business, LEFT, y, businessWidth);
  else {
    y = Math.min(y, titleY - 8);
    for (const row of business) paragraph(row);
  }
  y = pdf.getPageCount() === 1 ? Math.min(y, titleY) - 2 : y - 2;
  line(y, teal, 1.5);
  y -= 20;
  const heading = (v: string, gap = 0): Row => ({
      text: v.toUpperCase(),
      size: 7,
      bold: true,
      color: muted,
      gap,
    }),
    body = (v: string): Row => ({ text: v, size: 8, color: muted });
  columns(
    [
      heading(c.partyHeading),
      {
        text: c.party?.name || "Contact not selected",
        size: 10,
        bold: true,
        color: navy,
        gap: 3,
      },
      ...[
        d.billingAddress || c.party?.billingAddress,
        c.party?.gstin ? `GSTIN: ${c.party.gstin}` : "",
        c.party?.phone,
      ]
        .filter((v): v is string => !!v)
        .map(body),
    ],
    [
      ...(c.details.length ? [heading("Document details")] : []),
      ...c.details.map(body),
      ...(c.shipTo
        ? [heading("Ship to", c.details.length ? 7 : 0), body(c.shipTo)]
        : []),
    ],
  );
  y -= 14;
  function tableHeader() {
    ensure(35);
    page.drawRectangle({
      x: LEFT,
      y: y - 9,
      width: WIDTH,
      height: 22,
      color: navy,
    });
    let x = LEFT;
    for (const column of PDF_ITEM_COLUMNS) {
      text(
        column.label,
        column.right ? x + column.width - 5 : x + 4,
        y - 1,
        PDF_TABLE_HEADER_SIZE,
        true,
        rgb(1, 1, 1),
        column.right ? "right" : "left",
      );
      x += column.width;
    }
    y -= 27;
  }
  tableHeader();
  d.items.forEach((item, index) => {
    const batch = w.batches.find((b) => b.id === item.batchId),
      values = [
        String(index + 1),
        [item.name, item.description, batch ? `Lot: ${batch.lot}` : ""]
          .filter(Boolean)
          .join("\n"),
        item.hsn || "—",
        `${item.quantityMilli / 1000}\n${item.unit}`,
        money(item.ratePaise),
        `${item.discountBps / 100}%`,
        d.taxPolicy.enabled ? `${item.taxBps / 100}%` : "—",
        `${money(c.total.lines[index].total)}\nNet ${money(c.total.lines[index].taxable)}`,
      ],
      nameLines = wrap(item.name, PDF_ITEM_COLUMNS[1].width - 9, 7.5, semibold)
        .length,
      cells = values.map((v, i) => {
        const column = PDF_ITEM_COLUMNS[i],
          room = column.width - 9,
          bold = i === 1 || i === 7;
        // A very large figure shrinks to stay on one line rather than breaking in the middle.
        const size = column.right
          ? Math.max(
              5.5,
              Math.min(
                7.5,
                ...v
                  .split("\n")
                  .map(
                    (t) =>
                      (7.5 * room) /
                      Math.max(room, fontOf(bold).widthOfTextAtSize(t, 7.5)),
                  ),
              ),
            )
          : 7.5;
        return { lines: wrap(v, room + 0.01, size, fontOf(bold)), size };
      }),
      count = Math.max(...cells.map((cell) => cell.lines.length)),
      rowHeight = count * 11 + 7;
    if (rowHeight <= PAGE_H - 210 && y - rowHeight < BOTTOM) {
      startPage();
      tableHeader();
    }
    for (let row = 0; row < count; row++) {
      if (y - 14 < BOTTOM) {
        startPage();
        tableHeader();
        text(`Item ${index + 1} continued`, LEFT + 4, y, 7, false, muted);
        y -= 13;
      }
      let x = LEFT;
      cells.forEach((cell, i) => {
        const column = PDF_ITEM_COLUMNS[i],
          strong = (i === 1 && row < nameLines) || (i === 7 && row === 0);
        if (cell.lines[row])
          text(
            cell.lines[row],
            column.right ? x + column.width - 5 : x + 4,
            y,
            cell.size,
            strong,
            row > 0 && !strong ? muted : navy,
            column.right ? "right" : "left",
          );
        x += column.width;
      });
      y -= 11;
    }
    line(y + 5);
    y -= 7;
  });
  y -= 14;
  const totalsX = 314,
    totalsHeight = c.summary.length * 19 + 17;
  ensure(totalsHeight);
  const totalsTop = y,
    totalsPage = page;
  for (const [name, value] of c.summary) {
    const grand = name === "Grand total";
    if (grand) y -= 3;
    if (grand)
      page.drawRectangle({
        x: totalsX,
        y: y - 6,
        width: PAGE_W - LEFT - totalsX,
        height: 20,
        color: grandFill,
      });
    text(name, totalsX + 7, y, grand ? 9 : 8, grand, grand ? teal : muted);
    text(
      value,
      PAGE_W - LEFT - 7,
      y,
      grand ? 11 : 9,
      true,
      grand ? teal : navy,
      "right",
    );
    y -= grand ? 22 : 19;
  }
  const notes: Row[] = [
      ...(d.notes ? [heading("Notes"), body(d.notes)] : []),
      ...(c.bank.length
        ? [
            heading("Payment details", d.notes ? 10 : 0),
            ...c.bank.map(([k, v]) => body(`${k}: ${v}`)),
          ]
        : []),
    ],
    terms: Row[] = d.terms
      ? [heading("Terms & conditions"), body(d.terms)]
      : [];
  // Notes sit beside the totals, as on screen, whenever they fit there.
  const notesWidth = totalsX - LEFT - 24;
  if (notes.length) {
    if (
      page === totalsPage &&
      heightOf(notes, notesWidth) <= totalsTop - BOTTOM
    )
      y = Math.min(y, stack(notes, LEFT, totalsTop, notesWidth));
    else {
      y -= 12;
      ensure(35);
      for (const row of notes) paragraph(row);
    }
  }
  if (terms.length) {
    y -= 12;
    ensure(35);
    for (const row of terms) paragraph(row);
  }
  ensure(95);
  y -= 24;
  const signer = wrap(`For ${c.business.name}`, WIDTH, 8, semibold);
  for (const v of signer) {
    text(v, PAGE_W - LEFT, y, 8, true, navy, "right");
    y -= 12;
  }
  y -= 36;
  text(
    c.business.signature || "Authorized signatory",
    PAGE_W - LEFT,
    y,
    8,
    false,
    muted,
    "right",
  );
  if (c.business.footer) {
    y -= 25;
    paragraph({ text: c.business.footer, size: 7.5, color: muted });
  }
  const pages = pdf.getPages();
  pages.forEach((p, index) => {
    page = p;
    line(42);
    text(c.business.website || c.business.name, LEFT, 27, 7, false, muted);
    text(
      `Demo workspace · Page ${index + 1} of ${pages.length}`,
      PAGE_W - LEFT,
      27,
      7,
      false,
      muted,
      "right",
    );
  });
  return pdf.save();
}
export async function downloadDocumentPdf(w: Workspace, d: BillingDocument) {
  const c = documentContent(w, d);
  const urls = [
    "/fonts/manrope-regular.ttf",
    "/fonts/manrope-semibold.ttf",
    c.logo,
  ];
  const responses = await Promise.all(urls.map((url) => fetch(url)));
  if (responses.some((r) => !r.ok))
    throw new Error(
      "A local PDF font or logo could not be loaded. Retry after reloading this page.",
    );
  const [regular, semibold, logo] = await Promise.all([
    responses[0].arrayBuffer(),
    responses[1].arrayBuffer(),
    responses[2].text(),
  ]);
  const bytes = await createDocumentPdf(w, d, {
    regular: new Uint8Array(regular),
    semibold: new Uint8Array(semibold),
    logo,
  });
  const url = URL.createObjectURL(
      new Blob([new Uint8Array(bytes)], { type: "application/pdf" }),
    ),
    a = document.createElement("a");
  a.href = url;
  a.download = `${d.number.replaceAll("/", "-") || "draft"}.pdf`;
  document.body.append(a);
  a.click();
  a.remove();
  return url;
}
