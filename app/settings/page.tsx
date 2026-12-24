"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell, PageHeading } from "@/components/app-shell";
import { supabase } from "@/lib/supabase";

export default function SettingsPage() {
  const router = useRouter();
  const [connections, setConnections] = useState({ supabase: false, sarvam: false });

  useEffect(() => {
    async function checkAccess() {
      if (!supabase) return;
      const { data: session } = await supabase.auth.getSession();
      if (!session.session) { router.replace("/login"); return; }
      const { data: profile } = await supabase.from("profiles").select("role").eq("id", session.session.user.id).maybeSingle();
      if (profile?.role !== "doctor") { router.replace("/pharmacy"); return; }
      const response = await fetch("/api/health");
      const health = await response.json().catch(() => null);
      if (health) setConnections({ supabase: Boolean(health.supabaseReachable), sarvam: Boolean(health.sarvamConfigured) });
    }
    checkAccess();
  }, [router]);

  return (
    <AppShell active="Settings">
      <PageHeading eyebrow="Practice setup" title="Settings" description="Your clinic details and service connections." />
        <div className="settings-grid">
          <section className="panel settings-card"><div className="panel-heading"><div><h2>Clinic profile</h2><p>Shown on patient-facing and operational records.</p></div></div><div className="settings-body"><div><span>Clinic</span><strong>Sugam Homeo</strong></div><div><span>Address</span><strong>176, Trichy Main Rd, next to Swarnam General Store, Sendarapatti, Gugai, Salem (M.Corp.), Tamil Nadu 636006</strong></div><div><span>Phone</span><strong>9343711359 · 7204744400</strong></div><div><span>Timezone</span><strong>Asia/Kolkata</strong></div></div></section>
          <section className="panel settings-card"><div className="panel-heading"><div><h2>Connections</h2><p>Live status of the services this app uses.</p></div></div><div className="settings-body"><Connection name="Database and sign-in" connected={connections.supabase} fallback="Not reachable" /><Connection name="Sarvam voice notes" connected={connections.sarvam} fallback="API key required" /></div></section>
        </div>
    </AppShell>
  );
}

function Connection({ name, connected, fallback }: { name: string; connected: boolean; fallback: string }) {
  return <div className="connection-row"><span className={`status-dot ${connected ? "" : "muted-dot"}`} /><strong>{name}</strong><span className={connected ? "connected" : "pending"}>{connected ? "Connected" : fallback}</span></div>;
}
