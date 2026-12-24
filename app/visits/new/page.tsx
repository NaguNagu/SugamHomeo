"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell, PageHeading } from "@/components/app-shell";
import { firstOf } from "@/lib/format";
import { supabase } from "@/lib/supabase";

type Patient = { id: string; patient_number: string; name: string; phone: string; gender: string | null };

export default function NewVisitPage() {
  const router = useRouter();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [patientId, setPatientId] = useState("");
  const [appointmentId, setAppointmentId] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [medicine, setMedicine] = useState("");
  const [value, setValue] = useState("");
  const [paidAmount, setPaidAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [previous, setPrevious] = useState<{ visit_number: number; consultation: string; prescription: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [listening, setListening] = useState(false);
  const [sarvamRecording, setSarvamRecording] = useState(false);
  const [notice, setNotice] = useState("");
  const recognitionRef = useRef<any>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    async function load() {
      if (!supabase) return;
      const { data: session } = await supabase.auth.getSession();
      if (!session.session) { router.replace("/login"); return; }
      const { data: profile } = await supabase.from("profiles").select("role").eq("id", session.session.user.id).maybeSingle();
      if (profile?.role !== "doctor") { router.replace("/pharmacy"); return; }
      const { data } = await supabase.from("patients").select("id,patient_number,name,phone,gender").order("name");
      if (data) { setPatients(data); const requestedPatient = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("patient") : null; const requestedAppointment = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("appointment") : null; const found = data.find((item) => item.patient_number === requestedPatient); if (found) setPatientId(found.id); if (requestedAppointment) setAppointmentId(requestedAppointment); }
    }
    load();
  }, [router]);

  useEffect(() => {
    async function loadPrevious() {
      if (!supabase || !patientId) { setPrevious(null); return; }
      const { data } = await supabase.from("visits").select("visit_number,consultations(consultation_text),prescriptions(medication_text)").eq("patient_id", patientId).order("visit_number", { ascending: false }).limit(1).maybeSingle();
      setPrevious(data ? { visit_number: data.visit_number, consultation: firstOf<any>(data.consultations)?.consultation_text || "No consultation note saved.", prescription: firstOf<any>(data.prescriptions)?.medication_text || "No prescription saved." } : null);
    }
    loadPrevious();
  }, [patientId]);

  async function saveVisit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !patientId) return;
    setSaving(true); setNotice("");
    const { data: session } = await supabase.auth.getSession();
    if (!session.session) { setNotice("Sign in to save a visit."); setSaving(false); return; }
    const visitPayload: Record<string, string | number | null> = { p_patient_id: patientId, p_consultation_text: notes, p_medication_text: medicine, p_medicine_value: Number(value || 0), p_paid_amount: Number(paidAmount || 0), p_payment_method: Number(paidAmount || 0) > 0 ? paymentMethod : null, p_input_method: listening || sarvamRecording ? "voice" : "typed" };
    if (appointmentId) visitPayload.p_appointment_id = appointmentId;
    const { data: bundle, error } = await supabase.rpc("create_visit_bundle", visitPayload);
    if (error || !bundle) setNotice(error?.message?.includes("function") ? "Run the production database migration before saving visits." : "Could not save the complete visit. Please try again.");
    else { setNotice(`Visit #${bundle.visit_number} saved and sent to pharmacy.`); window.setTimeout(() => router.push("/"), 1200); }
    setSaving(false);
  }

  function toggleVoice() {
    if (listening) { recognitionRef.current?.stop(); setListening(false); return; }
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) { setNotice("Voice input is not supported by this browser."); window.setTimeout(() => setNotice(""), 2800); return; }
    const recognition = new SpeechRecognition(); recognition.lang = "en-IN"; recognition.continuous = true; recognition.interimResults = false;
    recognition.onresult = (event: any) => { let transcript = ""; for (let index = event.resultIndex; index < event.results.length; index += 1) transcript += event.results[index][0].transcript; setNotes((current) => `${current}${current ? " " : ""}${transcript}`); };
    recognition.onend = () => setListening(false); recognition.onerror = () => { setListening(false); setNotice("Microphone input stopped. You can continue typing."); };
    recognitionRef.current = recognition; recognition.start(); setListening(true);
  }

  async function toggleSarvam() {
    if (sarvamRecording) { recorderRef.current?.stop(); setSarvamRecording(false); return; }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") { setNotice("Audio recording is not supported by this browser."); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true }); const recorder = new MediaRecorder(stream); chunksRef.current = [];
      recorder.ondataavailable = (event) => { if (event.data.size) chunksRef.current.push(event.data); };
      recorder.onstop = async () => { stream.getTracks().forEach((track) => track.stop()); const form = new FormData(); form.append("file", new Blob(chunksRef.current, { type: recorder.mimeType }), "consultation.webm"); const response = await fetch("/api/transcribe", { method: "POST", body: form }); const data = await response.json(); if (!response.ok) setNotice(data.error || "Sarvam transcription failed."); else if (data.transcript) { setNotes((current) => `${current}${current ? " " : ""}${data.transcript}`); setNotice(`Transcribed in ${data.languageCode || "detected language"}.`); } window.setTimeout(() => setNotice(""), 3000); };
      recorderRef.current = recorder; recorder.start(); setSarvamRecording(true);
    } catch { setNotice("Microphone access was not granted."); }
  }

  const patient = patients.find((item) => item.id === patientId);
  return (
    <AppShell active="Patients">
      <button className="back-link" onClick={() => router.back()}>Back</button>
      <PageHeading title="New visit" />
      <form onSubmit={saveVisit} className="visit-form">
        <label>Patient<select value={patientId} onChange={(event) => setPatientId(event.target.value)} required><option value="">Select patient</option>{patients.map((item) => <option value={item.id} key={item.id}>{item.name}, {item.patient_number}</option>)}</select></label>
        {patient && <p className="hint">{[patient.phone, patient.gender].filter(Boolean).join(", ")}</p>}
        {previous && <div className="previous-visit"><h2>Last time (visit {previous.visit_number})</h2><p>{previous.consultation}</p><h3>Prescription</h3><p>{previous.prescription}</p></div>}
        <div className="notes-heading"><label htmlFor="notes">Consultation notes</label><div><button type="button" className={`text-button ${listening ? "recording" : ""}`} onClick={toggleVoice}>{listening ? "Stop dictation" : "Dictate"}</button><button type="button" className={`text-button ${sarvamRecording ? "recording" : ""}`} onClick={toggleSarvam}>{sarvamRecording ? "Stop recording" : "Record with Sarvam"}</button></div></div>
        <textarea id="notes" rows={9} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Symptoms, observations and advice" required />
        <label>Prescription<textarea rows={5} value={medicine} onChange={(event) => setMedicine(event.target.value)} placeholder="Medicine, dose and how often" required /></label>
        <div className="form-row">
          <label>Medicine value (₹)<input type="number" min="0" step="0.01" value={value} onChange={(event) => setValue(event.target.value)} required /></label>
          <label>Paid now (₹)<input type="number" min="0" step="0.01" value={paidAmount} onChange={(event) => setPaidAmount(event.target.value)} /></label>
          <label>Paid by<select value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value)}><option value="cash">Cash</option><option value="upi">UPI</option><option value="card">Card</option><option value="bank_transfer">Bank transfer</option></select></label>
        </div>
        <button className="primary-button" disabled={saving}>{saving ? "Saving…" : "Save and send to pharmacy"}</button>
      </form>
      {notice && <div className="toast" role="status">{notice}</div>}
    </AppShell>
  );
}
