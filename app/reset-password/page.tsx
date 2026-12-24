"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AuthLayout } from "@/components/auth-layout";
import { PasswordInput } from "@/components/password-input";
import { isServiceError, SERVICE_DOWN } from "@/lib/auth-errors";
import { supabase } from "@/lib/supabase";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!supabase) return;
    let mounted = true;
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (mounted && (event === "PASSWORD_RECOVERY" || Boolean(session))) setReady(true);
    });
    supabase.auth.getSession().then(({ data }) => {
      if (mounted && data.session) setReady(true);
    });
    return () => { mounted = false; listener.subscription.unsubscribe(); };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (!supabase || !ready) {
      setError("This reset link is invalid or has expired. Request a new one.");
      return;
    }
    if (password.length < 8) {
      setError("Your new password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("The passwords do not match.");
      return;
    }
    setLoading(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (updateError) {
      setError(isServiceError(updateError) ? SERVICE_DOWN : updateError.code === "same_password" ? "Choose a password you haven’t used for this account." : updateError.code === "weak_password" ? "That password is too weak. Use a longer mix of letters, numbers and symbols." : "We couldn’t update your password. Request a new reset link and try again.");
      return;
    }
    await supabase.auth.signOut();
    setMessage("Your password has been updated. You can now sign in securely.");
    setTimeout(() => router.replace("/login"), 1200);
  }

  return (
    <AuthLayout kicker="Secure access" headline="Back to" emphasis="care." tagline="Choose a new password for your Sugam Homeo account." eyebrow="Account recovery" title="Create a new password" description="Use at least 8 characters and keep it private.">
      <form onSubmit={handleSubmit} className="login-form">
        <label htmlFor="new-password">New password</label>
        <PasswordInput id="new-password" value={password} onChange={setPassword} placeholder="Enter a new password" minLength={8} autoComplete="new-password" />
        <label htmlFor="confirm-password">Confirm new password</label>
        <PasswordInput id="confirm-password" value={confirmPassword} onChange={setConfirmPassword} placeholder="Repeat the new password" minLength={8} autoComplete="new-password" />
        {error && <p className="form-error" role="alert">{error}</p>}
        {message && <p className="form-success" role="status">{message}</p>}
        <button className="primary-button login-button" disabled={loading || Boolean(message)}>{loading ? "Updating…" : "Update password"}</button>
      </form>
      <Link className="login-back-link" href="/login">← Back to sign in</Link>
    </AuthLayout>
  );
}
