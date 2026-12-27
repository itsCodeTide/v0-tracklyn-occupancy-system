"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Gamepad2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/lib/supabase";
import { getAuthErrorMessage } from "@/lib/auth-error-message";
import { toast } from "sonner";

export default function ResetPasswordPage() {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (password.length < 6) { toast.error("Password must be at least 6 characters."); return; }
    if (!supabase) { toast.error("Supabase configuration is missing."); return; }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) { toast.error(getAuthErrorMessage(error, "Could not update your password.")); return; }
    toast.success("Password updated. Sign in with your new password.");
    await supabase.auth.signOut();
    router.replace("/login");
  };

  return <main className="flex min-h-screen items-center justify-center px-4 py-12">
    <section className="w-full max-w-md rounded-2xl border bg-card p-8">
      <Link href="/" className="mb-8 flex items-center justify-center gap-2">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary"><Gamepad2 className="h-6 w-6" /></span>
        <span className="text-xl font-bold">Tracklyn</span>
      </Link>
      <h1 className="text-center text-2xl font-bold">Set a new password</h1>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <div className="space-y-2"><Label htmlFor="password">New password</Label><Input id="password" type="password" minLength={6} required value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" /></div>
        <Button className="w-full" disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Update password"}</Button>
      </form>
    </section>
  </main>;
}
