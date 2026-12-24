"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { ReactNode, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export type Section = "Overview" | "Patients" | "Appointments" | "Pharmacy" | "Payments" | "Reports" | "Settings";
type NavItem = { name: Section; href: string };

const workspace: NavItem[] = [
  { name: "Overview", href: "/" },
  { name: "Patients", href: "/patients" },
  { name: "Appointments", href: "/appointments" },
  { name: "Pharmacy", href: "/pharmacy" },
  { name: "Payments", href: "/payments" },
];
const manage: NavItem[] = [
  { name: "Reports", href: "/reports" },
  { name: "Settings", href: "/settings" },
];

type Profile = { name: string; role: string };

export function AppShell({ active, children }: { active: Section; children: ReactNode }) {
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);

  useEffect(() => {
    let current = true;
    setMounted(true);
    async function load() {
      if (!supabase) return;
      const { data } = await supabase.auth.getSession();
      if (!data.session) return;
      const { data: row } = await supabase.from("profiles").select("full_name,role").eq("id", data.session.user.id).maybeSingle();
      if (current && row) setProfile({ name: row.full_name?.trim() || "Clinic user", role: row.role });
    }
    load();
    return () => { current = false; };
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") setMenuOpen(false); };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  async function signOut() { await supabase?.auth.signOut(); router.replace("/login"); }

  const isPharmacist = profile?.role === "pharmacist";
  // The server cannot know the theme, so wait for mount before naming the other theme.
  const isDark = mounted && resolvedTheme === "dark";
  const renderItem = (item: NavItem) => (
    <Link key={item.name} href={item.href} className={`nav-item ${active === item.name ? "active" : ""}`} aria-current={active === item.name ? "page" : undefined} onClick={() => setMenuOpen(false)}>{item.name}</Link>
  );

  return (
    <div className="app-shell">
      {menuOpen && <div className="sidebar-backdrop" onClick={() => setMenuOpen(false)} />}
      <header className="mobile-bar">
        <Image src="/sugam-sign.png" alt="Dr. Sugam, we care and cure" width={126} height={36} priority />
        <button type="button" className="bar-button" onClick={() => setMenuOpen(true)} aria-expanded={menuOpen} aria-controls="app-navigation">Menu</button>
      </header>
      <aside className={`sidebar ${menuOpen ? "open" : ""}`} id="app-navigation">
        <div className="sidebar-sign"><Image src="/sugam-sign.png" alt="Dr. Sugam, we care and cure" width={182} height={52} priority /><button type="button" className="bar-button sidebar-close" onClick={() => setMenuOpen(false)}>Close</button></div>
        <nav aria-label="Primary navigation">
          {(isPharmacist ? workspace.filter((item) => item.name === "Pharmacy") : workspace).map(renderItem)}
          {!isPharmacist && <div className="nav-group">{manage.map(renderItem)}</div>}
        </nav>
        <div className="sidebar-footer">
          <p><strong>{profile?.name ?? "Loading…"}</strong>{profile && <span>{isPharmacist ? "Pharmacist" : "Doctor"}</span>}</p>
          <button type="button" onClick={() => setTheme(isDark ? "light" : "dark")}>{isDark ? "Light mode" : "Dark mode"}</button>
          <button type="button" onClick={signOut}>Sign out</button>
        </div>
      </aside>
      <main className="page-content">{children}</main>
    </div>
  );
}

export function PageHeading({ title, note, action }: { title: string; note?: ReactNode; action?: ReactNode }) {
  return <div className="page-heading"><div><h1>{title}</h1>{note && <p>{note}</p>}</div>{action}</div>;
}

/** One figure in a <dl className="figures">. `due` marks a number somebody has to act on. */
export function Figure({ label, value, due }: { label: string; value: string; due?: boolean }) {
  return <div className={due ? "due" : undefined}><dt>{label}</dt><dd>{value}</dd></div>;
}
