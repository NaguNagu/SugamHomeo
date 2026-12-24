import Image from "next/image";
import { ReactNode } from "react";

export function AuthLayout({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <div className="login-shell">
      <aside className="signboard">
        <Image src="/sugam-sign.png" alt="Dr. Sugam, we care and cure" width={459} height={131} priority />
        <address>
          <p>176, Trichy Main Road<br />Gugai, Salem 636006</p>
          <p>9343711359<br />7204744400</p>
          <p>Open 8 am to 8 pm</p>
        </address>
      </aside>
      <main className="login-panel">
        <h1>{title}</h1>
        {description && <p className="login-intro">{description}</p>}
        {children}
      </main>
    </div>
  );
}
