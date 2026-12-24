"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell, PageHeading } from "@/components/app-shell";
import { Modal } from "@/components/modal";
import { label, LOAD_ERROR } from "@/lib/format";
import { supabase } from "@/lib/supabase";

type Patient = { id: string; patient_number: string; name: string; phone: string };
type Appointment = { id: string; patient: string; patientId: string; date: string; time: string; status: string; reason: string };

const byDateTime = (a: Appointment, b: Appointment) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`);

export default function AppointmentsPage() {
  const router = useRouter();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [open, setOpen] = useState(false);
  const [patientId, setPatientId] = useState("");
  const [date, setDate] = useState(() => new Date().toLocaleDateString("en-CA"));
  const [time, setTime] = useState("10:00");
  const [reason, setReason] = useState("Follow-up consultation");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    async function load() {
      if (!supabase) return;
      const { data: session } = await supabase.auth.getSession();
      if (!session.session) { router.replace("/login"); return; }
      const { data: profile } = await supabase.from("profiles").select("role").eq("id", session.session.user.id).maybeSingle();
      if (profile?.role !== "doctor") { router.replace("/pharmacy"); return; }
      const { data: patientData } = await supabase.from("patients").select("id,patient_number,name,phone").order("name");
      if (patientData) setPatients(patientData);
      const { data, error } = await supabase.from("appointments").select("id,appointment_date,appointment_time,status,reason,patients!inner(name,patient_number)").gte("appointment_date", new Date().toLocaleDateString("en-CA")).order("appointment_date", { ascending: true }).order("appointment_time", { ascending: true }).limit(50);
      if (data) setAppointments(data.map((item: any) => ({ id: item.id, patient: item.patients.name, patientId: item.patients.patient_number, date: item.appointment_date, time: item.appointment_time.slice(0, 5), status: item.status, reason: item.reason || "Consultation" })));
      if (error) setLoadError(LOAD_ERROR);
      setLoading(false);
    }
    load();
  }, [router]);

  async function createAppointment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !patientId) return;
    const { data: session } = await supabase.auth.getSession();
    if (!session.session) { setNotice("Sign in to create an appointment."); return; }
    setSaving(true);
    const { data: created, error } = await supabase.from("appointments").insert({ patient_id: patientId, appointment_date: date, appointment_time: time, reason, created_by: session.session.user.id }).select("id,status").single();
    setSaving(false);
    if (error || !created) setNotice("Could not save the appointment. Please try again.");
    else {
      const selected = patients.find((item) => item.id === patientId);
      setAppointments((current) => [...current, { id: created.id, patient: selected?.name || "Patient", patientId: selected?.patient_number || "", date, time, status: created.status, reason: reason || "Consultation" }].sort(byDateTime));
      setOpen(false); setPatientId(""); setNotice("Appointment created.");
    }
    window.setTimeout(() => setNotice(""), 2800);
  }

  const today = new Date().toLocaleDateString("en-CA");
  const days = Array.from(new Set(appointments.map((item) => item.date)));
  return (
    <AppShell active="Appointments">
      <PageHeading title="Appointments" action={<button className="primary-button" onClick={() => setOpen(true)}>New appointment</button>} />
      {loadError && <p className="form-error page-error" role="alert">{loadError}</p>}
      {days.map((day) => (
        <section key={day}>
          <div className="section-heading"><h2>{day === today ? "Today" : new Date(`${day}T00:00:00`).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}</h2></div>
          {appointments.filter((item) => item.date === day).map((item) => (
            <div className="register-row" key={item.id}>
              <time dateTime={`${item.date}T${item.time}`}>{item.time}</time>
              <div><strong>{item.patient}</strong><span>{item.patientId}, {item.reason}</span></div>
              <span className={`status ${item.status}`}>{label(item.status)}</span>
              {["completed", "cancelled", "no_show"].includes(item.status) ? <span /> : <button className="row-button" onClick={() => router.push(`/visits/new?patient=${encodeURIComponent(item.patientId)}&appointment=${encodeURIComponent(item.id)}`)}>Open visit</button>}
            </div>
          ))}
        </section>
      ))}
      {!appointments.length && <p className="empty-state">{loading ? "Loading appointments…" : "No upcoming appointments."}</p>}
      {open && (
        <Modal title="New appointment" onClose={() => setOpen(false)}>
          <form className="patient-form" onSubmit={createAppointment}>
            <label>Patient<select value={patientId} onChange={(event) => setPatientId(event.target.value)} required><option value="">Select patient</option>{patients.map((patient) => <option value={patient.id} key={patient.id}>{patient.name} · {patient.patient_number}</option>)}</select></label>
            <div className="form-pair"><label>Date<input type="date" min={today} value={date} onChange={(event) => setDate(event.target.value)} required /></label><label>Time<input type="time" value={time} onChange={(event) => setTime(event.target.value)} required /></label></div>
            <label>Reason<input value={reason} onChange={(event) => setReason(event.target.value)} /></label>
            <button className="primary-button" disabled={saving}>{saving ? "Saving…" : "Save appointment"}</button>
          </form>
        </Modal>
      )}
      {notice && <div className="toast" role="status">{notice}</div>}
    </AppShell>
  );
}
