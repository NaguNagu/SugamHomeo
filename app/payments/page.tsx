"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell, PageHeading, Stat } from "@/components/app-shell";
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
      <PageHeading eyebrow="Transaction history" title="Payments" description="Every payment stays attached to the visit it was received for." />
      {loadError && <p className="form-error page-error" role="alert">{loadError}</p>}
      <div className="stats-grid">
        <Stat label="Received today" value={rupees(totals.today)} detail="Since midnight" icon="payments" tone="green" />
        <Stat label="Received this month" value={rupees(totals.month)} detail="Month to date" icon="calendar" tone="blue" />
        <Stat label="Total received" value={rupees(totals.all)} detail="All recorded payments" icon="reports" tone="gold" />
        <Stat label="Transactions" value={String(totals.count)} detail="All recorded payments" icon="check" tone="maroon" />
      </div>
      <section className="panel payments-panel">
        <div className="panel-heading"><div><h2>Recent payments</h2><p>Newest first, up to 100</p></div></div>
        <div className="payment-table">
          <div className="payment-head"><span>Patient</span><span>Visit</span><span>Method</span><span>Received</span><span>Amount</span></div>
          {payments.map((payment) => <div className="payment-row" key={payment.id}><div><strong>{payment.patient}</strong><span>{payment.patientId}</span></div><span>{payment.visit}</span><span>{payment.method}</span><span className="payment-date">{payment.receivedAt}</span><strong>{rupees(payment.amount)}</strong></div>)}
        </div>
        {!payments.length && <div className="empty-state">{loading ? "Loading transactions…" : "No payments recorded yet."}</div>}
      </section>
    </AppShell>
  );
}
