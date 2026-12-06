"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { SignIn } from "@/components/sign-in";
import { supabase, useSession } from "@/lib/supabase-session";

export function LoginScreen({ destination }: { destination: string }) {
  const session = useSession();
  const router = useRouter();

  useEffect(() => {
    if (session) router.replace(destination);
  }, [destination, router, session]);

  if (!supabase) return <p role="alert" className="ops-panel mx-auto mt-8 max-w-xl p-5 text-critical">SkyOps sign-in is unavailable. Check the Supabase configuration.</p>;
  if (session !== null) return <p role="status" className="ops-panel mx-auto mt-8 max-w-xl p-5 text-muted">Checking session…</p>;

  return <SignIn client={supabase} />;
}
