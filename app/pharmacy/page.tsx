"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell, PageHeading, Stat } from "@/components/app-shell";
import { Icon } from "@/components/icon";
import { Modal } from "@/components/modal";
import { firstOf, label, LOAD_ERROR, rupees } from "@/lib/format";
import { supabase } from "@/lib/supabase";

type DispatchRow = { id: string; patient: string; patientId: string; visit: string; medicine: string; amount: string; status: string; method: string };
const methodNames: Record<string, string> = { courier: "Courier", c_pickup: "C-Pickup", pickup_service: "Pickup Service" };
const isOpen = (status: string) => status === "pending" || status === "processing";

export default function PharmacyPage() {
  const router = useRouter();
  const [rows, setRows] = useState<DispatchRow[]>([]);
  const [stats, setStats] = useState({ pending: 0, dispatched: 0, payments: 0 });
  const [refreshKey, setRefreshKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<DispatchRow | null>(null);
  const [dispatchMethod, setDispatchMethod] = useState("c_pickup");
  const [courier, setCourier] = useState("");
  const [awb, setAwb] = useState("");
  const [amountReceived, setAmountReceived] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    let mounted = true;
    async function load() {
      if (!supabase) return;
      const { data: session } = await supabase.auth.getSession();
      if (!session.session) { router.replace("/login"); return; }
      const { data, error } = await supabase.from("medication_dispatches").select("id,status,dispatch_method,visits!inner(visit_number,patients!inner(name,patient_number),payments(amount)),prescriptions!inner(medication_text,medicine_value)").order("updated_at", { ascending: false }).limit(25);
      if (!mounted) return;
      setLoading(false);
      setLoadError(error ? LOAD_ERROR : "");
      if (!data) return;
      const mapped = data.map((item: any) => ({ id: item.id, patient: item.visits.patients.name, patientId: item.visits.patients.patient_number, visit: `Visit #${item.visits.visit_number}`, medicine: firstOf<any>(item.prescriptions)?.medication_text || "Prescription", amount: rupees(Number(firstOf<any>(item.prescriptions)?.medicine_value || 0)), status: item.status, method: item.dispatch_method || "" }));
      setRows(mapped);
      const payments = data.reduce((total: number, item: any) => total + (item.visits.payments || []).reduce((sum: number, payment: { amount: number }) => sum + Number(payment.amount || 0), 0), 0);
      setStats({ pending: mapped.filter((item) => isOpen(item.status)).length, dispatched: mapped.filter((item) => item.status === "dispatched").length, payments });
    }
    load();
    if (supabase) {
      const channel = supabase.channel("pharmacy-dispatch-live").on("postgres_changes", { event: "UPDATE", schema: "public", table: "medication_dispatches" }, (payload) => {
        const next = payload.new as { id: string; status: string; dispatch_method: string | null };
        setRows((current) => current.map((item) => item.id === next.id ? { ...item, status: next.status, method: next.dispatch_method || item.method } : item));
      }).subscribe();
      return () => { mounted = false; supabase?.removeChannel(channel); };
    }
    return () => { mounted = false; };
  }, [router, refreshKey]);
  function openProcess(row: DispatchRow) {
    setSelected(row); setDispatchMethod(row.method || "c_pickup"); setCourier(""); setAwb(""); setAmountReceived("");
  }
  async function process() {
    if (!selected) return;
    setSaving(true);
    const method = dispatchMethod;
    if (!supabase) { setNotice("Supabase is not configured. Dispatch was not changed."); setSaving(false); return; }
    const { data: session } = await supabase.auth.getSession();
    if (!session.session) { setNotice("Your session expired. Sign in again before dispatching."); setSaving(false); return; }
    const { error: dispatchError } = await supabase.rpc("complete_dispatch", { p_dispatch_id: selected.id, p_method: method, p_courier_name: method === "courier" ? courier : null, p_awb_number: method === "courier" ? awb || null : null, p_amount_received: Number(amountReceived || 0) });
    if (dispatchError) { setNotice(dispatchError.message.includes("function") ? "Run the production database migration before dispatching." : "Dispatch could not be updated. Please try again."); setSaving(false); return; }
    setRows((current) => current.map((item) => item.id === selected.id ? { ...item, status: "dispatched", method } : item));
    setStats((current) => ({ ...current, pending: Math.max(0, current.pending - 1), dispatched: current.dispatched + 1, payments: current.payments + Number(amountReceived || 0) }));
    setSelected(null); setSaving(false); setNotice(`${selected.patient}'s dispatch marked as dispatched.`); window.setTimeout(() => setNotice(""), 2500);
  }
  const filteredRows = useMemo(() => { const value = query.trim().toLowerCase(); return value ? rows.filter((row) => `${row.patient} ${row.patientId} ${row.medicine}`.toLowerCase().includes(value)) : rows; }, [rows, query]);
  return (
    <AppShell active="Pharmacy">
      <PageHeading eyebrow="Operations" title="Pharmacy desk" description="Prepare, collect payment for and dispatch medication." action={<button className="secondary-button" onClick={() => setRefreshKey((current) => current + 1)}>↻ Refresh queue</button>} />
      {loadError && <p className="form-error page-error" role="alert">{loadError}</p>}
      <div className="stats-grid three">
        <Stat label="Pending dispatches" value={String(stats.pending)} detail="Waiting for action" icon="clock" tone="blue" />
        <Stat label="Dispatched" value={String(stats.dispatched)} detail="In the latest 25 records" icon="check" tone="green" />
        <Stat label="Payments recorded" value={rupees(stats.payments)} detail="For the latest 25 records" icon="payments" tone="gold" />
      </div>
      <section className="panel dispatch-panel">
        <div className="panel-heading"><div><h2>Dispatch queue</h2><p>Prescriptions waiting for action, and completed dispatches</p></div><span className="queue-badge">{stats.pending} active</span></div>
        <label className="search-box"><Icon name="search" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search patient or medicine" aria-label="Search pharmacy queue" /></label>
        <div className="dispatch-table">
          <div className="dispatch-head"><span>Patient &amp; visit</span><span>Medication</span><span>Value</span><span>Status</span><span /></div>
          {filteredRows.map((row) => (
            <div className="dispatch-row" key={row.id}>
              <div><strong>{row.patient}</strong><span>{row.patientId} · {row.visit}</span></div>
              <span className="medicine-cell">{row.medicine}</span><strong>{row.amount}</strong>
              <span><span className={`pill ${row.status}`}>{label(row.status)}</span></span>
              {isOpen(row.status) ? <button className="process-button" onClick={() => openProcess(row)}>Process →</button> : <span className="dispatch-method">{methodNames[row.method] || "–"}</span>}
            </div>
          ))}
        </div>
        {!filteredRows.length && <div className="empty-state">{loading ? "Loading queue…" : query ? "No dispatches match your search." : "No medication dispatches are waiting."}</div>}
      </section>
      {selected && (
        <Modal eyebrow="Dispatch" title={selected.patient} description={`${selected.patientId} · ${selected.medicine} · ${selected.amount}`} onClose={() => setSelected(null)}>
          <form className="patient-form" onSubmit={(event) => { event.preventDefault(); process(); }}>
            <label>Dispatch method<select value={dispatchMethod} onChange={(event) => setDispatchMethod(event.target.value)}>{Object.entries(methodNames).map(([value, name]) => <option value={value} key={value}>{name}</option>)}</select></label>
            {dispatchMethod === "courier" && <><label>Courier name<input value={courier} onChange={(event) => setCourier(event.target.value)} required /></label><label>AWB number <span className="optional">Optional</span><input value={awb} onChange={(event) => setAwb(event.target.value)} /></label></>}
            <label>Amount received (₹)<input type="number" min="0" step="0.01" value={amountReceived} onChange={(event) => setAmountReceived(event.target.value)} placeholder="Enter 0 if nothing was collected" required /></label>
            <button className="primary-button" disabled={saving}>{saving ? "Saving…" : "Mark as dispatched"}</button>
          </form>
        </Modal>
      )}
      {notice && <div className="toast" role="status">{notice}</div>}
    </AppShell>
  );
}
