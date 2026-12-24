"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppShell, PageHeading } from "@/components/app-shell";
import { ageGender, LOAD_ERROR } from "@/lib/format";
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
      <PageHeading title="Patients" note={loading ? undefined : `${patients.length} ${patients.length === 1 ? "record" : "records"}`} action={<button className="primary-button" onClick={() => router.push("/?newPatient=1")}>New patient</button>} />
      {loadError && <p className="form-error page-error" role="alert">{loadError}</p>}
      <input type="search" className="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find by name, number or phone" aria-label="Search patients" />
      {filtered.length > 0 && <div className="table directory-table">
        <div className="table-head"><span>Number</span><span>Name</span><span>Phone</span><span>Age and gender</span></div>
        {filtered.map((patient) => <Link className="table-row" key={patient.id} href={`/patients/${patient.patient_number}`}><span>{patient.patient_number}</span><strong>{patient.name}</strong><span>{patient.phone}</span><span>{ageGender(patient.dob, patient.gender)}</span></Link>)}
      </div>}
      {!filtered.length && <p className="empty-state">{loading ? "Loading patients…" : query ? `No patients match “${query}”.` : "No patients yet. Add the first one with New patient."}</p>}
    </AppShell>
  );
}
