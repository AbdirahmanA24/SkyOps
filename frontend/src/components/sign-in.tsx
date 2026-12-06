"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";

export function SignIn({ client }: { client: SupabaseClient }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setPending(true);
    setError("");
    try {
      const { error } = await client.auth.signInWithPassword({
        email: String(values.get("email")).trim(),
        password: String(values.get("password")),
      });
      if (error) setError(error.message);
    } catch {
      setError("Unable to reach the sign-in service.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="ops-panel mx-auto mt-[clamp(1rem,7dvh,5rem)] grid max-w-4xl overflow-hidden md:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <div className="radar-field flex min-h-[clamp(7rem,20dvh,9rem)] flex-col justify-end border-b border-line p-5 md:border-r md:border-b-0 md:p-8">
        <span aria-hidden="true" className="radar-track" />
        <p className="console-label relative mb-2 text-signal">SkyOps simulation</p>
        <p className="relative max-w-64 text-2xl leading-tight font-semibold tracking-tight sm:text-3xl">Flight operations control</p>
      </div>
      <form onSubmit={signIn} className="flex min-w-0 flex-col gap-4 p-5 sm:p-8 md:justify-center">
        <div className="mb-1">
          <h1 className="text-2xl font-semibold tracking-tight">Sign in to SkyOps</h1>
          <p className="mt-1 text-sm text-muted">Use your operator account.</p>
        </div>
        <label className="block text-sm text-slate-200">Email<input name="email" type="email" autoComplete="username" required className="ops-field mt-1.5" /></label>
        <label className="block text-sm text-slate-200">Password<input name="password" type="password" autoComplete="current-password" required className="ops-field mt-1.5" /></label>
        {error && <p role="alert" className="rounded border border-critical/25 bg-critical/10 p-3 text-sm text-critical">{error}</p>}
        <button disabled={pending} className="ops-primary mt-1">{pending ? "Signing in…" : "Sign in"}</button>
        <Link href="/demo" className="ops-button">Try Demo <span aria-hidden="true">→</span></Link>
      </form>
    </div>
  );
}
