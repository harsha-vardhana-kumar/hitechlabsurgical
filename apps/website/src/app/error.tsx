'use client';
export default function WebsiteError({reset}:{reset:()=>void}) {
  return <section className="container section" role="alert"><h1>We couldn’t load this page.</h1><p>Please try again shortly. Your enquiry details have not been submitted.</p><button className="button button-primary" onClick={reset}>Try again</button></section>;
}
