"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell, PageHeading, Figure } from "@/components/app-shell";
import { label, LOAD_ERROR, rupees } from "@/lib/format";
import { supabase } from "@/lib/supabase";

type Payment = { id: string; patient: string; patientId: string; visit: string; amount: number; method: string; receivedAt: string };

const methodNames: Record<string, string> = { upi: "UPI", pharmacy: "At pharmacy" };

export default function PaymentsPage() {
  const router = useRouter();
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [totals, setTotals] = useState({ count: 0, all: 0, month: 0, today: 0 });
  const [loadError, setLoadError] = useState("");
  useEffect(() => {
    async function load() {
      if (!supabase) return;
      const { data: session } = await supabase.auth.getSession();
      if (!session.session) { router.replace("/login"); return; }
      // Totals cover every payment; the table below only lists the latest 100.
      const [recent, all] = await Promise.all([
        supabase.from("payments").select("id,amount,payment_method,received_at,visits!inner(visit_number,patients!inner(name,patient_number))").order("received_at", { ascending: false }).limit(100),
        supabase.from("payments").select("amount,received_at", { count: "exact" }),
      ]);
      if (recent.error || all.error) setLoadError(LOAD_ERROR);
      setPayments((recent.data || []).map((item: any) => ({ id: item.id, patient: item.visits.patients.name, patientId: item.visits.patients.patient_number, visit: `Visit #${item.visits.visit_number}`, amount: Number(item.amount), method: methodNames[item.payment_method] || label(item.payment_method || "Not specified"), receivedAt: new Date(item.received_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) })));
      const now = new Date();
      const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      const sumSince = (start: Date | null) => (all.data || []).filter((item) => !start || new Date(item.received_at) >= start).reduce((sum, item) => sum + Number(item.amount || 0), 0);
      setTotals({ count: all.count ?? 0, all: sumSince(null), month: sumSince(startOfMonth), today: sumSince(startOfDay) });
      setLoading(false);
    }
    load();
  }, [router]);
  return (
    <AppShell active="Payments">
      <PageHeading title="Payments" />
      {loadError && <p className="form-error page-error" role="alert">{loadError}</p>}
      <dl className="figures">
        <Figure label="Today" value={rupees(totals.today)} />
        <Figure label="This month" value={rupees(totals.month)} />
        <Figure label="All time" value={rupees(totals.all)} />
        <Figure label="Payments recorded" value={String(totals.count)} />
      </dl>
      <section>
        <div className="section-heading"><h2>Latest 100 payments</h2></div>
        {payments.length > 0 && <div className="table payment-table">
          <div className="table-head"><span>Received</span><span>Patient</span><span>Visit</span><span>Method</span><span>Amount</span></div>
          {payments.map((payment) => <div className="table-row" key={payment.id}><span>{payment.receivedAt}</span><div><strong>{payment.patient}</strong><span>{payment.patientId}</span></div><span>{payment.visit}</span><span>{payment.method}</span><strong>{rupees(payment.amount)}</strong></div>)}
        </div>}
        {!payments.length && <p className="empty-state">{loading ? "Loading payments…" : "No payments recorded yet."}</p>}
      </section>
    </AppShell>
  );
}
