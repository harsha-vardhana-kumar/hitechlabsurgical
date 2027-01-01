import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RouteView } from "../../components/route-view";
import { screenTitle } from "../../lib/navigation";
type Props = { params: Promise<{ path?: string[] }> };
/** Title only: description and the no-index robots rule come from the root layout. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { path = [] } = await params;
  return { title: isScreen(path) ? screenTitle(path) : "Page not found" };
}
function isScreen(path: string[]) {
  const [root, second] = path;
  return (
    path.length === 0 ||
    (["products", "categories", "content"].includes(root) &&
      path.length <= 2) ||
    (["media", "featured", "activity", "publishing"].includes(root) &&
      path.length === 1) ||
    (root === "enquiries" &&
      ["quotes", "contacts"].includes(second) &&
      path.length <= 3) ||
    (root === "seo" &&
      ["products", "pages"].includes(second) &&
      path.length === 2) ||
    (root === "settings" &&
      ["business", "contact", "website", "brand", "users"].includes(second) &&
      path.length === 2)
  );
}
export default async function Page({ params }: Props) {
  const { path = [] } = await params;
  if (!isScreen(path)) notFound();
  return <RouteView path={path} />;
}
