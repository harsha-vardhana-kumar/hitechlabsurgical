import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

export default function NotFound() {
  return <div className="container not-found">
    <p className="eyebrow">PAGE NOT FOUND</p>
    <h1>Let’s get you back to the essentials.</h1>
    <p>The page or product you’re looking for could not be found.</p>
    <div className="button-row">
      <Link href="/products" className="button button-primary">Browse products <ArrowRight size={18} aria-hidden="true" /></Link>
      <Link href="/" className="button button-outline">Return to home</Link>
    </div>
  </div>;
}
