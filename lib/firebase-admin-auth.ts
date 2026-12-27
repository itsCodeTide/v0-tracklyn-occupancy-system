import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

export function getFirebaseAdminAuth() {
  const projectId = process.env.FIREBASE_ADMIN_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if (!projectId || !clientEmail || !privateKey) throw new Error("Firebase server verification is not configured.");
  const app = getApps().find((candidate) => candidate.name === "tracklyn-admin") ?? initializeApp({ credential: cert({ projectId, clientEmail, privateKey }) }, "tracklyn-admin");
  return getAuth(app);
}

export async function verifyFirebaseBearerToken(request: Request) {
  const token = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return null;
  try { return await getFirebaseAdminAuth().verifyIdToken(token, true); }
  catch { return null; }
}
