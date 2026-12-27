"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { adminSupabase } from "@/lib/admin-supabase";

type AdminProfile = { role: string; accountStatus: string; fullName: string };
type AdminAuthValue = { user: (User & { uid: string }) | null; profile: AdminProfile | null; loading: boolean; configured: boolean; signIn: (email: string, password: string) => Promise<void>; signOut: () => Promise<void> };
const Context = createContext<AdminAuthValue | null>(null);

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<(User & { uid: string }) | null>(null);
  const [profile, setProfile] = useState<AdminProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const loadUser = useCallback(async (authUser: User | null) => {
    if (!authUser || !adminSupabase) { setUser(null); setProfile(null); setLoading(false); return; }
    const { data, error } = await adminSupabase.from("profiles").select("role,account_status,full_name").eq("id", authUser.id).maybeSingle();
    if (error || !data || data.role !== "SUPER_ADMIN" || data.account_status !== "ACTIVE") {
      await adminSupabase.auth.signOut(); setUser(null); setProfile(null); setLoading(false); return;
    }
    setUser(Object.assign(authUser, { uid: authUser.id }));
    setProfile({ role: data.role, accountStatus: data.account_status, fullName: data.full_name ?? "" });
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!adminSupabase) { setLoading(false); return; }
    void adminSupabase.auth.getUser().then(({ data }) => loadUser(data.user));
    const { data: listener } = adminSupabase.auth.onAuthStateChange((_event, session) => { window.setTimeout(() => { void loadUser(session?.user ?? null); }, 0); });
    return () => listener.subscription.unsubscribe();
  }, [loadUser]);

  const value = useMemo<AdminAuthValue>(() => ({
    user, profile, loading, configured: Boolean(adminSupabase),
    signIn: async (email, password) => {
      if (!adminSupabase) throw new Error("Admin Supabase configuration is missing.");
      const { data, error } = await adminSupabase.auth.signInWithPassword({ email, password });
      if (error || !data.user) throw new Error(error?.message ?? "Could not sign in.");
      const { data: row, error: profileError } = await adminSupabase.from("profiles").select("role,account_status").eq("id", data.user.id).maybeSingle();
      if (profileError || row?.role !== "SUPER_ADMIN" || row.account_status !== "ACTIVE") { await adminSupabase.auth.signOut(); throw new Error("This Supabase account is not an active super admin."); }
      await loadUser(data.user);
    },
    signOut: async () => { if (adminSupabase) await adminSupabase.auth.signOut(); setUser(null); setProfile(null); },
  }), [user, profile, loading, loadUser]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useAdminAuth() {
  const value = useContext(Context);
  if (!value) throw new Error("useAdminAuth must be used inside AdminAuthProvider.");
  return value;
}
