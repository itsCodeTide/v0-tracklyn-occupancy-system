"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { EmailOtpType } from "@supabase/supabase-js";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/lib/supabase";
import { syncAuthProfileToDatabase } from "@/lib/auth-context";

export default function AuthCallbackPage() {
  const router = useRouter();
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const searchParams = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const rawNext = searchParams.get("next") || "/";
    const next = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/";
    const errorDescription =
      searchParams.get("error_description") ||
      searchParams.get("error") ||
      hashParams.get("error_description") ||
      hashParams.get("error");

    const client = supabase;
    if (!client) {
      setError("Supabase authentication is not configured.");
      return;
    }
    if (errorDescription) {
      setError(errorDescription);
      return;
    }

    const finish = async () => {
      const code = searchParams.get("code");
      const hashAccessToken = hashParams.get("access_token");
      const hashRefreshToken = hashParams.get("refresh_token");

      if (code) {
        const { error: exchangeError } = await client.auth.exchangeCodeForSession(code);
        if (exchangeError) {
          const { data } = await client.auth.getSession();
          if (!data.session) throw exchangeError;
        }
      } else if (hashAccessToken && hashRefreshToken) {
        const { error: setSessionError } = await client.auth.setSession({
          access_token: hashAccessToken,
          refresh_token: hashRefreshToken,
        });
        if (setSessionError) throw setSessionError;
      } else {
        const tokenHash = searchParams.get("token_hash");
        const type = searchParams.get("type");
        const acceptedTypes: EmailOtpType[] = [
          "signup",
          "recovery",
          "email",
          "email_change",
          "invite",
          "magiclink",
        ];
        if (tokenHash && type && acceptedTypes.includes(type as EmailOtpType)) {
          const { error: verifyError } = await client.auth.verifyOtp({
            token_hash: tokenHash,
            type: type as EmailOtpType,
          });
          if (verifyError) throw verifyError;
        }
      }

      const { data, error: sessionError } = await client.auth.getSession();
      if (sessionError) throw sessionError;
      if (!data.session) {
        throw new Error("No signed-in session was returned. Please try again.");
      }

      // Guarantee Google OAuth / Email user details are stored in Supabase public.profiles
      await syncAuthProfileToDatabase(data.session.user);

      if (active) router.replace(next);
    };

    void finish().catch((cause: unknown) => {
      if (active) setError(cause instanceof Error ? cause.message : "Could not finish signing in.");
    });
    return () => {
      active = false;
    };
  }, [router]);

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <section className="w-full max-w-md rounded-2xl border bg-card p-8 text-center">
        {error ? (
          <>
            <h1 className="text-xl font-semibold">Sign-in did not complete</h1>
            <p className="mt-2 text-sm text-muted-foreground">{error}</p>
            <Button asChild className="mt-6 w-full">
              <Link href="/login">Return to sign in</Link>
            </Button>
          </>
        ) : (
          <>
            <Loader2 className="mx-auto h-8 w-8 animate-spin text-primary" />
            <h1 className="mt-4 text-xl font-semibold">Finishing sign-in</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Saving your Tracklyn profile &amp; restoring your account…
            </p>
          </>
        )}
      </section>
    </main>
  );
}
