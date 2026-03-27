/**
 * Development authentication fallback
 * Used when Supabase is unavailable for testing purposes
 */

import crypto from "crypto"

// Simple in-memory user store for development
const devUsers: Map<string, { id: string; email: string; password: string; name: string }> = new Map()

export function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(password).digest("hex")
}

export function createDevUser(email: string, password: string, name: string) {
  const id = crypto.randomUUID()
  const hashedPassword = hashPassword(password)
  
  devUsers.set(email, { id, email, password: hashedPassword, name })
  
  return { id, email, name }
}

export function devSignUp(email: string, password: string, name: string) {
  console.log("[v0-dev-auth] Signup attempt:", email)
  
  if (devUsers.has(email)) {
    return { error: "User already exists" }
  }
  
  if (!email || !password || !name) {
    return { error: "Missing required fields" }
  }
  
  if (password.length < 6) {
    return { error: "Password must be at least 6 characters" }
  }
  
  createDevUser(email, password, name)
  console.log("[v0-dev-auth] User created:", email)
  
  return { success: true }
}

export function devSignIn(email: string, password: string) {
  console.log("[v0-dev-auth] Signin attempt:", email)
  
  const user = devUsers.get(email)
  if (!user) {
    return { error: "Invalid credentials" }
  }
  
  const hashedPassword = hashPassword(password)
  if (user.password !== hashedPassword) {
    return { error: "Invalid credentials" }
  }
  
  console.log("[v0-dev-auth] User signed in:", email)
  
  // Return user info and a fake session token
  return {
    success: true,
    user: { id: user.id, email: user.email },
    session: {
      access_token: `dev-${user.id}-${Date.now()}`,
      refresh_token: `dev-refresh-${user.id}-${Date.now()}`,
    }
  }
}

export function getDevUser(email: string) {
  return devUsers.get(email)
}

export function getAllDevUsers() {
  return Array.from(devUsers.values())
}

// Populate with test users
export function initializeDevUsers() {
  createDevUser("test@example.com", "password123", "Test User")
  createDevUser("admin@example.com", "admin123", "Admin User")
  console.log("[v0-dev-auth] Initialized with test users")
}
