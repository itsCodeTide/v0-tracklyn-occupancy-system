"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Gamepad2, ShieldCheck } from "lucide-react";
import { useAdminAuth } from "@/lib/admin-auth-context";

export default function AdminLoginPage() {
  const router = useRouter();
  const { signIn, configured } = useAdminAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setError("");
    try { await signIn(email.trim().toLowerCase(), password); router.replace("/admin"); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Could not sign in."); }
    finally { setBusy(false); }
  };
  return <main className="flex min-h-[calc(100vh-2rem)] items-center justify-center px-4 py-10"><section className="w-full max-w-md rounded-2xl border bg-card p-6 shadow-xl sm:p-8"><div className="mb-6 flex items-center gap-3"><span className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/15 text-primary"><Gamepad2 /></span><div><p className="text-xs font-semibold uppercase tracking-[.18em] text-primary">Tracklyn</p><h1 className="text-2xl font-bold">Admin sign in</h1></div></div><p className="mb-6 text-sm text-muted-foreground">Sign in with the Supabase Auth account that has an active SUPER_ADMIN role.</p>{!configured && <p role="alert" className="mb-4 rounded-lg border border-destructive/40 p-3 text-sm text-destructive">Configure the Supabase public URL and publishable key to enable admin sign in.</p>}{error && <p role="alert" className="mb-4 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}<form onSubmit={(event) => void submit(event)} className="space-y-4"><label className="grid gap-1.5 text-sm font-medium">Email<input required autoComplete="username" type="email" value={email} onChange={(event) => setEmail(event.target.value)} className="min-h-11 rounded-lg border bg-background px-3" /></label><label className="grid gap-1.5 text-sm font-medium">Password<input required autoComplete="current-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} className="min-h-11 rounded-lg border bg-background px-3" /></label><button disabled={busy || !configured} className="flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-primary px-4 font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50"><ShieldCheck className="h-4 w-4" />{busy ? "Verifying access…" : "Sign in securely"}</button></form><p className="mt-5 text-center text-xs text-muted-foreground">Admin access is checked again by every server API request.</p><Link href="/" className="mt-5 block text-center text-sm text-primary underline">Return to Tracklyn</Link></section></main>;
}
