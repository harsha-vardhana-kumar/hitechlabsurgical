import {
  LayoutDashboard,
  Package,
  Layers,
  Star,
  Images,
  FileText,
  Inbox,
  MessageSquare,
  FileSearch,
  ScanSearch,
  Settings2,
  Building2,
  Phone,
  Palette,
  Users,
  History,
  CloudUpload,
  type LucideIcon,
} from "lucide-react";
import type { Permission } from "@hitech/types/admin";
export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}
export interface NavGroup {
  title: string;
  items: NavItem[];
}
export const navGroups: NavGroup[] = [
  {
    title: "Overview",
    items: [{ label: "Dashboard", href: "/", icon: LayoutDashboard }],
  },
  {
    title: "Website",
    items: [
      { label: "Products", href: "/products", icon: Package },
      { label: "Categories", href: "/categories", icon: Layers },
      { label: "Featured products", href: "/featured", icon: Star },
      { label: "Media library", href: "/media", icon: Images },
      { label: "Pages & content", href: "/content", icon: FileText },
    ],
  },
  {
    title: "Enquiries",
    items: [
      { label: "Quote requests", href: "/enquiries/quotes", icon: Inbox },
      {
        label: "Contact enquiries",
        href: "/enquiries/contacts",
        icon: MessageSquare,
      },
    ],
  },
  {
    title: "Search visibility",
    items: [
      { label: "Page metadata", href: "/seo/pages", icon: FileSearch },
      { label: "Product SEO", href: "/seo/products", icon: ScanSearch },
    ],
  },
  {
    title: "Settings",
    items: [
      {
        label: "Business profile",
        href: "/settings/business",
        icon: Building2,
      },
      { label: "Contact information", href: "/settings/contact", icon: Phone },
      { label: "Website settings", href: "/settings/website", icon: Settings2 },
      { label: "Brand settings", href: "/settings/brand", icon: Palette },
      { label: "Users & roles", href: "/settings/users", icon: Users },
    ],
  },
  {
    title: "System",
    items: [
      { label: "Activity log", href: "/activity", icon: History },
      { label: "Publishing status", href: "/publishing", icon: CloudUpload },
    ],
  },
];
/** Permission each screen already asks for. Accepts record and filtered addresses too. */
export const routePermission = (href: string): Permission =>
  href.startsWith("/enquiries")
    ? "enquiries.manage"
    : href.startsWith("/settings/users")
      ? "users.manage"
      : href.startsWith("/settings") || href.startsWith("/featured")
        ? "settings.manage"
        : href.startsWith("/seo")
          ? "seo.manage"
          : href.startsWith("/content")
            ? "content.manage"
            : href.startsWith("/media")
              ? "media.manage"
              : href.startsWith("/activity") || href.startsWith("/publishing")
                ? "activity.view"
                : href.startsWith("/categories")
                  ? "categories.manage"
                  : href.startsWith("/products")
                    ? "products.manage"
                    : "dashboard.view";
/** Only groups that still hold at least one screen for this role. */
export function visibleGroups(
  allowed: (permission: Permission) => boolean,
): NavGroup[] {
  return navGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => allowed(routePermission(item.href))),
    }))
    .filter((group) => group.items.length > 0);
}
export const isActive = (href: string, pathname: string) =>
  href === "/" ? pathname === "/" : pathname.startsWith(href);
export const currentItem = (pathname: string) =>
  navGroups
    .flatMap((group) => group.items)
    .find((item) => isActive(item.href, pathname));
const contentNames: Record<string, string> = {
  home: "Homepage",
  about: "About Us",
  industries: "Industries",
  contact: "Contact",
  footer: "Footer",
};
/** Browser-tab title for a route. The layout adds the "· Hitech Admin" suffix. */
export function screenTitle(path: string[]): string {
  const [root, second, third] = path;
  const reference = (id: string) =>
    /^HL-\d+$/.test(id) ? `Product ${id}` : "Edit product";
  if (!root) return "Dashboard";
  if (root === "products" && second)
    return second === "new" ? "Add product" : reference(second);
  if (root === "categories" && second)
    return second === "new" ? "Add category" : "Edit category";
  if (root === "content" && second)
    return `${contentNames[second] ?? "Page"} content`;
  if (root === "enquiries" && third) {
    const kind = second === "quotes" ? "quote request" : "contact enquiry";
    return third === "new" ? `New sample ${kind}` : `Review ${kind}`;
  }
  return currentItem(`/${path.join("/")}`)?.label ?? "Page not found";
}
