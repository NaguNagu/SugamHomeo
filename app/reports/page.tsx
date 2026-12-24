"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell, PageHeading, Stat } from "@/components/app-shell";
import { firstOf, LOAD_ERROR, rupees } from "@/lib/format";
import { supabase } from "@/lib/supabase";

export default function ReportsPage() {
  const router = useRouter();
  const [metrics, setMetrics] = useState({ patients: "–", visits: "–", payments: "–", outstanding: "–" });
  const [loadError, setLoadError] = useState("");
  useEffect(() => {
    async function load() {
      if (!supabase) return;
      const { data: session } = await supabase.auth.getSession();
      if (!session.session) { router.replace("/login"); return; }
      const { data: profile } = await supabase.from("profiles").select("role").eq("id", session.session.user.id).maybeSingle();
      if (profile?.role !== "doctor") { router.replace("/pharmacy"); return; }
      const [patients, visits] = await Promise.all([
        supabase.from("patients").select("id", { count: "exact", head: true }),
        supabase.from("visits").select("prescriptions(medicine_value),payments(amount)", { count: "exact" }),
      ]);
      if (patients.error || visits.error) { setLoadError(LOAD_ERROR); return; }
      let received = 0;
      let outstanding = 0;
      for (const visit of visits.data as any[]) {
        const paid = (visit.payments || []).reduce((sum: number, payment: { amount: number }) => sum + Number(payment.amount || 0), 0);
        received += paid;
        outstanding += Math.max(0, Number(firstOf<any>(visit.prescriptions)?.medicine_value || 0) - paid);
      }
      setMetrics({ patients: String(patients.count ?? 0), visits: String(visits.count ?? 0), payments: rupees(received), outstanding: rupees(outstanding) });
    }
    load();
  }, [router]);
  return (
    <AppShell active="Reports">
      <PageHeading eyebrow="Practice insights" title="Reports" description="Totals across all of your clinic’s records." />
      {loadError && <p className="form-error page-error" role="alert">{loadError}</p>}
      <div className="stats-grid">
        <Stat label="Total patients" value={metrics.patients} detail="Registered in the clinic" icon="patients" tone="blue" />
        <Stat label="Total visits" value={metrics.visits} detail="All recorded visits" icon="calendar" tone="maroon" />
        <Stat label="Payments received" value={metrics.payments} detail="Across all visits" icon="payments" tone="green" />
        <Stat label="Outstanding" value={metrics.outstanding} detail="Medicine value not yet paid" icon="clock" tone="gold" />
      </div>
    </AppShell>
  );
}
