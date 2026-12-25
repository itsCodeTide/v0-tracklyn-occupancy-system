"use client";

import { createContext, useContext, useEffect, type ReactNode } from "react";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import { isSupabaseConfigured, supabase } from "./supabase";
import { useAuthStore, useAppStore } from "./store";
import type { AppAuthUser, UserProfile } from "./types";

interface AuthContextType {
  user: AppAuthUser | null;
  profile: UserProfile | null;
  loading: boolean;
  isConfigured: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, fullName: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  updatePassword: (password: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

const toAppUser = (user: SupabaseUser): AppAuthUser => ({
  uid: user.id,
  email: user.email ?? null,
  displayName: user.user_metadata.full_name ?? user.user_metadata.name ?? null,
  photoURL: user.user_metadata.avatar_url ?? null,
});

const toProfile = (user: SupabaseUser): UserProfile | null => {
  if (!user.email) return null;
  return {
    uid: user.id,
    fullName: user.user_metadata.full_name ?? user.user_metadata.name ?? "Gamer",
    email: user.email,
    avatarUrl: user.user_metadata.avatar_url,
    photoURL: user.user_metadata.avatar_url,
    isPremium: false,
    createdAt: user.created_at as unknown as UserProfile["createdAt"],
    updatedAt: user.updated_at as unknown as UserProfile["updatedAt"],
  };
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const { user, profile, loading, setUser, setProfile, setLoading, logout } = useAuthStore();
  const initializeUser = useAppStore((state) => state.initializeUser);
  const updateUserProfile = useAppStore((state) => state.updateUserProfile);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let active = true;
    const syncUser = (authUser: SupabaseUser | null) => {
      if (!active) return;
      if (!authUser) {
        logout();
        setLoading(false);
        return;
      }
      const appUser = toAppUser(authUser);
      setUser(appUser);
      setProfile(toProfile(authUser));
      initializeUser(appUser.uid, appUser.email, appUser.displayName);
      updateUserProfile(appUser.uid, {
        fullName: appUser.displayName || "Player One",
        email: appUser.email || "",
        avatarUrl: appUser.photoURL || "",
      });
      setLoading(false);
    };

    void supabase.auth.getUser().then(({ data, error }) => {
      if (error) console.error("Supabase session lookup failed:", error.message);
      syncUser(data.user);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      syncUser(session?.user ?? null);
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [setUser, setProfile, setLoading, logout, initializeUser, updateUserProfile]);

  const requireSupabase = () => {
    if (!supabase) throw new Error("Supabase is not configured. Add the project URL and publishable key.");
    return supabase;
  };

  const signIn = async (email: string, password: string) => {
    const client = requireSupabase();
    const { error } = await client.auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw error;
  };

  const signUp = async (email: string, password: string, fullName: string) => {
    const client = requireSupabase();
    const { error } = await client.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { full_name: fullName.trim() }, emailRedirectTo: `${window.location.origin}/login` },
    });
    if (error) throw error;
  };

  const signInWithGoogle = async () => {
    const client = requireSupabase();
    const { error } = await client.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/` },
    });
    if (error) throw error;
  };

  const signOut = async () => {
    const client = requireSupabase();
    const { error } = await client.auth.signOut();
    if (error) throw error;
    logout();
  };

  const resetPassword = async (email: string) => {
    const client = requireSupabase();
    const { error } = await client.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) throw error;
  };

  const updatePassword = async (password: string) => {
    const client = requireSupabase();
    const { error } = await client.auth.updateUser({ password });
    if (error) throw error;
  };

  return (
    <AuthContext.Provider value={{ user, profile, loading, isConfigured: isSupabaseConfigured, signIn, signUp, signInWithGoogle, signOut, resetPassword, updatePassword }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within an AuthProvider");
  return context;
}
