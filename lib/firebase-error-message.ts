type FirebaseErrorLike = {
  code?: string;
};

const firebaseErrorMessages: Record<string, string> = {
  "auth/invalid-credential": "Invalid email or password.",
  "auth/invalid-email": "Please enter a valid email address.",
  "auth/user-not-found": "No account found with this email.",
  "auth/wrong-password": "Incorrect password.",
  "auth/email-already-in-use": "An account with this email already exists.",
  "auth/weak-password": "Password should be at least 6 characters.",
  "auth/operation-not-allowed": "Email/password sign-in is not enabled in Firebase Auth.",
  "auth/too-many-requests": "Too many attempts. Please wait and try again.",
  "auth/network-request-failed": "Network error. Check your internet connection and try again.",
  "auth/invalid-api-key": "Firebase API key is invalid. Please check environment variables.",
  "auth/app-not-authorized":
    "This app domain is not authorized in Firebase. Add it to Authorized Domains.",
  "auth/unauthorized-domain":
    "This domain is not authorized in Firebase. Add your Vercel domain in Firebase Auth settings.",
  "permission-denied":
    "Database permission denied. Please update your Firestore security rules.",
};

export function getFirebaseErrorMessage(
  error: unknown,
  fallbackMessage: string,
) {
  const code = (error as FirebaseErrorLike | undefined)?.code;
  if (!code) return fallbackMessage;
  return firebaseErrorMessages[code] || fallbackMessage;
}
