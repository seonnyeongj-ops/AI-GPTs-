import type { ReactNode } from 'react';

export default function PageHero({ kicker, title, lead, meta, children }: { kicker: string; title: ReactNode; lead?: ReactNode; meta?: ReactNode; children?: ReactNode }) {
  return (
    <section className="fi-hero">
      <p className="fi-kicker">{kicker}</p>
      <h2>{title}</h2>
      {lead && <p className="fi-lead">{lead}</p>}
      {meta && <div className="fi-meta">{meta}</div>}
      {children}
    </section>
  );
}
