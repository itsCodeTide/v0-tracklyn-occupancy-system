"use client";

import { supabase } from "./supabase";
import { apiRequest } from "./api-client";
import type { Event, GamingZone, Tournament } from "./types";

const FALLBACK_VENUE_IMAGE = "https://images.unsplash.com/photo-1542751371-adc38448a05e?w=1200";
const FALLBACK_CAFE_IMAGE = "https://images.unsplash.com/photo-1554118811-1e0d58224f24?w=1200";
const FALLBACK_EVENT_IMAGE = "https://images.unsplash.com/photo-1511512578047-dfb367046420?w=1200";
const FALLBACK_TOURNAMENT_IMAGE = "https://images.unsplash.com/photo-1542751110-97427bbecf20?w=1200";

export interface LiveVenue {
  id: string;
  organization_id: string;
  venue_type: "GAMEZONE" | "GAMING_CAFE" | "EVENT_VENUE" | "MIXED";
  name: string;
  slug: string;
  description: string;
  address_line: string;
  city: string;
  state: string;
  postal_code: string;
  timezone: string;
  contact_email: string | null;
  contact_phone: string | null;
  status: string;
  approval_status: string;
  is_featured: boolean;
  game_titles: string[];
  capacity: number;
  current_occupancy: number;
  occupancy_source: string;
  base_hourly_rate_minor: number;
  rating_avg: number;
  review_count: number;
  cover_image_url: string | null;
  facilities: string[];
  station_count?: number;
  available_station_count?: number;
  effective_hourly_rate_minor?: number;
  gaming_stations?: Array<{
    id: string;
    name: string;
    station_code: string;
    category: string;
    hourly_rate_minor: number;
    status: string;
    hardware_specs: Record<string, unknown>;
    min_duration_minutes: number;
    max_duration_minutes: number;
  }>;
  venue_operating_hours?: Array<{
    weekday: number;
    opens_at: string | null;
    closes_at: string | null;
    is_closed: boolean;
  }>;
  venue_images?: Array<{ id: string; storage_path: string; alt_text: string }>;
  gaming_cafes?: Array<{
    pc_specs?: Record<string, unknown>;
    console_availability?: Record<string, unknown>;
    station_count?: number;
    food_beverage_enabled?: boolean;
    hourly_rate_minor?: number;
    services?: string[];
    reservation_limit?: number;
  }> | {
    pc_specs?: Record<string, unknown>;
    console_availability?: Record<string, unknown>;
    station_count?: number;
    food_beverage_enabled?: boolean;
    hourly_rate_minor?: number;
    services?: string[];
    reservation_limit?: number;
  };
}

export interface LiveEvent {
  id: string;
  title: string;
  slug: string;
  description: string;
  category: string;
  location: string;
  starts_at: string;
  ends_at: string | null;
  registration_deadline: string | null;
  ticket_price_minor: number;
  max_attendees: number;
  registered_count: number;
  poster_url: string | null;
  organizer_name: string | null;
  is_featured: boolean;
  status: string;
}

export interface LiveTournament {
  id: string;
  title: string;
  slug: string;
  game_type: string;
  format?: string;
  description: string;
  rules: string;
  location: string;
  starts_at: string;
  registration_deadline: string;
  total_slots: number;
  registered_count: number;
  entry_fee_minor: number;
  prize_pool_minor: number;
  team_size: number;
  image_url: string | null;
  featured: boolean;
  status: string;
  schedule_json?: unknown[];
  tournament_results?: Array<{
    placement: number;
    display_name: string;
    prize_awarded_minor: number;
  }>;
}

export interface LiveCafeMenuItem {
  id: string;
  cafe_id: string;
  name: string;
  description: string;
  category: "snacks" | "beverages" | "combos" | "meals" | "other";
  price_minor: number;
  is_available: boolean;
  cafes?: {
    id: string;
    name: string;
    slug: string;
    city: string;
    image_path: string | null;
  };
}

function occupancyStatus(capacity: number, occupied: number): "available" | "almost-full" | "full" {
  if (capacity <= 0) return "available";
  const pct = (occupied / capacity) * 100;
  if (pct >= 100) return "full";
  if (pct >= 70) return "almost-full";
  return "available";
}

function storageUrl(bucket: string, path: string | null | undefined, fallback: string): string {
  if (!path) return fallback;
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  if (!supabase) return fallback;
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl || fallback;
}

