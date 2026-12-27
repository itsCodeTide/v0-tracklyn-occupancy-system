"use client";

import { createContext, useContext, useEffect, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import { useAuthStore, useAppStore } from "./store";
import type { AppUser, UserProfile } from "./types";

export async function refreshAccountData(userId: string) {
  if (!supabase) return;
  const [preferences, bookings, payments, notifications, favorites] = await Promise.all([
    supabase.from("user_preferences").select("*").eq("user_id", userId).maybeSingle(),
    supabase.from("app_bookings").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
    supabase.from("app_payments").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
    supabase.from("notifications").select("id,user_id,kind,title,body,read_at,created_at,related_app_booking_id").eq("user_id", userId).order("created_at", { ascending: false }),
    supabase.from("app_favorites").select("user_id,item_type,item_id,created_at").eq("user_id", userId),
  ]);
  const queryError = preferences.error || bookings.error || payments.error || notifications.error || favorites.error;
  if (queryError) {
    console.error("Supabase account data refresh failed", queryError.message);
    return;
  }
  useAppStore.getState().replaceAccountData(
    userId,
    preferences.data,
    bookings.data ?? [],
    payments.data ?? [],
    notifications.data ?? [],
    favorites.data ?? [],
  );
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

  useEffect(() => {
    const client = supabase;
    if (!client) { setLoading(false); return; }
    let active = true;

    const loadAccount = async (authUser: User | null) => {
      if (!authUser) { logout(); setLoading(false); return; }
      const user = appUser(authUser);
      setUser(user);
      initializeUser(user.id, user.email, user.displayName);

      const { data: row, error } = await client.from("profiles")
        .select("id,email,full_name,phone,avatar_path,city,bio,gamer_tag,membership_tier,role,account_status,created_at,updated_at")
        .eq("id", user.id).maybeSingle();
      if (!active) return;
      if (error) { console.error("Supabase profile load failed", error.message); setLoading(false); return; }

      const profileRow = row;
      if (profileRow) {
        setProfile({
          uid: profileRow.id,
          email: profileRow.email,
          fullName: profileRow.full_name || user.displayName || "Gamer",
          phone: profileRow.phone ?? "",
          avatarUrl: profileRow.avatar_path ?? user.photoURL ?? undefined,
          photoURL: profileRow.avatar_path ?? user.photoURL ?? undefined,
          city: profileRow.city ?? "Surat",
          bio: profileRow.bio ?? "",
          isPremium: false,
          createdAt: profileRow.created_at,
          updatedAt: profileRow.updated_at,
        });
        hydrateUserProfile(user.id, {
          fullName: profileRow.full_name || user.displayName || "Player One",
          email: profileRow.email,
          avatarUrl: profileRow.avatar_path ?? user.photoURL ?? "",
          phone: profileRow.phone ?? "",
          city: profileRow.city ?? "Surat",
          bio: profileRow.bio ?? "",
          gamerTag: profileRow.gamer_tag || undefined,
          membership: profileRow.membership_tier === "Pro" ? "Pro" : "Free",
        });
      }

      if (!active) return;
      await refreshAccountData(user.id);
      setLoading(false);
    };

    void client.auth.getUser().then(({ data }) => loadAccount(data.user));
    const { data: listener } = client.auth.onAuthStateChange((_event, session) => {
      window.setTimeout(() => { if (active) void loadAccount(session?.user ?? null); }, 0);
    });
    return () => { active = false; listener.subscription.unsubscribe(); };
  }, [hydrateUserProfile, initializeUser, logout, setLoading, setProfile, setUser]);

  useEffect(() => {
    const client = supabase;
    const userId = user?.id;
    if (!client || !userId) return;
    let active = true;
    const refresh = () => { if (active) void refreshAccountData(userId); };
    const channel = client.channel(`account-data:${userId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "profiles", filter: `id=eq.${userId}` }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "user_preferences", filter: `user_id=eq.${userId}` }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "app_bookings", filter: `user_id=eq.${userId}` }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "app_payments", filter: `user_id=eq.${userId}` }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "app_favorites", filter: `user_id=eq.${userId}` }, refresh)
      .subscribe();
    return () => { active = false; void client.removeChannel(channel); };
  }, [user?.id]);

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
        options: { data: { full_name: fullName.trim() }, emailRedirectTo: window.location.origin },
      });
      if (error) throw error;
      return Boolean(data.session);
    },
    signInWithGoogle: async () => {
      if (!supabase) throw new Error("Supabase configuration is missing.");
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${window.location.origin}/` },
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
        redirectTo: `${window.location.origin}/reset-password`,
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
