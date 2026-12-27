type EventRow = { id: string; title: string; slug: string; description: string; image_url: string | null; location: string; starts_at: string; price_minor: number | string; category: string; total_seats: number; available_seats: number; featured: boolean; organizer: string };

export function toPublicEvent(row: EventRow) {
  const parts = new Intl.DateTimeFormat("en", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(row.starts_at));
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const date = `${values.year}-${values.month}-${values.day}`;
  const time = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hourCycle: "h12" }).format(new Date(row.starts_at));
  return { id: row.id, title: row.title, slug: row.slug, description: row.description, imageUrl: row.image_url || "", location: row.location, date, time, priceInr: Math.round(Number(row.price_minor) / 100), category: row.category, totalSeats: row.total_seats, availableSeats: row.available_seats, isFeatured: row.featured, organizer: row.organizer };
}
