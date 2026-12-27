import { NextResponse } from "next/server";
import { getFirebaseAdminAuth, verifyFirebaseBearerToken } from "@/lib/firebase-admin-auth";
import { createServiceClient } from "@/lib/server-auth";

const PROFILE_KEYS = ["city", "bio", "interests", "favoriteGames", "gamerTag", "membership", "isPremium"] as const;
const PREFERENCE_KEYS = ["emailNotifications", "pushNotifications", "smsNotifications", "promotionalNotifications", "tournamentNotifications", "bookingReminders", "profilePublic", "showStats", "showHistory", "preferredPlatform", "favoriteGenre", "favoriteGames", "steamId", "discordUsername", "riotId", "savedPaymentMethods"] as const;

export async function POST(request: Request) {
  const claims = await verifyFirebaseBearerToken(request);
  if (!claims) return NextResponse.json({ error: "A valid Firebase session is required." }, { status: 401 });

  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400 }); }
  const eventType = body.eventType;
  if (!["PROFILE_SYNC", "SIGN_UP", "SIGN_IN", "SIGN_OUT"].includes(String(eventType))) {
    return NextResponse.json({ error: "Invalid sync event." }, { status: 400 });
  }

  const uid = claims.uid;
  const profile = body.profile && typeof body.profile === "object" ? body.profile as Record<string, unknown> : {};
  const preferences = body.preferences && typeof body.preferences === "object" ? body.preferences as Record<string, unknown> : {};
  const profileData: Record<string, unknown> = {};
  for (const key of PROFILE_KEYS) {
    const value = profile[key];
    if (key === "interests" && Array.isArray(value)) profileData[key] = value.filter((item): item is string => typeof item === "string").slice(0, 30);
    else if (key === "bio" && typeof value === "string") profileData[key] = value.slice(0, 1000);
    else if (key === "city" && typeof value === "string") profileData[key] = value.slice(0, 120);
    else if (key === "isPremium" && typeof value === "boolean") profileData[key] = value;
    else if (["interests", "favoriteGames"].includes(key) && Array.isArray(value)) profileData[key] = value.filter((item): item is string => typeof item === "string").slice(0, 50);
    else if (["gamerTag", "membership"].includes(key) && typeof value === "string") profileData[key] = value.slice(0, 120);
  }
  const preferenceData: Record<string, unknown> = {};
  for (const key of PREFERENCE_KEYS) {
    const value = preferences[key];
    if (typeof value === "boolean") preferenceData[key] = value;
    else if (typeof value === "string") preferenceData[key] = value.slice(0, 200);
    else if (key === "favoriteGames" && Array.isArray(value)) preferenceData[key] = value.filter((item): item is string => typeof item === "string").slice(0, 50);
    else if (key === "savedPaymentMethods" && Array.isArray(value)) {
      preferenceData[key] = value.filter((item): item is Record<string, unknown> => !!item && typeof item === "object" && (item as Record<string, unknown>).type === "upi")
        .slice(0, 10)
        .map((item) => ({ id: typeof item.id === "string" ? item.id.slice(0, 80) : "", type: "upi", label: typeof item.label === "string" ? item.label.slice(0, 60) : "UPI", value: typeof item.value === "string" ? item.value.slice(0, 100) : "", isDefault: item.isDefault === true }));
    }
  }
  const authProvider = String((claims.firebase as { sign_in_provider?: string } | undefined)?.sign_in_provider || "unknown").slice(0, 80);
  const adminAuth = getFirebaseAdminAuth();
  const firebaseUser = await adminAuth.getUser(uid);
  const client = createServiceClient();

  const { data: existing, error: readError } = await client.from("firebase_user_accounts").select("account_status,full_name,phone,profile_data,preferences_data").eq("firebase_uid", uid).maybeSingle();
  if (readError) return NextResponse.json({ error: "Account sync is not configured. Apply the Firebase sync migration." }, { status: 503 });
  if (existing?.account_status === "SUSPENDED" || existing?.account_status === "DELETED" || firebaseUser.disabled) {
    return NextResponse.json({ error: "This account is suspended. Contact support." }, { status: 403 });
  }

  const email = firebaseUser.email || claims.email;
  if (!email) return NextResponse.json({ error: "Firebase account must have an email address." }, { status: 400 });
  const suppliedName = typeof profile.fullName === "string" ? profile.fullName.trim().slice(0, 120) : "";
  const fullName = suppliedName || existing?.full_name || firebaseUser.displayName || claims.name || "";
  const suppliedPhone = typeof profile.phone === "string" ? profile.phone.trim().slice(0, 32) : "";
  const phone = suppliedPhone || firebaseUser.phoneNumber || existing?.phone || null;
  const now = new Date().toISOString();
  const mergedProfileData = { ...(existing?.profile_data && typeof existing.profile_data === "object" ? existing.profile_data : {}), ...profileData };
  const mergedPreferenceData = { ...(existing?.preferences_data && typeof existing.preferences_data === "object" ? existing.preferences_data : {}), ...preferenceData };
  const { error: upsertError } = await client.from("firebase_user_accounts").upsert({
    firebase_uid: uid,
    email: String(email).toLowerCase(),
    email_verified: firebaseUser.emailVerified,
    full_name: fullName,
    photo_url: firebaseUser.photoURL || claims.picture || null,
    phone,
    auth_provider: authProvider,
    profile_data: mergedProfileData,
    preferences_data: mergedPreferenceData,
    firebase_created_at: firebaseUser.metadata.creationTime ? new Date(firebaseUser.metadata.creationTime).toISOString() : null,
    last_seen_at: now,
    ...(eventType === "SIGN_IN" || eventType === "SIGN_UP" ? { last_sign_in_at: now } : {}),
  }, { onConflict: "firebase_uid" });
  if (upsertError) return NextResponse.json({ error: "Could not save account details." }, { status: 503 });

  if (eventType !== "PROFILE_SYNC") {
    const eventId = typeof body.eventId === "string" ? body.eventId : "";
    const { error } = await client.from("firebase_auth_events").upsert({ event_id: eventId, firebase_uid: uid, event_type: eventType, auth_provider: authProvider }, { onConflict: "event_id", ignoreDuplicates: true });
    if (error) return NextResponse.json({ error: "Could not save authentication activity." }, { status: 503 });
  }
  return NextResponse.json({ ok: true });
}
