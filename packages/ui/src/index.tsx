import type { ReactNode } from 'react';

export function SectionHeading({ eyebrow, title, children }: { eyebrow: string; title: string; children?: ReactNode }) {
  return <div className="section-heading"><p className="eyebrow">{eyebrow}</p><h2>{title}</h2>{children && <p className="section-description">{children}</p>}</div>;
}

export function Badge({ children }: { children: ReactNode }) {
  return <span className="badge">{children}</span>;
}

/** Host apps provide the status palette; semantic label stays reusable. */
export function StatusBadge({label,className=''}:{label:string;className?:string}) { return <span className={className}>{label}</span>; }

/**
 * Brand lockup: the existing mark plus the approved trade name as live text.
 * Styles live in packages/brand/src/tokens.css. The host passes its own image element.
 */
export function BrandLockup({ name, mark, inverse = false, className = '' }: { name: string; mark: ReactNode; inverse?: boolean; className?: string }) {
  const [lead, ...rest] = name.split(' ');
  return <span className={`brand-lockup${inverse ? ' is-inverse' : ''}${className ? ` ${className}` : ''}`}>{mark}<span className="brand-lockup-text"><span className="brand-lockup-name">{lead}</span>{' '}<span className="brand-lockup-line">{rest.join(' ')}</span></span></span>;
}
