"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { ReactNode, useEffect, useState } from "react";
import { initials } from "@/lib/format";
import { supabase } from "@/lib/supabase";
import { Icon, IconName } from "./icon";

export type Section = "Overview" | "Patients" | "Appointments" | "Pharmacy" | "Payments" | "Reports" | "Settings";
type NavItem = { name: Section; href: string; icon: IconName };

const workspace: NavItem[] = [
  { name: "Overview", href: "/", icon: "home" },
  { name: "Patients", href: "/patients", icon: "patients" },
  { name: "Appointments", href: "/appointments", icon: "calendar" },
  { name: "Pharmacy", href: "/pharmacy", icon: "pharmacy" },
  { name: "Payments", href: "/payments", icon: "payments" },
];
const manage: NavItem[] = [
  { name: "Reports", href: "/reports", icon: "reports" },
  { name: "Settings", href: "/settings", icon: "settings" },
];

type Profile = { name: string; role: string };

export function AppShell({ active, crumb, children }: { active: Section; crumb?: string; children: ReactNode }) {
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
  // The server cannot know the theme, so wait for mount before choosing the icon.
  const isDark = mounted && resolvedTheme === "dark";
  const renderItem = (item: NavItem) => (
    <Link key={item.name} href={item.href} className={`nav-item ${active === item.name ? "active" : ""}`} aria-current={active === item.name ? "page" : undefined} onClick={() => setMenuOpen(false)}><span className="nav-icon"><Icon name={item.icon} /></span>{item.name}</Link>
  );

  return (
    <div className="app-shell">
      {menuOpen && <div className="sidebar-backdrop" onClick={() => setMenuOpen(false)} />}
      <aside className={`sidebar ${menuOpen ? "open" : ""}`} id="app-navigation">
        <div className="brand-lockup"><Image className="brand-logo" src="/sugam-logo.png" alt="Dr. Sugam, we care and cure" width={120} height={42} priority /><button type="button" className="icon-button sidebar-close" onClick={() => setMenuOpen(false)} aria-label="Close menu"><Icon name="close" /></button></div>
        <div className="practice-card">Clinic hours <span className="practice-hours">08:00 – 20:00</span></div>
        <nav className="side-nav" aria-label="Primary navigation">
          <p className="nav-label">Workspace</p>
          {(isPharmacist ? workspace.filter((item) => item.name === "Pharmacy") : workspace).map(renderItem)}
          {!isPharmacist && <><p className="nav-label nav-label-lower">Manage</p>{manage.map(renderItem)}</>}
        </nav>
        <div className="sidebar-footer">
          <div className="doctor-avatar">{initials(profile?.name ?? "")}</div>
          <div className="sidebar-user"><strong>{profile?.name ?? "Loading…"}</strong><span>{profile ? `${isPharmacist ? "Pharmacist" : "Doctor"} account` : "Clinic account"}</span></div>
          <button type="button" className="icon-button" onClick={signOut} aria-label="Sign out" title="Sign out"><Icon name="signout" /></button>
        </div>
      </aside>
      <section className="content-area">
        <header className="topbar">
          <button type="button" className="icon-button menu-button" onClick={() => setMenuOpen(true)} aria-label="Open menu" aria-expanded={menuOpen} aria-controls="app-navigation"><Icon name="menu" size={22} /></button>
          <div className="mobile-brand"><strong>{crumb ?? active}</strong></div>
          <div className="breadcrumb">{crumb ? <span>{active}</span> : <span>Sugam Homeo</span>}<b>/</b><strong>{crumb ?? active}</strong></div>
          <div className="top-actions"><button type="button" className="icon-button" aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"} onClick={() => setTheme(isDark ? "light" : "dark")}><Icon name={isDark ? "sun" : "moon"} /></button></div>
        </header>
        <main className="page-content">{children}</main>
      </section>
    </div>
  );
}

export function PageHeading({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: ReactNode }) {
  return <div className="welcome-row"><div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p className="subheading">{description}</p></div>{action}</div>;
}

export function Stat({ label, value, detail, icon, tone }: { label: string; value: string; detail: string; icon: IconName; tone: string }) {
  return <article className="stat-card"><div className={`stat-icon ${tone}`}><Icon name={icon} /></div><div><p>{label}</p><strong>{value}</strong><span>{detail}</span></div></article>;
}
