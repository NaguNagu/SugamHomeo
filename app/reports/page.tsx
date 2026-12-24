"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell, PageHeading, Figure } from "@/components/app-shell";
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
      <PageHeading title="Reports" note="All clinic records to date" />
      {loadError && <p className="form-error page-error" role="alert">{loadError}</p>}
      <dl className="figures">
        <Figure label="Patients" value={metrics.patients} />
        <Figure label="Visits" value={metrics.visits} />
        <Figure label="Payments received" value={metrics.payments} />
        <Figure label="Payments due" value={metrics.outstanding} />
      </dl>
    </AppShell>
  );
}
