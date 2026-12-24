"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { Modal } from "@/components/modal";
import { ageGender, firstOf, initials, label, rupees, shortDate } from "@/lib/format";
import { supabase } from "@/lib/supabase";

type Patient = { id: string; patient_number: string; name: string; phone: string; dob: string | null; gender: string | null; address: string | null; emergency_contact_name: string | null; emergency_contact_phone: string | null; notes: string | null };
type Visit = { id: string; visit_number: number; started_at: string; status: string; consultation: string; prescription: string; value: number; paid: number; dispatch: string };

export default function PatientProfilePage() {
  const params = useParams<{ patientNumber: string }>();
  const router = useRouter();
  const [patient, setPatient] = useState<Patient | null>(null);
  const [visits, setVisits] = useState<Visit[]>([]);
  const [isDoctor, setIsDoctor] = useState(false);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editError, setEditError] = useState("");
  const [editForm, setEditForm] = useState({ name: "", phone: "", dob: "", gender: "", address: "", emergency_contact_name: "", emergency_contact_phone: "", notes: "" });
  useEffect(() => {
    async function load() {
      if (!supabase) return;
      const { data: session } = await supabase.auth.getSession();
      if (!session.session) { router.replace("/login"); return; }
      const { data: profile } = await supabase.from("profiles").select("role").eq("id", session.session.user.id).maybeSingle();
      const doctorAccess = profile?.role === "doctor";
      setIsDoctor(doctorAccess);
      const { data: patientData } = await supabase.from("patients").select("id,patient_number,name,phone,dob,gender,address,emergency_contact_name,emergency_contact_phone,notes").eq("patient_number", params.patientNumber).single();
      if (!patientData) { setLoading(false); return; }
      setPatient(patientData);
      setEditForm({ name: patientData.name || "", phone: patientData.phone || "", dob: patientData.dob || "", gender: patientData.gender || "", address: patientData.address || "", emergency_contact_name: patientData.emergency_contact_name || "", emergency_contact_phone: patientData.emergency_contact_phone || "", notes: patientData.notes || "" });
      const visitSelect = doctorAccess ? "id,visit_number,started_at,status,consultations(consultation_text),prescriptions(medication_text,medicine_value),payments(amount),medication_dispatches(status)" : "id,visit_number,started_at,status,prescriptions(medication_text,medicine_value),payments(amount),medication_dispatches(status)";
      const { data: visitData } = await supabase.from("visits").select(visitSelect).eq("patient_id", patientData.id).order("visit_number", { ascending: false });
      setVisits((visitData || []).map((visit: any) => ({ id: visit.id, visit_number: visit.visit_number, started_at: visit.started_at, status: visit.status, consultation: firstOf<any>(visit.consultations)?.consultation_text || "No consultation note", prescription: firstOf<any>(visit.prescriptions)?.medication_text || "No prescription", value: Number(firstOf<any>(visit.prescriptions)?.medicine_value || 0), paid: (visit.payments || []).reduce((sum: number, payment: { amount: number }) => sum + Number(payment.amount || 0), 0), dispatch: firstOf<any>(visit.medication_dispatches)?.status || "pending" })));
      setLoading(false);
    }
    load();
  }, [params.patientNumber, router]);
  async function updatePatient(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !patient) return;
    setSaving(true);
    setEditError("");
    const { data, error } = await supabase.from("patients").update({ ...editForm, dob: editForm.dob || null, gender: editForm.gender || null, address: editForm.address || null, emergency_contact_name: editForm.emergency_contact_name || null, emergency_contact_phone: editForm.emergency_contact_phone || null, notes: editForm.notes || null }).eq("id", patient.id).select("id,patient_number,name,phone,dob,gender,address,emergency_contact_name,emergency_contact_phone,notes").single();
    if (error || !data) { setEditError("Could not save the changes. Please try again."); setSaving(false); return; }
    setPatient(data);
    setEditOpen(false);
    setSaving(false);
  }
  const crumb = patient?.patient_number ?? params.patientNumber;
  if (loading) return <AppShell active="Patients" crumb={crumb}><div className="empty-state">Loading patient history…</div></AppShell>;
  if (!patient) return <AppShell active="Patients" crumb={crumb}><div className="panel empty-state"><h2>Patient not found</h2><p>Check the patient ID, or find them in the directory.</p><button className="secondary-button" onClick={() => router.push("/patients")}>Open patient directory</button></div></AppShell>;
  return (
    <AppShell active="Patients" crumb={crumb}>
      {isDoctor && <button className="back-link" onClick={() => router.push("/patients")}>← Back to patients</button>}
      <div className="profile-hero">
        <div className="patient-avatar blue large-avatar">{initials(patient.name)}</div>
        <div className="profile-title"><p className="eyebrow">Patient profile</p><h1>{patient.name}</h1><p className="subheading">{patient.patient_number} · {ageGender(patient.dob, patient.gender)}</p></div>
        {isDoctor && <div className="profile-actions"><button className="secondary-button" onClick={() => setEditOpen(true)}>Edit patient</button><button className="primary-button" onClick={() => router.push(`/visits/new?patient=${patient.patient_number}`)}>＋ Start new visit</button></div>}
      </div>
      <div className="profile-details">
        <div><span>Phone</span><strong>{patient.phone}</strong></div>
        <div><span>Date of birth</span><strong>{patient.dob ? shortDate(patient.dob) : "Not recorded"}</strong></div>
        <div><span>Address</span><strong>{patient.address || "Not recorded"}</strong></div>
        <div><span>Emergency contact</span><strong>{[patient.emergency_contact_name, patient.emergency_contact_phone].filter(Boolean).join(" · ") || "Not recorded"}</strong></div>
        {isDoctor && patient.notes && <div className="wide"><span>Notes</span><strong>{patient.notes}</strong></div>}
      </div>
      <section className="panel history-stack">
        <div className="panel-heading"><div><h2>{isDoctor ? "Clinical history" : "Visit history"}</h2><p>{isDoctor ? "Newest visits first" : "Prescription and pharmacy information for this patient"}</p></div><span className="queue-badge">{visits.length} {visits.length === 1 ? "visit" : "visits"}</span></div>
        {!visits.length && <div className="empty-state">No visits recorded yet.</div>}
        {visits.map((visit) => (
          <article className="history-visit" key={visit.id}>
            <div className="visit-marker"><strong>#{visit.visit_number}</strong><span>{shortDate(visit.started_at)}</span></div>
            <div>
              <div className="history-grid">
                {isDoctor && <div><span className="history-label">Consultation</span><p>{visit.consultation}</p></div>}
                <div><span className="history-label">Prescription</span><p>{visit.prescription}</p><span className="history-value">Medicine {rupees(visit.value)} · Paid {rupees(visit.paid)} · Balance {rupees(Math.max(0, visit.value - visit.paid))}</span></div>
              </div>
              <div className="history-footer"><span className={`pill ${visit.status}`}>Visit {label(visit.status).toLowerCase()}</span><span className={`pill ${visit.dispatch}`}>Pharmacy {label(visit.dispatch).toLowerCase()}</span></div>
            </div>
          </article>
        ))}
      </section>
      {editOpen && (
        <Modal eyebrow="Patient records" title="Edit patient" onClose={() => setEditOpen(false)}>
          <form className="patient-form" onSubmit={updatePatient}>
            <label>Full name<input value={editForm.name} onChange={(event) => setEditForm({ ...editForm, name: event.target.value })} required /></label>
            <label>Phone number<input value={editForm.phone} onChange={(event) => setEditForm({ ...editForm, phone: event.target.value })} required inputMode="tel" /></label>
            <label>Date of birth<input type="date" value={editForm.dob} onChange={(event) => setEditForm({ ...editForm, dob: event.target.value })} /></label>
            <label>Gender<select value={editForm.gender} onChange={(event) => setEditForm({ ...editForm, gender: event.target.value })}><option value="">Select gender</option><option>Female</option><option>Male</option><option>Other</option></select></label>
            <label>Address<input value={editForm.address} onChange={(event) => setEditForm({ ...editForm, address: event.target.value })} /></label>
            <label>Emergency contact<input value={editForm.emergency_contact_name} onChange={(event) => setEditForm({ ...editForm, emergency_contact_name: event.target.value })} /></label>
            <label>Emergency phone<input value={editForm.emergency_contact_phone} onChange={(event) => setEditForm({ ...editForm, emergency_contact_phone: event.target.value })} inputMode="tel" /></label>
            <label>Notes<textarea value={editForm.notes} onChange={(event) => setEditForm({ ...editForm, notes: event.target.value })} rows={3} /></label>
            {editError && <p className="form-error" role="alert">{editError}</p>}
            <button className="primary-button" disabled={saving}>{saving ? "Saving…" : "Save changes"}</button>
          </form>
        </Modal>
      )}
    </AppShell>
  );
}
