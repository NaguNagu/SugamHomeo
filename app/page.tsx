"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AppShell, PageHeading, Figure } from "@/components/app-shell";
import { Modal } from "@/components/modal";
import { ageGender, firstOf, label, LOAD_ERROR, rupees, shortDate } from "@/lib/format";
import { supabase } from "@/lib/supabase";

type Patient = { name: string; id: string; details: string; phone: string; updated: string };
type TodayAppointment = { appointmentId: string; name: string; id: string; reason: string; time: string; status: string };
type DashboardStats = { appointments: number; waiting: number; completed: number; pharmacy: number; pendingAmount: number };
type ActivityItem = { id: string; title: string; time: string };

const entityNames: Record<string, string> = { patients: "Patient record", appointments: "Appointment", visits: "Visit", consultations: "Consultation note", prescriptions: "Prescription", payments: "Payment", medication_dispatches: "Pharmacy dispatch" };
const actionNames: Record<string, string> = { insert: "added", update: "updated", delete: "removed" };

export default function Home() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");
  const [today, setToday] = useState<Date | null>(null);
  const [loadError, setLoadError] = useState("");
  const [livePatients, setLivePatients] = useState<Patient[] | null>(null);
  const [liveAppointments, setLiveAppointments] = useState<TodayAppointment[] | null>(null);
  const [stats, setStats] = useState<DashboardStats>({ appointments: 0, waiting: 0, completed: 0, pharmacy: 0, pendingAmount: 0 });
  const [activity, setActivity] = useState<ActivityItem[]>([]);
  const [showNewPatient, setShowNewPatient] = useState(false);
  const [newPatientName, setNewPatientName] = useState("");
  const [newPatientPhone, setNewPatientPhone] = useState("");
  const [newPatientGender, setNewPatientGender] = useState("");
  const [savingPatient, setSavingPatient] = useState(false);

  useEffect(() => {
    let mounted = true;
    async function loadPatients() {
      if (!supabase) return;
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData.session) { router.replace("/login"); return; }
      const { data: profile } = await supabase.from("profiles").select("role").eq("id", sessionData.session.user.id).maybeSingle();
      if (profile?.role === "pharmacist") { router.replace("/pharmacy"); return; }
      const [patientResult, appointmentResult, completedResult, dispatchResult, billingResult, activityResult] = await Promise.all([
        supabase.from("patients").select("patient_number,name,phone,dob,gender,updated_at").order("updated_at", { ascending: false }).limit(20),
        supabase.from("appointments").select("id,appointment_time,status,reason,patients!inner(name,patient_number)").eq("appointment_date", new Date().toLocaleDateString("en-CA")).order("appointment_time", { ascending: true }),
        supabase.from("visits").select("id", { count: "exact", head: true }).eq("status", "completed"),
        supabase.from("medication_dispatches").select("id", { count: "exact", head: true }).in("status", ["pending", "processing"]),
        supabase.from("visits").select("prescriptions(medicine_value),payments(amount)"),
        supabase.from("audit_logs").select("id,action,entity_type,created_at").order("created_at", { ascending: false }).limit(4),
      ]);
      if (!mounted) return;
      if ([patientResult, appointmentResult, completedResult, dispatchResult, billingResult, activityResult].some((result) => result.error)) setLoadError(LOAD_ERROR);
      setLivePatients((patientResult.data || []).map((patient) => ({
        name: patient.name,
        id: patient.patient_number,
        details: ageGender(patient.dob, patient.gender),
        phone: patient.phone,
        updated: shortDate(patient.updated_at),
      })));
      const appointmentRows = (appointmentResult.data || []) as any[];
      setLiveAppointments(appointmentRows.map((item) => ({ appointmentId: item.id, name: item.patients.name, id: item.patients.patient_number, reason: item.reason || "Consultation", time: item.appointment_time.slice(0, 5), status: item.status })));
      const pendingAmount = ((billingResult.data || []) as any[]).reduce((total, visit) => {
        const paid = (visit.payments || []).reduce((sum: number, payment: { amount: number }) => sum + Number(payment.amount || 0), 0);
        return total + Math.max(0, Number(firstOf<any>(visit.prescriptions)?.medicine_value || 0) - paid);
      }, 0);
      setStats({ appointments: appointmentRows.length, waiting: appointmentRows.filter((item) => ["waiting", "consulting"].includes(item.status)).length, completed: completedResult.count || 0, pharmacy: dispatchResult.count || 0, pendingAmount });
      setActivity((activityResult.data || []).map((item) => ({ id: item.id, title: `${entityNames[item.entity_type] || label(item.entity_type)} ${actionNames[item.action] || item.action}`, time: new Date(item.created_at).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) })));
    }
    loadPatients();
    return () => { mounted = false; };
  }, [router]);

  useEffect(() => {
    setToday(new Date());
    if (new URLSearchParams(window.location.search).get("newPatient") === "1") {
      setShowNewPatient(true);
      window.history.replaceState(null, "", "/");
    }
  }, []);

  const directoryPatients = useMemo(() => livePatients ?? [], [livePatients]);
  const dashboardAppointments = liveAppointments ?? [];

  const filteredPatients = useMemo(() => {
    const value = query.trim().toLowerCase();
    if (!value) return directoryPatients;
    return directoryPatients.filter((patient) => `${patient.name} ${patient.id} ${patient.phone}`.toLowerCase().includes(value));
  }, [directoryPatients, query]);

  async function createPatient(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setSavingPatient(true);
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session) { setNotice("Sign in to create a patient record."); setSavingPatient(false); return; }
    const { data: createdPatient, error } = await supabase.from("patients").insert({ name: newPatientName, phone: newPatientPhone, gender: newPatientGender || null, created_by: sessionData.session.user.id }).select("patient_number").single();
    const patientNumber = createdPatient?.patient_number || "new record";
    if (error) setNotice("Could not create the patient record. Please try again.");
    else { setShowNewPatient(false); setLivePatients((current) => [{ name: newPatientName, id: patientNumber, details: ageGender(null, newPatientGender), phone: newPatientPhone, updated: shortDate(new Date().toISOString()) }, ...(current || [])]); setNotice(`${newPatientName} added as ${patientNumber}.`); setNewPatientName(""); setNewPatientPhone(""); setNewPatientGender(""); }
    setSavingPatient(false); window.setTimeout(() => setNotice(""), 3000);
  }

  return (
    <AppShell active="Overview">
      <PageHeading title={today ? today.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" }) : "Today"} action={<button className="primary-button" onClick={() => setShowNewPatient(true)}>New patient</button>} />
      {loadError && <p className="form-error page-error" role="alert">{loadError}</p>}

      <dl className="figures">
        <Figure label="Appointments today" value={String(stats.appointments)} />
        <Figure label="Waiting now" value={String(stats.waiting)} due={stats.waiting > 0} />
        <Figure label="To dispatch" value={String(stats.pharmacy)} due={stats.pharmacy > 0} />
        <Figure label="Payments due" value={rupees(stats.pendingAmount)} due={stats.pendingAmount > 0} />
        <Figure label="Visits completed" value={String(stats.completed)} />
      </dl>

      <div className="day">
        <section>
          <div className="section-heading"><h2>Today’s appointments</h2><Link href="/appointments">All appointments</Link></div>
          {dashboardAppointments.map((item) => (
            <div className="register-row" key={item.appointmentId}>
              <time>{item.time}</time>
              <div><strong>{item.name}</strong><span>{item.id}, {item.reason}</span></div>
              <span className={`status ${item.status}`}>{label(item.status)}</span>
              {["completed", "cancelled", "no_show"].includes(item.status) ? <span /> : <button className="row-button" onClick={() => router.push(`/visits/new?patient=${encodeURIComponent(item.id)}&appointment=${encodeURIComponent(item.appointmentId)}`)}>Open visit</button>}
            </div>
          ))}
          {!dashboardAppointments.length && <p className="empty-state">{liveAppointments ? "No appointments today." : "Loading appointments…"}</p>}
        </section>
        <section>
          <div className="section-heading"><h2>Latest changes</h2></div>
          {activity.map((item) => <div className="change-row" key={item.id}><span>{item.title}</span><time>{item.time}</time></div>)}
          {!activity.length && <p className="empty-state">Nothing recorded yet.</p>}
        </section>
      </div>

      <section>
        <div className="section-heading"><h2>Recent patients</h2><Link href="/patients">All patients</Link></div>
        <input type="search" className="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find by name, number or phone" aria-label="Search recent patients" />
        {filteredPatients.length > 0 && <div className="table patient-table">
          <div className="table-head"><span>Number</span><span>Name</span><span>Phone</span><span>Age and gender</span><span>Updated</span></div>
          {filteredPatients.map((patient) => <Link className="table-row" key={patient.id} href={`/patients/${patient.id}`}><span>{patient.id}</span><strong>{patient.name}</strong><span>{patient.phone}</span><span>{patient.details}</span><span className="wide-only">{patient.updated}</span></Link>)}
        </div>}
        {!filteredPatients.length && <p className="empty-state">{!livePatients ? "Loading patients…" : query ? `No recent patients match “${query}”.` : "No patients yet. Add the first one with New patient."}</p>}
      </section>

      {notice && <div className="toast" role="status">{notice}</div>}
      {showNewPatient && (
        <Modal title="New patient" onClose={() => setShowNewPatient(false)}>
          <form onSubmit={createPatient} className="patient-form">
            <label>Full name<input value={newPatientName} onChange={(event) => setNewPatientName(event.target.value)} required /></label>
            <label>Phone number<input value={newPatientPhone} onChange={(event) => setNewPatientPhone(event.target.value)} required type="tel" /></label>
            <label>Gender <span className="optional">Optional</span><select value={newPatientGender} onChange={(event) => setNewPatientGender(event.target.value)}><option value="">Select gender</option><option>Female</option><option>Male</option><option>Other</option></select></label>
            <button className="primary-button" disabled={savingPatient}>{savingPatient ? "Saving…" : "Save patient"}</button>
          </form>
        </Modal>
      )}
    </AppShell>
  );
}
