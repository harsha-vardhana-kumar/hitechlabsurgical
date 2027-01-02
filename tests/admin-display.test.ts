import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import type { Session, Role, Activity } from "@hitech/types/admin";
import { demoWorkspace } from "../apps/admin/src/data/demo";
import { can } from "../apps/admin/src/domain/permissions";
import { unpublished } from "../apps/admin/src/domain/projections";
import { execute } from "../apps/admin/src/services/commands";
import {
  catalogueReadiness,
  describeActivity,
  describeDetails,
  groupPending,
  lastEdited,
} from "../apps/admin/src/lib/display";
import {
  currentItem,
  navGroups,
  routePermission,
  screenTitle,
  visibleGroups,
} from "../apps/admin/src/lib/navigation";

const session = (role: Role): Session => ({
  id: `demo-${role}`,
  name: `Demo ${role}`,
  role,
  demo: true,
});
const visible = (role: Role) =>
  visibleGroups((permission) => can(session(role), permission));

test("each role sees exactly the screens its permissions allow, and no empty group", () => {
  const hrefs = (role: Role) =>
    visible(role).flatMap((g) => g.items.map((i) => i.href));
  const all = navGroups.flatMap((g) => g.items.map((i) => i.href));
  assert.equal(all.length, 17);
  assert.deepEqual(hrefs("Owner"), all);
  assert.deepEqual(
    hrefs("Admin"),
    all.filter((h) => h !== "/settings/users"),
  );
  assert.deepEqual(hrefs("Content Manager"), [
    "/",
    "/products",
    "/categories",
    "/media",
    "/content",
    "/seo/pages",
    "/seo/products",
    "/activity",
    "/publishing",
  ]);
  assert.deepEqual(hrefs("Sales"), [
    "/",
    "/enquiries/quotes",
    "/enquiries/contacts",
  ]);
  assert.deepEqual(hrefs("Viewer"), ["/"]);
  for (const role of [
    "Owner",
    "Admin",
    "Content Manager",
    "Sales",
    "Viewer",
  ] as Role[])
    assert.ok(visible(role).every((g) => g.items.length > 0));
});

test("record and filtered addresses need the same permission as their list", () => {
  assert.equal(routePermission("/products/HL-005"), "products.manage");
  assert.equal(routePermission("/products?filter=review"), "products.manage");
  assert.equal(routePermission("/categories/x"), "categories.manage");
  assert.equal(routePermission("/settings/users"), "users.manage");
  assert.equal(routePermission("/"), "dashboard.view");
  assert.equal(currentItem("/seo/pages")?.label, "Page metadata");
});

test("every screen has its own browser title", () => {
  const paths = [
    [],
    ["products"],
    ["products", "new"],
    ["products", "HL-005"],
    ["categories"],
    ["categories", "new"],
    ["categories", "reagents"],
    ["media"],
    ["featured"],
    ["enquiries", "quotes"],
    ["enquiries", "contacts"],
    ["enquiries", "quotes", "new"],
    ["enquiries", "contacts", "new"],
    ["enquiries", "quotes", "a"],
    ["enquiries", "contacts", "a"],
    ["content"],
    ["content", "home"],
    ["content", "about"],
    ["seo", "pages"],
    ["seo", "products"],
    ["settings", "business"],
    ["settings", "contact"],
    ["settings", "website"],
    ["settings", "brand"],
    ["settings", "users"],
    ["activity"],
    ["publishing"],
  ];
  const titles = paths.map(screenTitle);
  assert.equal(new Set(titles).size, paths.length);
  assert.ok(!titles.includes("Page not found"));
  assert.equal(screenTitle(["products", "HL-005"]), "Product HL-005");
});