export function mapVenueToGamingZone(v: LiveVenue): GamingZone {
  const capacity = v.capacity || v.station_count || 20;
  const occupied = Math.min(capacity, v.current_occupancy || 0);
  const priceMinor = v.effective_hourly_rate_minor || v.base_hourly_rate_minor || 0;
  const defaultSlots = [
    "10:00 AM",
    "11:00 AM",
    "12:00 PM",
    "01:00 PM",
    "02:00 PM",
    "03:00 PM",
    "04:00 PM",
    "05:00 PM",
    "06:00 PM",
    "07:00 PM",
    "08:00 PM",
    "09:00 PM",
  ].map((time, idx) => ({ id: `slot-${idx + 1}`, time, available: true }));

  const gallery = (v.venue_images ?? []).map((img) =>
    storageUrl("venue-images", img.storage_path, FALLBACK_VENUE_IMAGE)
  );
  const cover = v.cover_image_url
    ? storageUrl("venue-images", v.cover_image_url, v.venue_type === "GAMING_CAFE" ? FALLBACK_CAFE_IMAGE : FALLBACK_VENUE_IMAGE)
    : gallery[0] || (v.venue_type === "GAMING_CAFE" ? FALLBACK_CAFE_IMAGE : FALLBACK_VENUE_IMAGE);

  return {
    id: v.id,
    title: v.name,
    slug: v.slug,
    description: v.description || "Premium gaming venue on Tracklyn.",
    imageUrls: gallery.length > 0 ? [cover, ...gallery.filter((u) => u !== cover)] : [cover],
    gameName: (v.game_titles ?? []).join(", ") || "PC & Console Gaming",
    sessionDuration: 60,
    priceInr: Math.round(priceMinor / 100),
    totalSeats: capacity,
    availableSeats: Math.max(0, capacity - occupied),
    occupancyStatus: occupancyStatus(capacity, occupied),
    availableSlots: defaultSlots,
    isFeatured: Boolean(v.is_featured),
    location: [v.address_line, v.city].filter(Boolean).join(", ") || v.city || "Location TBA",
    amenities: v.facilities ?? [],
    rating: Number(v.rating_avg || 0),
    reviewCount: Number(v.review_count || 0),
    createdAt: new Date().toISOString(),
  };
}

export function mapLiveEvent(e: LiveEvent): Event {
  const d = new Date(e.starts_at);
  return {
    id: e.id,
    title: e.title,
    slug: e.slug,
    description: e.description || "",
    imageUrl: e.poster_url || FALLBACK_EVENT_IMAGE,
    location: e.location || "Venue TBA",
    date: e.starts_at,
    time: Number.isNaN(d.getTime())
      ? "TBA"
      : d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }),
    priceInr: Math.round((e.ticket_price_minor || 0) / 100),
    category: e.category || "Community",
    totalSeats: e.max_attendees,
    availableSeats: Math.max(0, e.max_attendees - (e.registered_count || 0)),
    isFeatured: Boolean(e.is_featured),
    organizer: e.organizer_name || "Tracklyn",
    createdAt: e.starts_at,
  };
}

export function mapLiveTournament(t: LiveTournament): Tournament {
  const d = new Date(t.starts_at);
  return {
    id: t.id,
    title: t.title,
    slug: t.slug,
    description: t.description || "",
    imageUrl: t.image_url || FALLBACK_TOURNAMENT_IMAGE,
    gameType: t.game_type,
    location: t.location || "Online / Arena",
    date: t.starts_at,
    time: Number.isNaN(d.getTime())
      ? "TBA"
      : d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }),
    prizePoolInr: Math.round((t.prize_pool_minor || 0) / 100),
    entryFeeInr: Math.round((t.entry_fee_minor || 0) / 100),
    teamSize: t.team_size || 1,
    totalSlots: t.total_slots,
    availableSlots: Math.max(0, t.total_slots - (t.registered_count || 0)),
    isFeatured: Boolean(t.featured),
    rules: t.rules ? t.rules.split(/\r?\n/).map((s) => s.trim()).filter(Boolean) : [],
    createdAt: t.starts_at,
  };
}

// Fetch helpers: try NestJS API first, fall back cleanly to Supabase public read (RLS enforced!).
// Never returns hardcoded fake/mock records.

export async function fetchPublishedVenues(venueType?: "GAMEZONE" | "GAMING_CAFE", search?: string): Promise<LiveVenue[]> {
  try {
    const qs = new URLSearchParams();
    if (venueType) qs.set("venueType", venueType);
    if (search) qs.set("search", search);
    qs.set("limit", "100");
    const res = await apiRequest<{ items: LiveVenue[] }>(`/venues?${qs.toString()}`, { auth: false });
    return res.items ?? [];
  } catch {
    if (!supabase) return [];
    let q = supabase
      .from("venues")
      .select("*,venue_images(id,storage_path,alt_text,sort_order),venue_facilities(facility),gaming_stations(id,name,station_code,category,hourly_rate_minor,status,hardware_specs,min_duration_minutes,max_duration_minutes),gaming_cafes(*)")
      .eq("status", "PUBLISHED")
      .eq("approval_status", "APPROVED")
      .is("deleted_at", null)
      .order("is_featured", { ascending: false })
      .order("created_at", { ascending: false });
    if (venueType) q = q.eq("venue_type", venueType);
    if (search) q = q.ilike("name", `%${search.trim()}%`);
    const { data, error } = await q.limit(100);
    if (error || !data) return [];
    return data.map((row) => ({
      ...row,
      facilities: ((row.venue_facilities as Array<{ facility: string }>) ?? []).map((f) => f.facility),
      cover_image_url:
        row.cover_image_url ||
        storageUrl(
          "venue-images",
          (row.venue_images as Array<{ storage_path: string }>)?.[0]?.storage_path,
          row.venue_type === "GAMING_CAFE" ? FALLBACK_CAFE_IMAGE : FALLBACK_VENUE_IMAGE
        ),
    })) as unknown as LiveVenue[];
  }
}

