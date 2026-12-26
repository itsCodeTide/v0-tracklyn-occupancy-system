export function safeLocalPath(value: string | null | undefined, fallback = "/gamingzone") {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return fallback;
  return value;
}
