import Link from "next/link";
import { ScreenTitle } from "../components/ui";
export default function NotFound() {
  return (
    <div className="empty">
      <ScreenTitle name="Page not found" />
      <h1>Page not found</h1>
      <p>This workspace page does not exist.</p>
      <Link className="button" href="/dashboard">
        Return to overview
      </Link>
    </div>
  );
}
