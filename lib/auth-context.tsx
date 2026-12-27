"use client";

import { createContext, useContext, useEffect, type ReactNode } from "react";
import {
  auth,
  db,
  isFirebaseConfigured,
  googleProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as firebaseSignOut,
  sendPasswordResetEmail,
  signInWithPopup,
  doc,
  getDoc,
  setDoc,
  serverTimestamp,
  type User,
} from "./firebase";
import { useAuthStore } from "./store";
import { useAppStore } from "./store";
import type { UserProfile } from "./types";
import { getFirebaseErrorMessage } from "./firebase-error-message";

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  isConfigured: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, fullName: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

function buildFallbackProfile(firebaseUser: User): UserProfile | null {
  if (!firebaseUser.email) {
    return null;
  }

  return {
    uid: firebaseUser.uid,
    fullName: firebaseUser.displayName || "Gamer",
    email: firebaseUser.email,
    avatarUrl: firebaseUser.photoURL || undefined,
    photoURL: firebaseUser.photoURL || undefined,
    isPremium: false,
    createdAt: serverTimestamp() as unknown as UserProfile["createdAt"],
    updatedAt: serverTimestamp() as unknown as UserProfile["updatedAt"],
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const { user, profile, loading, setUser, setProfile, setLoading, logout } = useAuthStore();
  const initializeUser = useAppStore((state) => state.initializeUser);
  const updateUserProfile = useAppStore((state) => state.updateUserProfile);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        setUser(firebaseUser);
        initializeUser(firebaseUser.uid, firebaseUser.email, firebaseUser.displayName);
        const fallbackProfile = buildFallbackProfile(firebaseUser);
        if (fallbackProfile) {
          setProfile(fallbackProfile);
        }
        updateUserProfile(firebaseUser.uid, {
          fullName: firebaseUser.displayName || "Player One",
          email: firebaseUser.email || "",
          avatarUrl: firebaseUser.photoURL || "",
        });
        setLoading(false);
        // Fetch user profile from Firestore
        if (db) {
          try {
            const profileDoc = await getDoc(doc(db, "users", firebaseUser.uid));
            if (profileDoc.exists()) {
              const storedProfile = profileDoc.data() as UserProfile;
              setProfile(storedProfile);
              updateUserProfile(firebaseUser.uid, {
                fullName: storedProfile.fullName || firebaseUser.displayName || "Player One",
                email: storedProfile.email || firebaseUser.email || "",
                avatarUrl: storedProfile.avatarUrl || storedProfile.photoURL || firebaseUser.photoURL || "",
                phone: storedProfile.phone || "",
                city: storedProfile.city || "Surat",
                bio: storedProfile.bio || "Competitive player, community regular, and always up for the next session.",
                favoriteGames: storedProfile.interests || ["Valorant", "CS2"],
              });
            } else {
              // Create profile if it doesn't exist (e.g., for Google sign-in)
              const newProfile: Omit<UserProfile, "createdAt" | "updatedAt"> & {
                createdAt: ReturnType<typeof serverTimestamp>;
                updatedAt: ReturnType<typeof serverTimestamp>;
              } = {
                uid: firebaseUser.uid,
                fullName: firebaseUser.displayName || "Gamer",
                email: firebaseUser.email!,
                photoURL: firebaseUser.photoURL || undefined,
                isPremium: false,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              };
              await setDoc(doc(db, "users", firebaseUser.uid), newProfile);
              setProfile(newProfile as unknown as UserProfile);
              updateUserProfile(firebaseUser.uid, {
                fullName: firebaseUser.displayName || "Player One",
                email: firebaseUser.email || "",
                avatarUrl: firebaseUser.photoURL || "",
              });
            }
          } catch (error) {
            const message = getFirebaseErrorMessage(
              error,
              "Profile sync is temporarily unavailable. Using local account data."
            );

            if ((error as { code?: string } | undefined)?.code !== "unavailable") {
              console.warn("Profile sync fallback:", message);
            }
          }
        }
      } else {
        logout();
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, [setUser, setProfile, setLoading, logout, initializeUser, updateUserProfile]);

  const signIn = async (email: string, password: string) => {
    if (!isFirebaseConfigured || !auth) {
      throw new Error("Firebase is not configured");
    }
    await signInWithEmailAndPassword(auth, email.trim(), password);
  };

  const signUp = async (email: string, password: string, fullName: string) => {
    if (!isFirebaseConfigured || !auth || !db) {
      throw new Error("Firebase is not configured");
    }
    const userCredential = await createUserWithEmailAndPassword(auth, email.trim(), password);
    const { uid, email: userEmail } = userCredential.user;

    // Create user profile in Firestore
    const userProfile: Omit<UserProfile, "createdAt" | "updatedAt"> & {
      createdAt: ReturnType<typeof serverTimestamp>;
      updatedAt: ReturnType<typeof serverTimestamp>;
    } = {
      uid,
      fullName,
      email: userEmail!,
      isPremium: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, "users", uid), userProfile);
    } catch (error) {
      // Do not block signup if profile write fails due Firestore rules/config.
      console.error("Error saving user profile:", error);
    }
  };

  const signInWithGoogle = async () => {
    if (!isFirebaseConfigured || !auth) {
      throw new Error("Firebase is not configured");
    }
    await signInWithPopup(auth, googleProvider);
  };

  const signOut = async () => {
    if (!isFirebaseConfigured || !auth) {
      logout();
      return;
    }
    await firebaseSignOut(auth);
    logout();
  };

  const resetPassword = async (email: string) => {
    if (!isFirebaseConfigured || !auth) {
      throw new Error("Firebase is not configured");
    }
    await sendPasswordResetEmail(auth, email);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        isConfigured: isFirebaseConfigured,
        signIn,
        signUp,
        signInWithGoogle,
        signOut,
        resetPassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