test("activity codes read as sentences for every recorded command", () => {
  const w = demoWorkspace();
  const owner = session("Owner");
  const product = w.products.find((p) => p.id === "HL-005")!;
  const say = () => describeActivity(w, w.activity[0]);
  execute(w, owner, {
    type: "product.save",
    product,
    expectedRevision: product.revision,
  });
  assert.equal(say(), `Product ${product.name} updated`);
  assert.equal(describeDetails(w.activity[0].metadata), "Version 2");
  execute(w, owner, {
    type: "product.action",
    id: product.id,
    action: "review",
    expectedRevision: 2,
  });
  assert.equal(say(), `Product ${product.name} sent for review`);
  execute(w, owner, {
    type: "product.action",
    id: product.id,
    action: "archive",
    expectedRevision: 2,
    confirmed: true,
  });
  assert.equal(say(), `Product ${product.name} archived`);
  const category = w.categories[1];
  execute(w, owner, {
    type: "category.move",
    id: category.id,
    direction: 1,
    expectedRevision: category.revision,
  });
  assert.equal(say(), `Category ${category.name} reordered`);
  const page = w.pages[0];
  execute(w, owner, {
    type: "seo.save",
    entity: "page",
    id: page.id,
    seo: page.seo,
    expectedRevision: page.revision,
  });
  assert.equal(say(), `Search metadata for ${page.title} updated`);
  const enquiry = w.enquiries.find((e) => e.status === "New")!;
  execute(w, owner, {
    type: "enquiry.update",
    id: enquiry.id,
    status: "Contacted",
    assignedTo: "",
    internalNotes: "",
    expectedRevision: enquiry.revision,
  });
  assert.equal(say(), `Enquiry from ${enquiry.organisation} updated`);
  assert.equal(
    describeDetails(w.activity[0].metadata),
    "Status changed from New to Contacted",
  );
  execute(w, owner, {
    type: "settings.save",
    settings: w.settings,
    expectedRevision: w.settings.revision,
  });
  assert.equal(say(), "Business & website settings updated");
  assert.ok(w.activity.every((a) => !describeActivity(w, a).includes(".")));
});

test("activity text survives deleted records, uploads and unknown codes", () => {
  const w = demoWorkspace();
  const entry = (over: Partial<Activity>): Activity => ({
    id: "a",
    actor: "Demo Owner",
    actorId: "demo-owner",
    action: "product.updated",
    entity: "Product",
    entityId: "gone",
    timestamp: new Date().toISOString(),
    metadata: {},
    ...over,
  });
  assert.equal(describeActivity(w, entry({})), "Product gone updated");
  assert.equal(
    describeActivity(w, entry({ action: "stock.count_done" })),
    "Stock count done",
  );
  assert.equal(
    describeDetails({ mime: "image/webp", bytes: 87654 }),
    "WebP · 86 KB",
  );
  assert.equal(describeDetails({ reviewedBy: "QA" }), "reviewed by: QA");
});

test("pending groups hold every unpublished record once, with a usable link", () => {
  const w = demoWorkspace();
  w.categories[0].revision++;
  const groups = groupPending(w);
  const ids = groups.flatMap((g) => g.rows.map((r) => `${r.type}:${r.id}`));
  assert.deepEqual(
    [...ids].sort(),
    unpublished(w)
      .map((r) => `${r.type}:${r.id}`)
      .sort(),
  );
  assert.deepEqual(
    groups.map((g) => g.title),
    ["Settings", "Categories", "Pages", "Products"],
  );
  const category = groups[1].rows[0];
  assert.equal(category.href, `/categories/${w.categories[0].id}`);
  assert.equal(
    groups[3].rows.filter((r) => r.flagged).length,
    w.products.filter((p) => p.needsReview).length,
  );
});

test("dashboard counts follow the workspace and ignore archived products", () => {
  const w = demoWorkspace();
  const before = catalogueReadiness(w);
  assert.equal(before.total, w.products.length);
  w.products[0].status = "Archived";
  w.products[1].imageId = "media-laboratory";
  const after = catalogueReadiness(w);
  assert.equal(after.total, before.total - 1);
  assert.equal(after.images, before.images + 1);
  assert.equal(lastEdited(w.pages[0]), "Not edited yet");
  assert.match(
    lastEdited({ revision: 2, updatedAt: "2027-01-01T06:00:00.000Z" }),
    /^Edited 1 Jan 2027$/,
  );
});

test("admin interface source keeps its display rules", () => {
  const dir = "apps/admin/src/components/";
  const files = readdirSync(dir).map((f) => readFileSync(dir + f, "utf8"));
  const source = files.join("\n");
  assert.doesNotMatch(source, /\b55 (?:catalogue|products)/);
  assert.doesNotMatch(source, /padStart/);
  assert.doesNotMatch(source, /Ctrl\/Command|<select\s+multiple/);
  const css = readFileSync("apps/admin/src/app/globals.css", "utf8");
  const sizes = [...css.matchAll(/font-size:\s*([\d.]+)px/g)].map((m) => +m[1]);
  assert.ok(sizes.length > 50);
  assert.ok(Math.min(...sizes) >= 12);
});
