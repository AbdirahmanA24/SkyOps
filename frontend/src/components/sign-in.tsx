"use client";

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

  const field = "mt-1 block w-full rounded-md border border-slate-700 bg-[#0d1727] px-3 py-2";
  return (
    <form onSubmit={signIn} className="mx-auto mt-14 max-w-sm space-y-4 rounded-lg border border-slate-800 bg-[#101c2e] p-6">
      <h1 className="text-xl font-semibold">Sign in to SkyOps</h1>
      <label className="block text-sm">Email<input name="email" type="email" autoComplete="username" required className={field} /></label>
      <label className="block text-sm">Password<input name="password" type="password" autoComplete="current-password" required className={field} /></label>
      {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
      <button disabled={pending} className="rounded-md bg-blue-500 px-4 py-2 font-semibold text-slate-950 disabled:opacity-50">{pending ? "Signing in…" : "Sign in"}</button>
    </form>
  );
}
