export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}

export function formatInrMinor(amountMinor: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(amountMinor / 100);
}

export function computeOccupancyStatus(
  capacity: number,
  currentOccupancy: number
): "available" | "almost-full" | "full" {
  if (capacity <= 0) return "available";
  const pct = (currentOccupancy / capacity) * 100;
  if (pct >= 100) return "full";
  if (pct >= 70) return "almost-full";
  return "available";
}

export function isValidUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

