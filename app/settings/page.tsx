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
      <PageHeading title="Settings" />
      <section>
        <div className="section-heading"><h2>Clinic</h2></div>
        <dl className="details">
          <div><dt>Name</dt><dd>Sugam Homeo</dd></div>
          <div><dt>Address</dt><dd>176, Trichy Main Rd, next to Swarnam General Store, Sendarapatti, Gugai, Salem (M.Corp.), Tamil Nadu 636006</dd></div>
          <div><dt>Phone</dt><dd>9343711359, 7204744400</dd></div>
          <div><dt>Time zone</dt><dd>Asia/Kolkata</dd></div>
        </dl>
      </section>
      <section>
        <div className="section-heading"><h2>Connections</h2></div>
        <dl className="details">
          <Connection name="Database and sign-in" connected={connections.supabase} fallback="Not reachable" />
          <Connection name="Sarvam voice notes" connected={connections.sarvam} fallback="API key required" />
        </dl>
      </section>
    </AppShell>
  );
}

function Connection({ name, connected, fallback }: { name: string; connected: boolean; fallback: string }) {
  return <div><dt>{name}</dt><dd className={connected ? undefined : "due"}>{connected ? "Connected" : fallback}</dd></div>;
}
