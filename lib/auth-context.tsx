"use client";

import { createContext, useContext, useEffect, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import { useAuthStore, useAppStore } from "./store";
import type { AppUser, UserProfile } from "./types";

export async function refreshAccountData(userId: string) {
  if (!supabase) throw new Error("Supabase configuration is missing.");
  const [preferences, bookings, payments] = await Promise.all([
    supabase.from("user_preferences").select("*").eq("user_id", userId).maybeSingle(),
    supabase.from("app_bookings").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
    supabase.from("app_payments").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
  ]);
  const error = preferences.error || bookings.error || payments.error;
  if (error) throw error;
  useAppStore.getState().replaceAccountData(userId, preferences.data ?? null, bookings.data ?? [], payments.data ?? []);
}

interface AuthContextType {
  user: AppUser | null;
  profile: UserProfile | null;
  loading: boolean;
  isConfigured: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, fullName: string) => Promise<boolean>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

function appUser(user: User): AppUser {
  return Object.assign(user, {
    uid: user.id,
    displayName: user.user_metadata.full_name ?? user.user_metadata.name ?? null,
    photoURL: user.user_metadata.avatar_url ?? user.user_metadata.picture ?? null,
  });
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const { user, profile, loading, setUser, setProfile, setLoading, logout } = useAuthStore();
  const initializeUser = useAppStore((state) => state.initializeUser);
  const hydrateUserProfile = useAppStore((state) => state.hydrateUserProfile);
  const replaceAccountData = useAppStore((state) => state.replaceAccountData);

  useEffect(() => {
    const client = supabase;
    if (!client) { setLoading(false); return; }
    let active = true;

    let generation = 0;
    let loadedUserId: string | null | undefined;
    let loadingUserId: string | null | undefined;

    const loadAccount = async (authUser: User | null) => {
      const userId = authUser?.id ?? null;
      if (loadingUserId === userId || loadedUserId === userId) return;
      const requestGeneration = ++generation;
      loadingUserId = userId;
      if (!authUser) {
        loadedUserId = null;
        logout();
        setLoading(false);
        loadingUserId = undefined;
        return;
      }

      setLoading(true);
      const user = appUser(authUser);
      setUser(user);
      setProfile(null);
      initializeUser(user.id, user.email, user.displayName);
      try {
        const [profileResult, preferences, bookings, payments] = await Promise.all([
          client.from("profiles").select("id,email,full_name,phone,avatar_path,city,bio,gamer_tag,membership_tier,role,account_status,created_at,updated_at").eq("id", user.id).maybeSingle(),
          client.from("user_preferences").select("*").eq("user_id", user.id).maybeSingle(),
          client.from("app_bookings").select("*").eq("user_id", user.id).order("created_at", { ascending: false }),
          client.from("app_payments").select("*").eq("user_id", user.id).order("created_at", { ascending: false }),
        ]);
        if (!active || requestGeneration !== generation) return;
        if (profileResult.error) throw profileResult.error;

        const row = profileResult.data;
        if (row) {
          setProfile({
            uid: row.id, email: row.email, fullName: row.full_name || user.displayName || "Gamer",
            phone: row.phone ?? "", avatarUrl: row.avatar_path ?? user.photoURL ?? undefined,
            photoURL: row.avatar_path ?? user.photoURL ?? undefined, city: row.city ?? "Surat",
            bio: row.bio ?? "", isPremium: row.membership_tier === "Pro",
            createdAt: row.created_at, updatedAt: row.updated_at,
          });
          hydrateUserProfile(user.id, {
            fullName: row.full_name || user.displayName || "Player One", email: row.email,
            avatarUrl: row.avatar_path ?? user.photoURL ?? "", phone: row.phone ?? "",
            city: row.city ?? "Surat", bio: row.bio ?? "", gamerTag: row.gamer_tag || undefined,
            membership: row.membership_tier === "Pro" ? "Pro" : "Free",
          });
        } else {
          setProfile(null);
        }
        replaceAccountData(user.id, preferences.data ?? null, bookings.data ?? [], payments.data ?? []);
        loadedUserId = user.id;
      } catch (error) {
        console.error("Supabase account load failed", error instanceof Error ? error.message : error);
      } finally {
        if (active && requestGeneration === generation) setLoading(false);
        if (loadingUserId === userId) loadingUserId = undefined;
      }
    };

    const { data: listener } = client.auth.onAuthStateChange((event, session) => {
      if (event === "TOKEN_REFRESHED") {
        if (session?.user) setUser(appUser(session.user));
        return;
      }
      window.setTimeout(() => { if (active) void loadAccount(session?.user ?? null); }, 0);
    });
    void client.auth.getSession().then(({ data, error }) => {
      if (error) { console.error("Supabase session restore failed", error.message); setLoading(false); return; }
      if (active) void loadAccount(data.session?.user ?? null);
    });
    return () => { active = false; listener.subscription.unsubscribe(); };
  }, [hydrateUserProfile, initializeUser, logout, replaceAccountData, setLoading, setProfile, setUser]);

  const value: AuthContextType = {
    user,
    profile,
    loading,
    isConfigured: Boolean(supabase),
    signIn: async (email, password) => {
      if (!supabase) throw new Error("Supabase configuration is missing.");
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw error;
    },
    signUp: async (email, password, fullName) => {
      if (!supabase) throw new Error("Supabase configuration is missing.");
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(), password,
        options: { data: { full_name: fullName.trim() }, emailRedirectTo: `${window.location.origin}/auth/callback?next=/` },
      });
      if (error) throw error;
      return Boolean(data.session);
    },
    signInWithGoogle: async () => {
      if (!supabase) throw new Error("Supabase configuration is missing.");
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${window.location.origin}/auth/callback?next=/` },
      });
      if (error) throw error;
    },
    signOut: async () => {
      if (!supabase) throw new Error("Supabase configuration is missing.");
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      logout();
    },
    resetPassword: async (email) => {
      if (!supabase) throw new Error("Supabase configuration is missing.");
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
      });
      if (error) throw error;
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within an AuthProvider");
  return context;
}
