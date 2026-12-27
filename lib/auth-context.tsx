"use client";

import { createContext, useContext, useEffect, type ReactNode } from "react";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import { customerSupabase } from "./customer-supabase";
import { useAuthStore, useAppStore } from "./store";
import type { UserProfile, UserProfileData, UserSettingsData } from "./types";

export type CustomerUser = { uid: string; email: string | null; displayName: string | null; photoURL: string | null };

interface AuthContextType {
  user: CustomerUser | null;
  profile: UserProfile | null;
  loading: boolean;
  isConfigured: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, fullName: string) => Promise<boolean>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  saveCustomerData: (profile: UserProfileData, settings?: UserSettingsData) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);
const authUser = (user: SupabaseUser): CustomerUser => ({
  uid: user.id,
  email: user.email ?? null,
  displayName: typeof user.user_metadata.full_name === "string" ? user.user_metadata.full_name : null,
  photoURL: typeof user.user_metadata.avatar_url === "string" ? user.user_metadata.avatar_url : null,
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const { user, profile, loading, setUser, setProfile, setLoading, logout } = useAuthStore();
  const initializeUser = useAppStore((state) => state.initializeUser);
  const updateUserProfile = useAppStore((state) => state.updateUserProfile);
  const updateUserSettings = useAppStore((state) => state.updateUserSettings);

  useEffect(() => {
    if (!customerSupabase) { setLoading(false); return; }
    const client = customerSupabase;
    let active = true;
    const load = async (auth: SupabaseUser | null) => {
      if (!active) return;
      if (!auth) { logout(); setLoading(false); return; }
      const current = authUser(auth);
      setUser(current);
      initializeUser(current.uid, current.email, current.displayName);
      const [{ data }, { data: preferences }] = await Promise.all([
        client.from("profiles").select("id,email,full_name,phone,avatar_path,city,bio,role,account_status,created_at,updated_at").eq("id", auth.id).maybeSingle(),
        client.from("user_preferences").select("settings_data").eq("user_id", auth.id).maybeSingle(),
      ]);
      if (!active) return;
      if (data?.account_status === "SUSPENDED" || data?.account_status === "DELETED") {
        await client.auth.signOut(); logout(); setLoading(false); return;
      }
      const fullName = data?.full_name || current.displayName || current.email?.split("@")[0] || "Player";
      const next: UserProfile = {
        uid: auth.id, fullName, email: data?.email || current.email || "", avatarUrl: current.photoURL || undefined,
        photoURL: current.photoURL || undefined, phone: data?.phone || "", city: data?.city || "", bio: data?.bio || "",
        isPremium: false, createdAt: data?.created_at || new Date().toISOString(), updatedAt: data?.updated_at || new Date().toISOString(),
      };
      setProfile(next);
      updateUserProfile(auth.id, { fullName, email: next.email, avatarUrl: next.avatarUrl || "", phone: next.phone || "", city: next.city || "", bio: next.bio || "" });
      if (preferences?.settings_data && typeof preferences.settings_data === "object") {
        const settings = preferences.settings_data as Partial<UserSettingsData> & { savedUpiIds?: Array<{ id?: string; label?: string; value?: string; isDefault?: boolean }> };
        const savedPaymentMethods = (settings.savedUpiIds ?? []).filter((item) => typeof item.value === "string" && /^[\w.-]{2,256}@[a-zA-Z]{2,64}$/.test(item.value)).slice(0, 10).map((item) => ({ id: item.id || crypto.randomUUID(), type: "upi" as const, label: item.label || "UPI", value: item.value!, isDefault: item.isDefault === true }));
        updateUserSettings(auth.id, { emailNotifications: settings.emailNotifications, pushNotifications: settings.pushNotifications, smsNotifications: settings.smsNotifications, promotionalNotifications: settings.promotionalNotifications, tournamentNotifications: settings.tournamentNotifications, bookingReminders: settings.bookingReminders, profilePublic: settings.profilePublic, showStats: settings.showStats, showHistory: settings.showHistory, preferredPlatform: settings.preferredPlatform, favoriteGenre: settings.favoriteGenre, favoriteGames: settings.favoriteGames, steamId: settings.steamId, discordUsername: settings.discordUsername, riotId: settings.riotId, savedPaymentMethods });
      }
      setLoading(false);
    };
    void client.auth.getUser().then(({ data }) => load(data.user));
    const { data: listener } = client.auth.onAuthStateChange((_event, session) => { void load(session?.user ?? null); });
    return () => { active = false; listener.subscription.unsubscribe(); };
  }, [setUser, setProfile, setLoading, logout, initializeUser, updateUserProfile, updateUserSettings]);

  const requireClient = () => { if (!customerSupabase) throw new Error("Supabase is not configured. Set the public project URL and publishable key."); return customerSupabase; };
  const signIn = async (email: string, password: string) => {
    const { error } = await requireClient().auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw error;
  };
  const signUp = async (email: string, password: string, fullName: string) => {
    const client = requireClient();
    const { data, error } = await client.auth.signUp({ email: email.trim(), password, options: { data: { full_name: fullName.trim() }, emailRedirectTo: `${window.location.origin}/` } });
    if (error) throw error;
    return Boolean(data.session);
  };
  const signInWithGoogle = async () => {
    const { error } = await requireClient().auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${window.location.origin}/` } });
    if (error) throw error;
  };
  const signOut = async () => { const client = requireClient(); const { error } = await client.auth.signOut(); if (error) throw error; logout(); };
  const resetPassword = async (email: string) => {
    const { error } = await requireClient().auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/reset-password` });
    if (error) throw error;
  };
  const saveCustomerData = async (customerProfile: UserProfileData, settings?: UserSettingsData) => {
    const client = requireClient();
    const { data: authData } = await client.auth.getUser();
    const auth = authData.user;
    if (!auth) throw new Error("Sign in to save your customer profile.");
    const fullName = customerProfile.fullName.trim();
    if (fullName.length < 2) throw new Error("Enter your name before saving.");
    const { error } = await client.from("profiles").update({ full_name: fullName, phone: customerProfile.phone.slice(0, 32) || null, city: customerProfile.city.slice(0, 120) || null, bio: customerProfile.bio.slice(0, 1000) || null, avatar_path: auth.user_metadata.avatar_url || null, updated_at: new Date().toISOString() }).eq("id", auth.id);
    if (error) throw error;
    if (settings) {
      const savedUpiIds = settings.savedPaymentMethods.filter((item) => item.type === "upi" && /^[\w.-]{2,256}@[a-zA-Z]{2,64}$/.test(item.value)).slice(0, 10).map((item) => ({ id: item.id.slice(0, 80), label: item.label.slice(0, 60), value: item.value.slice(0, 100), isDefault: item.isDefault === true }));
      const safeSettings = { emailNotifications: settings.emailNotifications, pushNotifications: settings.pushNotifications, smsNotifications: settings.smsNotifications, promotionalNotifications: settings.promotionalNotifications, tournamentNotifications: settings.tournamentNotifications, bookingReminders: settings.bookingReminders, profilePublic: settings.profilePublic, showStats: settings.showStats, showHistory: settings.showHistory, preferredPlatform: settings.preferredPlatform, favoriteGenre: settings.favoriteGenre, favoriteGames: settings.favoriteGames.slice(0, 50), steamId: settings.steamId?.slice(0, 120) || "", discordUsername: settings.discordUsername?.slice(0, 120) || "", riotId: settings.riotId?.slice(0, 120) || "", savedUpiIds };
      const { error: preferencesError } = await client.from("user_preferences").update({ favorite_games: customerProfile.favoriteGames.slice(0, 50), preferred_platform: settings.preferredPlatform, settings_data: safeSettings, updated_at: new Date().toISOString() }).eq("user_id", auth.id);
      if (preferencesError) throw preferencesError;
    }
    const next: UserProfile = { uid: auth.id, fullName, email: auth.email || customerProfile.email, avatarUrl: auth.user_metadata.avatar_url, photoURL: auth.user_metadata.avatar_url, phone: customerProfile.phone, city: customerProfile.city, bio: customerProfile.bio, isPremium: customerProfile.membership === "Pro", createdAt: profile?.createdAt || new Date().toISOString(), updatedAt: new Date().toISOString() };
    setProfile(next);
    updateUserProfile(auth.id, { fullName, email: next.email, avatarUrl: next.avatarUrl || "", phone: next.phone || "", city: next.city || "", bio: next.bio || "", gamerTag: customerProfile.gamerTag, membership: customerProfile.membership, favoriteGames: customerProfile.favoriteGames });
  };

  return <AuthContext.Provider value={{ user, profile, loading, isConfigured: Boolean(customerSupabase), signIn, signUp, signInWithGoogle, signOut, resetPassword, saveCustomerData }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within an AuthProvider");
  return context;
}
