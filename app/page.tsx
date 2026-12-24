"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AppShell, PageHeading, Stat } from "@/components/app-shell";
import { Icon, IconName } from "@/components/icon";
import { Modal } from "@/components/modal";
import { ageGender, firstOf, initials, label, LOAD_ERROR, rupees, shortDate, tones } from "@/lib/format";
import { supabase } from "@/lib/supabase";

type Patient = { name: string; id: string; details: string; phone: string; updated: string; tone: string };
type TodayAppointment = { appointmentId: string; name: string; id: string; reason: string; time: string; status: string; tone: string };
type DashboardStats = { appointments: number; waiting: number; completed: number; pharmacy: number; pendingAmount: number };
type ActivityItem = { id: string; title: string; time: string; icon: IconName; tone: string };

const entityNames: Record<string, string> = { patients: "Patient record", appointments: "Appointment", visits: "Visit", consultations: "Consultation note", prescriptions: "Prescription", payments: "Payment", medication_dispatches: "Pharmacy dispatch" };
const actionNames: Record<string, string> = { insert: "added", update: "updated", delete: "removed" };

export default function Home() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");
  const [displayName, setDisplayName] = useState("");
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
      const { data: profile } = await supabase.from("profiles").select("role,full_name").eq("id", sessionData.session.user.id).maybeSingle();
      if (profile?.role === "pharmacist") { router.replace("/pharmacy"); return; }
      if (profile?.full_name?.trim()) setDisplayName(profile.full_name.trim());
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
      setLivePatients((patientResult.data || []).map((patient, index) => ({
        name: patient.name,
        id: patient.patient_number,
        details: ageGender(patient.dob, patient.gender),
        phone: patient.phone,
        updated: shortDate(patient.updated_at),
        tone: tones[index % 4],
      })));
      const appointmentRows = (appointmentResult.data || []) as any[];
      setLiveAppointments(appointmentRows.map((item, index) => ({ appointmentId: item.id, name: item.patients.name, id: item.patients.patient_number, reason: item.reason || "Consultation", time: item.appointment_time.slice(0, 5), status: item.status, tone: tones[index % 4] })));
      const pendingAmount = ((billingResult.data || []) as any[]).reduce((total, visit) => {
        const paid = (visit.payments || []).reduce((sum: number, payment: { amount: number }) => sum + Number(payment.amount || 0), 0);
        return total + Math.max(0, Number(firstOf<any>(visit.prescriptions)?.medicine_value || 0) - paid);
      }, 0);
      setStats({ appointments: appointmentRows.length, waiting: appointmentRows.filter((item) => ["waiting", "consulting"].includes(item.status)).length, completed: completedResult.count || 0, pharmacy: dispatchResult.count || 0, pendingAmount });
      setActivity((activityResult.data || []).map((item, index) => ({ id: item.id, title: `${entityNames[item.entity_type] || label(item.entity_type)} ${actionNames[item.action] || item.action}`, time: new Date(item.created_at).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }), icon: item.action === "insert" ? "plus" : "pencil", tone: tones[index % 4] })));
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
  const hour = today?.getHours() ?? 9;
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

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
    else { setShowNewPatient(false); setLivePatients((current) => [{ name: newPatientName, id: patientNumber, details: ageGender(null, newPatientGender), phone: newPatientPhone, updated: shortDate(new Date().toISOString()), tone: "blue" }, ...(current || [])]); setNotice(`${newPatientName} added as ${patientNumber}.`); setNewPatientName(""); setNewPatientPhone(""); setNewPatientGender(""); }
    setSavingPatient(false); window.setTimeout(() => setNotice(""), 3000);
  }

  return (
    <AppShell active="Overview">
      <PageHeading eyebrow={today ? today.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : "Today"} title={displayName ? `${greeting}, ${displayName}` : greeting} description="Here’s what’s happening at your clinic today." action={<button className="primary-button" onClick={() => setShowNewPatient(true)}>＋ New patient</button>} />
      {loadError && <p className="form-error page-error" role="alert">{loadError}</p>}

      <div className="stats-grid">
        <Stat label="Today’s appointments" value={String(stats.appointments)} detail="Scheduled for today" icon="calendar" tone="blue" />
        <Stat label="Waiting now" value={String(stats.waiting)} detail="Waiting or consulting" icon="clock" tone="maroon" />
        <Stat label="Consultations completed" value={String(stats.completed)} detail="All recorded visits" icon="check" tone="green" />
        <Stat label="Pending pharmacy" value={String(stats.pharmacy)} detail={`Payments due ${rupees(stats.pendingAmount)}`} icon="pharmacy" tone="gold" />
      </div>

      <div className="workspace-grid">
        <section className="panel appointments-panel">
          <div className="panel-heading"><div><h2>Today’s appointments</h2><p>{dashboardAppointments.length ? "In order of time" : "Your schedule for the day"}</p></div></div>
          <div className="appointment-list">
            {dashboardAppointments.map((item) => <Appointment item={item} key={item.appointmentId} onAction={() => router.push(`/visits/new?patient=${encodeURIComponent(item.id)}&appointment=${encodeURIComponent(item.appointmentId)}`)} />)}
            {!dashboardAppointments.length && <div className="empty-state">{liveAppointments ? "No appointments for today." : "Loading appointments…"}</div>}
          </div>
          <Link className="panel-footer-button" href="/appointments">View all appointments →</Link>
        </section>
        <section className="panel history-panel">
          <div className="panel-heading"><div><h2>Recent activity</h2><p>Latest changes to clinic records</p></div></div>
          <div className="timeline">
            {activity.map((item) => <Activity key={item.id} item={item} />)}
            {!activity.length && <div className="empty-state">Visits, payments and dispatches will appear here as they are recorded.</div>}
          </div>
          <Link className="panel-footer-button" href="/reports">Open reports →</Link>
        </section>
      </div>

      <section className="panel patients-panel">
        <div className="panel-heading"><div><h2>Recent patients</h2><p>The 20 most recently updated records.</p></div><Link className="text-button" href="/patients">All patients →</Link></div>
        <label className="search-box"><Icon name="search" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by name, ID or phone" aria-label="Search recent patients" /></label>
        <div className="patient-table">
          <div className="table-row table-head"><span>Patient</span><span>Phone</span><span>Age / gender</span><span>Last updated</span><span /></div>
          {filteredPatients.map((patient) => (
            <Link className="table-row" key={patient.id} href={`/patients/${patient.id}`}>
              <div className="patient-cell"><div className={`patient-avatar ${patient.tone}`}>{initials(patient.name)}</div><div><strong>{patient.name}</strong><span>{patient.id}</span></div></div>
              <span className="contact-cell">{patient.phone}</span><span className="visit-cell">{patient.details}</span><span className="visit-cell">{patient.updated}</span><span className="row-arrow" aria-hidden="true">→</span>
            </Link>
          ))}
        </div>
        {!filteredPatients.length && <div className="empty-state">{!livePatients ? "Loading patients…" : query ? `No recent patients match “${query}”.` : "No patients yet. Add your first patient to begin."}</div>}
      </section>
      <footer className="clinic-footer"><span>176, Trichy Main Rd · Salem, Tamil Nadu 636006</span><span>9343711359 &nbsp;·&nbsp; 7204744400</span></footer>

      {notice && <div className="toast" role="status">{notice}</div>}
      {showNewPatient && (
        <Modal eyebrow="Patient records" title="Add a new patient" description="Start the patient’s record with their basic details." onClose={() => setShowNewPatient(false)}>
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

function Appointment({ item, onAction }: { item: TodayAppointment; onAction: () => void }) {
  return <div className="appointment-row"><span className="appointment-time">{item.time}</span><div className={`patient-avatar small ${item.tone}`}>{initials(item.name)}</div><div className="appointment-person"><strong>{item.name}</strong><span>{item.id} · {item.reason}</span></div><span className={`pill ${item.status}`}>{label(item.status)}</span>{["completed", "cancelled", "no_show"].includes(item.status) ? <span className="row-arrow" /> : <button className="row-arrow" onClick={onAction} aria-label={`Open visit for ${item.name}`}>→</button>}</div>;
}

function Activity({ item }: { item: ActivityItem }) {
  return <div className="activity-row"><span className={`activity-icon ${item.tone}`}><Icon name={item.icon} size={15} /></span><div><strong>{item.title}</strong></div><time>{item.time}</time></div>;
}
