import Image from "next/image";
import { ReactNode } from "react";

export function AuthLayout({ kicker, headline, emphasis, tagline, eyebrow, title, description, children }: { kicker: string; headline: string; emphasis: string; tagline: string; eyebrow: string; title: string; description: string; children: ReactNode }) {
  return (
    <main className="login-shell">
      <div className="login-art"><div className="login-art-inner"><span className="art-kicker">{kicker}</span><p className="art-headline">{headline}<br /><em>{emphasis}</em></p><p>{tagline}</p><div className="art-line" /></div></div>
      <section className="login-panel">
        <div className="login-brand"><Image className="brand-logo" src="/sugam-logo.png" alt="Dr. Sugam, we care and cure" width={137} height={48} priority /><div><strong>Sugam Homeo</strong><span>Practice companion</span></div></div>
        <div className="login-copy"><span className="eyebrow">{eyebrow}</span><h1>{title}</h1><p>{description}</p></div>
        {children}
      </section>
    </main>
  );
}
