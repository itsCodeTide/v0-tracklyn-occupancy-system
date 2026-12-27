export function getAuthErrorMessage(error: unknown, fallback: string) {
  if (!(error instanceof Error)) return fallback;
  const message = error.message.toLowerCase();
  if (message.includes("invalid login credentials")) return "Email or password is incorrect.";
  if (message.includes("email not confirmed")) return "Confirm your email before signing in.";
  if (message.includes("user already registered")) return "An account already exists for this email.";
  if (message.includes("password should be at least")) return "Choose a stronger password.";
  if (message.includes("redirect")) return "OAuth redirect settings are incomplete in Supabase.";
  return error.message || fallback;
}
