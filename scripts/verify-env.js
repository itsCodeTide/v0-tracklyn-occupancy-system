#!/usr/bin/env node

console.log("Environment Variables Status:")
console.log("============================\n")

const requiredVars = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_URL",
  "SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
]

const optionalVars = ["NEXT_PUBLIC_APP_URL"]

console.log("Required Variables:")
requiredVars.forEach((key) => {
  const value = process.env[key]
  const status = value ? "✓ SET" : "✗ MISSING"
  const display = value ? value.substring(0, 20) + "..." : "NOT SET"
  console.log(`  ${key}: ${status}`)
  if (value) {
    console.log(`    Value: ${display}`)
  }
})

console.log("\nOptional Variables:")
optionalVars.forEach((key) => {
  const value = process.env[key]
  const status = value ? "✓ SET" : "⊘ NOT SET"
  console.log(`  ${key}: ${status}`)
  if (value) {
    console.log(`    Value: ${value}`)
  }
})

const allSet = requiredVars.every((key) => process.env[key])
console.log("\n" + (allSet ? "✓ All required variables are set!" : "✗ Some required variables are missing!"))
