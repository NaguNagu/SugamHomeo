"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthLayout } from "@/components/auth-layout";
import { PasswordInput } from "@/components/password-input";
import { isServiceError, SERVICE_DOWN, signInMessage } from "@/lib/auth-errors";
import { supabase } from "@/lib/supabase";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    supabase?.auth.getSession().then(({ data }) => {
      if (data.session) router.replace("/");
    });
  }, [router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) {
      setError("Supabase is not configured in this environment.");
      return;
    }
    setLoading(true);
    setError("");
    const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (signInError) {
      setError(signInMessage(signInError));
      setLoading(false);
      return;
    }
    const { data: profile, error: profileError } = await supabase.from("profiles").select("role").eq("id", signInData.user.id).maybeSingle();
    if (profileError) {
      await supabase.auth.signOut();
      setError(isServiceError(profileError) ? SERVICE_DOWN : "Your password was accepted, but your clinic profile couldn’t be loaded. Contact the clinic administrator.");
      setLoading(false);
      return;
    }
    if (!profile?.role) {
      await supabase.auth.signOut();
      setError("This account is not provisioned for Sugam Homeo. Contact the clinic administrator.");
      setLoading(false);
      return;
    }
    router.replace(profile.role === "pharmacist" ? "/pharmacy" : "/");
  }

  return (
    <AuthLayout kicker="A calmer way to care" headline="Every visit," emphasis="remembered." tagline="Secure patient records for the Sugam Homeo practice." eyebrow="Welcome back" title="Sign in to your workspace" description="Use your clinic account to continue.">
      <form onSubmit={handleSubmit} className="login-form">
        <label htmlFor="email">Email address</label>
        <input id="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" required autoComplete="email" />
        <div className="password-label-row"><label htmlFor="password">Password</label><Link href="/forgot-password">Forgot password?</Link></div>
        <PasswordInput id="password" value={password} onChange={setPassword} placeholder="Enter your password" autoComplete="current-password" />
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="primary-button login-button" disabled={loading}>{loading ? "Signing in…" : "Sign in"}</button>
      </form>
      <p className="login-footer">Need access? Contact the clinic administrator.</p>
    </AuthLayout>
  );
}
