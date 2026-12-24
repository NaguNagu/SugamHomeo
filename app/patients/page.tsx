"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppShell, PageHeading } from "@/components/app-shell";
import { Icon } from "@/components/icon";
import { ageGender, initials, LOAD_ERROR, tones } from "@/lib/format";
import { supabase } from "@/lib/supabase";

type Patient = { id: string; patient_number: string; name: string; phone: string; gender: string | null; dob: string | null };

export default function PatientsPage() {
  const router = useRouter();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  useEffect(() => { async function load() { if (!supabase) return; const { data: session } = await supabase.auth.getSession(); if (!session.session) { router.replace("/login"); return; } const { data, error } = await supabase.from("patients").select("id,patient_number,name,phone,gender,dob").order("updated_at", { ascending: false }); setPatients(data || []); if (error) setLoadError(LOAD_ERROR); setLoading(false); } load(); }, [router]);
  const filtered = useMemo(() => { const value = query.toLowerCase().trim(); return value ? patients.filter((patient) => `${patient.name} ${patient.patient_number} ${patient.phone}`.toLowerCase().includes(value)) : patients; }, [patients, query]);
  return (
    <AppShell active="Patients">
      <PageHeading eyebrow="Patient records" title="Patients" description="Open a patient to see their full visit history." action={<button className="primary-button" onClick={() => router.push("/?newPatient=1")}>＋ New patient</button>} />
      {loadError && <p className="form-error page-error" role="alert">{loadError}</p>}
      <section className="panel patients-panel">
        <div className="panel-heading"><div><h2>Patient directory</h2><p>{loading ? "Loading records…" : `${patients.length} ${patients.length === 1 ? "record" : "records"} in your clinic`}</p></div></div>
        <label className="search-box"><Icon name="search" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by name, ID or phone" aria-label="Search patient directory" /></label>
        <div className="patient-table">
          <div className="table-row table-head"><span>Patient</span><span>Phone</span><span>Age / gender</span><span>Patient ID</span><span /></div>
          {filtered.map((patient, index) => (
            <Link className="table-row" key={patient.id} href={`/patients/${patient.patient_number}`}>
              <div className="patient-cell"><div className={`patient-avatar ${tones[index % 4]}`}>{initials(patient.name)}</div><div><strong>{patient.name}</strong></div></div>
              <span className="contact-cell">{patient.phone}</span><span className="visit-cell">{ageGender(patient.dob, patient.gender)}</span><span className="visit-cell">{patient.patient_number}</span><span className="row-arrow" aria-hidden="true">→</span>
            </Link>
          ))}
        </div>
        {!filtered.length && <div className="empty-state">{loading ? "Loading records…" : query ? `No patients match “${query}”.` : "No patients yet. Add your first patient to begin."}</div>}
      </section>
    </AppShell>
  );
}
