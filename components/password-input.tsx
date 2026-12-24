"use client";

import { useState } from "react";

export function PasswordInput({ id, value, onChange, placeholder, autoComplete, minLength }: { id: string; value: string; onChange: (value: string) => void; placeholder: string; autoComplete: string; minLength?: number }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="password-field">
      <input id={id} type={visible ? "text" : "password"} value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} required minLength={minLength} autoComplete={autoComplete} />
      <button type="button" onClick={() => setVisible((current) => !current)} aria-label={visible ? "Hide password" : "Show password"}>{visible ? "Hide" : "Show"}</button>
    </div>
  );
}
