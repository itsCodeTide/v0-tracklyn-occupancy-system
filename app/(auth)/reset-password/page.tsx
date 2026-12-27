"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { customerSupabase } from "@/lib/customer-supabase";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (password.length < 8) { setNotice("Use at least 8 characters for your new password."); return; }
    if (password !== confirmation) { setNotice("The passwords do not match."); return; }
    if (!customerSupabase) { setNotice("Supabase is not configured."); return; }
    setBusy(true); setNotice("");
    const { error } = await customerSupabase.auth.updateUser({ password });
    setBusy(false);
    if (error) { setNotice(error.message); return; }
    setNotice("Your password was updated. Sign in with the new password.");
    window.setTimeout(() => router.push("/login"), 900);
  };

  return <main className="mx-auto flex min-h-[70vh] max-w-md items-center px-4 py-12"><section className="w-full rounded-2xl border bg-card p-6"><h1 className="text-2xl font-bold">Set a new password</h1><p className="mt-2 text-sm text-muted-foreground">Open this page from the password reset email to update your account.</p><form className="mt-6 space-y-4" onSubmit={(event) => void submit(event)}><label className="grid gap-2 text-sm font-medium">New password<input required minLength={8} type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} className="min-h-11 rounded-lg border bg-background px-3" /></label><label className="grid gap-2 text-sm font-medium">Confirm password<input required minLength={8} type="password" autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} className="min-h-11 rounded-lg border bg-background px-3" /></label><button disabled={busy} className="min-h-11 w-full rounded-lg bg-primary px-4 font-semibold text-primary-foreground disabled:opacity-50">{busy ? "Updating…" : "Update password"}</button></form>{notice && <p role="status" className="mt-4 text-sm">{notice}</p>}<Link href="/login" className="mt-4 block text-center text-sm text-primary underline">Back to sign in</Link></section></main>;
}
