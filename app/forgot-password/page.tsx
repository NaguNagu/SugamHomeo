"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { AuthLayout } from "@/components/auth-layout";
import { isServiceError, SERVICE_DOWN } from "@/lib/auth-errors";
import { supabase } from "@/lib/supabase";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (!supabase) {
      setError("Password recovery is not configured in this environment.");
      return;
    }
    setLoading(true);
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setLoading(false);
    if (resetError) {
      setError(isServiceError(resetError) ? SERVICE_DOWN : resetError.status === 429 ? "Too many reset requests. Wait a few minutes, then try again." : "We couldn’t send the reset email. Please try again or contact the clinic administrator.");
      return;
    }
    setMessage("If an account exists for this email, a password reset link is on its way.");
  }

  return (
    <AuthLayout kicker="Secure access" headline="A fresh" emphasis="start." tagline="Recover your Sugam Homeo clinic account securely." eyebrow="Account recovery" title="Reset your password" description="Enter your clinic email and we’ll send a secure reset link.">
      <form onSubmit={handleSubmit} className="login-form">
        <label htmlFor="email">Email address</label>
        <input id="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" required autoComplete="email" />
        {error && <p className="form-error" role="alert">{error}</p>}
        {message && <p className="form-success" role="status">{message}</p>}
        <button className="primary-button login-button" disabled={loading}>{loading ? "Sending…" : "Send reset link"}</button>
      </form>
      <Link className="login-back-link" href="/login">← Back to sign in</Link>
    </AuthLayout>
  );
}