export async function fetchVenueBySlug(slug: string): Promise<LiveVenue | null> {
  try {
    const res = await apiRequest<{ venue: LiveVenue }>(`/venues/${encodeURIComponent(slug)}`, { auth: false });
    return res.venue ?? null;
  } catch {
    if (!supabase) return null;
    const { data, error } = await supabase
      .from("venues")
      .select("*,venue_images(id,storage_path,alt_text,sort_order),venue_facilities(facility),venue_operating_hours(*),gaming_stations(*),gaming_cafes(*)")
      .eq("slug", slug)
      .eq("status", "PUBLISHED")
      .eq("approval_status", "APPROVED")
      .is("deleted_at", null)
      .maybeSingle();
    if (error || !data) return null;
    return {
      ...data,
      facilities: ((data.venue_facilities as Array<{ facility: string }>) ?? []).map((f) => f.facility),
    } as unknown as LiveVenue;
  }
}

export async function fetchPublishedEvents(search?: string): Promise<LiveEvent[]> {
  try {
    const qs = new URLSearchParams({ limit: "100" });
    if (search) qs.set("search", search);
    const res = await apiRequest<{ items: LiveEvent[] }>(`/events?${qs.toString()}`, { auth: false });
    return res.items ?? [];
  } catch {
    if (!supabase) return [];
    let q = supabase
      .from("events")
      .select("*")
      .eq("status", "PUBLISHED")
      .is("deleted_at", null)
      .order("starts_at", { ascending: true });
    if (search) q = q.ilike("title", `%${search.trim()}%`);
    const { data, error } = await q.limit(100);
    return error || !data ? [] : (data as LiveEvent[]);
  }
}

export async function fetchEventBySlug(slug: string): Promise<LiveEvent | null> {
  try {
    const res = await apiRequest<{ event: LiveEvent }>(`/events/${encodeURIComponent(slug)}`, { auth: false });
    return res.event ?? null;
  } catch {
    if (!supabase) return null;
    const { data, error } = await supabase
      .from("events")
      .select("*")
      .eq("slug", slug)
      .eq("status", "PUBLISHED")
      .is("deleted_at", null)
      .maybeSingle();
    return error || !data ? null : (data as LiveEvent);
  }
}

export async function fetchPublishedTournaments(search?: string): Promise<LiveTournament[]> {
  try {
    const qs = new URLSearchParams({ limit: "100" });
    if (search) qs.set("search", search);
    const res = await apiRequest<{ items: LiveTournament[] }>(`/tournaments?${qs.toString()}`, { auth: false });
    return res.items ?? [];
  } catch {
    if (!supabase) return [];
    let q = supabase
      .from("tournaments")
      .select("*")
      .in("status", ["PUBLISHED", "ONGOING", "COMPLETED"])
      .order("starts_at", { ascending: true });
    if (search) q = q.ilike("title", `%${search.trim()}%`);
    const { data, error } = await q.limit(100);
    return error || !data ? [] : (data as LiveTournament[]);
  }
}

export async function fetchTournamentBySlug(slug: string): Promise<LiveTournament | null> {
  try {
    const res = await apiRequest<{ tournament: LiveTournament }>(`/tournaments/${encodeURIComponent(slug)}`, { auth: false });
    return res.tournament ?? null;
  } catch {
    if (!supabase) return null;
    const { data, error } = await supabase
      .from("tournaments")
      .select("*,tournament_results(*)")
      .eq("slug", slug)
      .in("status", ["PUBLISHED", "ONGOING", "COMPLETED"])
      .maybeSingle();
    return error || !data ? null : (data as LiveTournament);
  }
}

export async function fetchVerifiedCafeMenu(): Promise<LiveCafeMenuItem[]> {
  try {
    const res = await apiRequest<{ items: LiveCafeMenuItem[] }>("/cafes/menu/verified", { auth: false });
    return res.items ?? [];
  } catch {
    if (!supabase) return [];
    const { data, error } = await supabase
      .from("cafe_menu_items")
      .select("id,cafe_id,name,description,category,price_minor,is_available,cafes(id,name,slug,city,image_path)")
      .eq("is_available", true)
      .order("name")
      .limit(100);
    return error || !data ? [] : (data as unknown as LiveCafeMenuItem[]);
  }
}

