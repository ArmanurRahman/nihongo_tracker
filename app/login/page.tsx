"use client";

import { FormEvent, useEffect, useState } from "react";
import SiteNav from "@/components/site-nav";

export default function LoginPage() {
  const [returnTo, setReturnTo] = useState("/");
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const nextPath = new URLSearchParams(window.location.search).get("next");
    if (nextPath?.startsWith("/") && !nextPath.startsWith("//")) setReturnTo(nextPath);
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/auth/${mode === "login" ? "login" : "register"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to continue.");
      window.location.assign(returnTo);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Unable to continue.");
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <SiteNav links={[{ href: "/", label: "Back to roadmap" }]} showAccount={false} />
      <section className="auth-card">
        <div className="eyebrow"><span className="eyebrow-line" /> YOUR PERSONAL STUDY SPACE</div>
        <h1>{mode === "login" ? "Welcome back." : "Start your journey."}</h1>
        <p>Save your JLPT progress, notes, vocabulary, and study history.</p>
        <form className="auth-form" onSubmit={submit}>
          <label htmlFor="email">Email address</label>
          <input id="email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} />
          <label htmlFor="password">Password</label>
          <input id="password" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} required minLength={mode === "register" ? 12 : 1} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} />
          {mode === "register" && <span className="auth-hint">Use at least 12 characters.</span>}
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button className="primary-button auth-submit" type="submit" disabled={busy}>{busy ? "One moment…" : mode === "login" ? "Sign in" : "Create account"} <span>→</span></button>
        </form>
        <p className="auth-switch">
          {mode === "login" ? "New here?" : "Already have an account?"}{" "}
          <button type="button" onClick={() => { setError(""); setMode(mode === "login" ? "register" : "login"); }}>
            {mode === "login" ? "Create an account" : "Sign in"}
          </button>
        </p>
        <p className="auth-privacy">Your study records are private to your account.</p>
      </section>
    </main>
  );
}
