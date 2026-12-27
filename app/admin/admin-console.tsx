"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Gamepad2, Monitor } from "lucide-react";
import { useAdminAuth } from "@/lib/admin-auth-context";
import { adminSupabase } from "@/lib/admin-supabase";
import { ContentManagement } from "@/app/admin/content-management";

type Overview = { users: number; venues: number; bookings: number; capturedPayments: number; grossCapturedMinor: number };
type Venue = { id: string; name: string; city: string; status: string; approval_status: string };
type AdminUser = { id: string; email: string; full_name: string; role: string; account_status: string };
type Booking = { id: string; reference: string; customer_email_snapshot: string; status: string; payment_status: string; total_amount_minor: number; starts_at: string };
type AppBooking = { id: string; item_type: string; title: string; booking_date: string; booking_time: string; booking_status: string; payment_status: string; total_price_minor: number; selected_seats: unknown[]; order_items: Array<{ title: string; quantity: number; unitPrice: number }>; profiles: { email: string; full_name: string } | null };
type Station = { id: string; venue_id: string; name: string; station_code: string; category: string; hourly_rate_minor: number; status: string; min_duration_minutes: number; max_duration_minutes: number };
type Cafe = { id: string; name: string; slug: string; owner_name: string; owner_email: string; contact_phone: string | null; city: string; status: string; verification_status: string };
type AdminEvent = { id: string; title: string; slug: string; starts_at: string; status: string; location: string };
type CafeReservation = { id: string; reference: string; customer_name_snapshot: string; customer_email_snapshot: string; starts_at: string; party_size: number; status: string; cafes: { name: string } | null };
type MenuItem = { id: string; cafe_id: string; name: string; description: string; category: string; price_minor: number; is_available: boolean };
type AdminData = { overview: Overview | null; venues: Venue[]; users: AdminUser[]; bookings: Booking[]; appBookings: AppBooking[]; stations: Station[]; cafes: Cafe[]; cafeReservations: CafeReservation[]; events: AdminEvent[] };

const money = (minor: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(minor / 100);

export default function AdminPage() {
  const { user, profile, loading, signOut } = useAdminAuth();
  const [data, setData] = useState<AdminData>({ overview: null, venues: [], users: [], bookings: [], appBookings: [], stations: [], cafes: [], cafeReservations: [], events: [] });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [venueForm, setVenueForm] = useState({ name: "", slug: "", city: "", address: "", timezone: "Asia/Kolkata", opensAt: "10:00", closesAt: "22:00", gameTitles: "", amenities: "" });
  const [imageVenueId, setImageVenueId] = useState("");
  const [venueImage, setVenueImage] = useState<File | null>(null);
  const [stationForm, setStationForm] = useState({ venueId: "", stationCode: "", name: "", category: "PC", hourlyRate: "", minDuration: "60", maxDuration: "480", specs: "" });
  const [bookingForm, setBookingForm] = useState({ customerEmail: "", stationId: "", startsAt: "", endsAt: "" });
  const [inviteForm, setInviteForm] = useState({ email: "", fullName: "", role: "CUSTOMER" });
  const [cafeForm, setCafeForm] = useState({ name: "", slug: "", ownerName: "", ownerEmail: "", phone: "", city: "", address: "" });
  const [selectedCafeId, setSelectedCafeId] = useState("");
  const [menuForm, setMenuForm] = useState({ name: "", category: "other", price: "", description: "" });
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [eventForm, setEventForm] = useState({ title: "", slug: "", category: "Expo", location: "", startsAt: "", price: "0", totalSeats: "50", description: "", imageUrl: "", status: "DRAFT" });

  const api = useCallback(async (path: string, init?: RequestInit) => {
    const { data: { session } } = await adminSupabase?.auth.getSession() ?? { data: { session: null } };
    if (!session?.access_token) throw new Error("Your session expired. Sign in again.");
    const response = await fetch(path, {
      ...init,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}`, ...init?.headers },
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "Admin request failed.");
    return result;
  }, []);

  const load = useCallback(async () => {
    setBusy(true);
    setMessage("");
    try {
      const result = await api("/api/admin/overview");
      const eventResult = await api("/api/admin/events");
      setData({ overview: result, venues: result.venuesList, users: result.usersList, bookings: result.bookingsList, appBookings: result.appBookingsList, stations: result.stations, cafes: result.cafes, cafeReservations: result.cafeReservations, events: eventResult.events });
      setImageVenueId((current) => current || result.venuesList[0]?.id || "");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to load admin data.");
    } finally {
      setBusy(false);
    }
  }, [api]);

  const uploadVenueImage = async () => {
    if (!imageVenueId || !venueImage) { setMessage("Choose a game zone and an image first."); return; }
    setBusy(true);
    setMessage("");
    try {
      const { data: { session } } = await adminSupabase?.auth.getSession() ?? { data: { session: null } };
      if (!session?.access_token) throw new Error("Your session expired. Sign in again.");
      const form = new FormData();
      form.set("venueId", imageVenueId);
      form.set("image", venueImage);
      const response = await fetch("/api/admin/venues/image", { method: "POST", headers: { Authorization: `Bearer ${session.access_token}` }, body: form });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Image upload failed.");
      setVenueImage(null);
      setMessage("Game zone image saved and visible to customers.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Image upload failed.");
    } finally { setBusy(false); }
  };


  useEffect(() => {
    if (profile?.role === "SUPER_ADMIN" && profile.accountStatus === "ACTIVE") void load();
  }, [profile?.role, profile?.accountStatus, load]);

  useEffect(() => {
    if (!selectedCafeId || profile?.role !== "SUPER_ADMIN") { setMenuItems([]); return; }
    let active = true;
    void api(`/api/admin/cafes/menu?cafeId=${encodeURIComponent(selectedCafeId)}`).then((result) => { if (active) setMenuItems(result.items); }).catch((error) => { if (active) setMessage(error instanceof Error ? error.message : "Could not load cafe menu."); });
    return () => { active = false; };
  }, [selectedCafeId, profile?.role, api]);

  const mutate = async (path: string, body: Record<string, string>) => {
    setBusy(true);
    setMessage("");
    try {
      await api(path, { method: "PATCH", body: JSON.stringify(body) });
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Admin update failed.");
      setBusy(false);
    }
  };

  const submit = async (path: string, body: Record<string, unknown>, success: string) => {
    setBusy(true);
    setMessage("");
    try {
      const result = await api(path, { method: "POST", body: JSON.stringify(body) });
      setMessage(success);
      if (path === "/api/admin/venues") setVenueForm({ name: "", slug: "", city: "", address: "", timezone: "Asia/Kolkata", opensAt: "10:00", closesAt: "22:00", gameTitles: "", amenities: "" });
      if (path === "/api/admin/stations") setStationForm((form) => ({ ...form, stationCode: "", name: "", specs: "" }));
      if (path === "/api/admin/bookings/create") setBookingForm((form) => ({ ...form, stationId: "", startsAt: "", endsAt: "" }));
      if (path === "/api/admin/users/invite") setInviteForm({ email: "", fullName: "", role: "CUSTOMER" });
      if (path === "/api/admin/cafes") setCafeForm({ name: "", slug: "", ownerName: "", ownerEmail: "", phone: "", city: "", address: "" });
      if (path === "/api/admin/cafes/menu") setMenuForm({ name: "", category: "other", price: "", description: "" });
      if (path === "/api/admin/events") setEventForm({ title: "", slug: "", category: "Expo", location: "", startsAt: "", price: "0", totalSeats: "50", description: "", imageUrl: "", status: "DRAFT" });
      await load();
      setMessage(success);
      return result;
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Admin action failed.");
      setBusy(false);
      return null;
    }
  };

  if (loading) return <main className="mx-auto max-w-6xl p-8">Checking admin access…</main>;
  if (!user) return <main className="mx-auto max-w-2xl p-8"><h1 className="text-2xl font-bold">Admin sign in required</h1><p className="mt-2 text-muted-foreground">Use the separate Supabase admin account with an active SUPER_ADMIN role.</p><Link className="mt-4 inline-block text-primary underline" href="/admin/login">Go to admin sign in</Link></main>;
  if (profile?.role !== "SUPER_ADMIN" || profile.accountStatus !== "ACTIVE") return <main className="mx-auto max-w-2xl p-8"><h1 className="text-2xl font-bold">Admin access denied</h1><p className="mt-2 text-muted-foreground">This account does not have an active SUPER_ADMIN role in the Supabase profiles table.</p></main>;

  const cards = [
    ["Users", data.overview?.users ?? 0],
    ["Venues", data.overview?.venues ?? 0],
    ["Bookings", data.overview?.bookings ?? 0],
    ["Captured payments", data.overview?.capturedPayments ?? 0],
  ] as const;
  const bookableStations = data.stations.filter((station) => station.status === "AVAILABLE" && data.venues.some((venue) => venue.id === station.venue_id && venue.status === "PUBLISHED" && venue.approval_status === "APPROVED"));

  return (
    <main className="mx-auto max-w-7xl space-y-8 px-4 py-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-sm font-semibold uppercase tracking-widest text-primary">Tracklyn</p><h1 className="mt-2 text-3xl font-bold">Admin console</h1><p className="mt-1 text-muted-foreground">User, venue, booking and payment oversight.</p></div>
        <div className="flex flex-wrap gap-2"><button onClick={() => void load()} disabled={busy} className="cursor-pointer rounded-lg border px-4 py-2 text-sm hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50">{busy ? "Loading…" : "Refresh"}</button><button onClick={() => void signOut()} className="cursor-pointer rounded-lg border px-4 py-2 text-sm hover:bg-muted">Sign out</button></div>
      </header>
      {message && <div role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm">{message}</div>}
      <ContentManagement />

      <section className="space-y-4 rounded-xl border bg-card p-5">
        <div><h2 className="text-xl font-semibold">Events</h2><p className="text-sm text-muted-foreground">Published events appear in the customer events catalog.</p></div>
        <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" onSubmit={(event) => { event.preventDefault(); void submit("/api/admin/events", { ...eventForm, priceMinor: Math.round(Number(eventForm.price) * 100), totalSeats: Number(eventForm.totalSeats) }, "Event saved to Supabase."); }}>
          <input required maxLength={160} placeholder="Event title" value={eventForm.title} onChange={(event) => setEventForm({ ...eventForm, title: event.target.value })} className="rounded border bg-background px-3 py-2" />
          <input placeholder="Slug (optional)" value={eventForm.slug} onChange={(event) => setEventForm({ ...eventForm, slug: event.target.value })} className="rounded border bg-background px-3 py-2" />
          <input required placeholder="Category" value={eventForm.category} onChange={(event) => setEventForm({ ...eventForm, category: event.target.value })} className="rounded border bg-background px-3 py-2" />
          <input placeholder="Location" value={eventForm.location} onChange={(event) => setEventForm({ ...eventForm, location: event.target.value })} className="rounded border bg-background px-3 py-2" />
          <label className="grid gap-1 text-xs text-muted-foreground">Starts at<input required type="datetime-local" value={eventForm.startsAt} onChange={(event) => setEventForm({ ...eventForm, startsAt: event.target.value })} className="rounded border bg-background px-3 py-2 text-sm text-foreground" /></label>
          <input required type="number" min="0" step="0.01" placeholder="Price (INR)" value={eventForm.price} onChange={(event) => setEventForm({ ...eventForm, price: event.target.value })} className="rounded border bg-background px-3 py-2" />
          <input required type="number" min="1" placeholder="Seat capacity" value={eventForm.totalSeats} onChange={(event) => setEventForm({ ...eventForm, totalSeats: event.target.value })} className="rounded border bg-background px-3 py-2" />
          <input placeholder="Image URL (https)" value={eventForm.imageUrl} onChange={(event) => setEventForm({ ...eventForm, imageUrl: event.target.value })} className="rounded border bg-background px-3 py-2" />
          <select value={eventForm.status} onChange={(event) => setEventForm({ ...eventForm, status: event.target.value })} className="rounded border bg-background px-3 py-2"><option value="DRAFT">Draft</option><option value="PUBLISHED">Publish</option></select>
          <textarea placeholder="Description" value={eventForm.description} onChange={(event) => setEventForm({ ...eventForm, description: event.target.value })} className="rounded border bg-background px-3 py-2 sm:col-span-2" />
          <button disabled={busy} className="cursor-pointer rounded-lg bg-primary px-4 py-2 text-primary-foreground disabled:opacity-50">Save event</button>
        </form>
        {data.events.length > 0 && <div className="divide-y">{data.events.map((event) => <div key={event.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"><span>{event.title} · {event.location || "No location"} · {new Date(event.starts_at).toLocaleString()}</span><div className="flex items-center gap-2"><span className="text-muted-foreground">{event.status}</span>{event.status !== "PUBLISHED" && <button disabled={busy} onClick={() => void mutate("/api/admin/events", { eventId: event.id, status: "PUBLISHED" })} className="cursor-pointer rounded border px-3 py-1">Publish</button>}{event.status === "PUBLISHED" && <button disabled={busy} onClick={() => void mutate("/api/admin/events", { eventId: event.id, status: "DRAFT" })} className="cursor-pointer rounded border px-3 py-1">Unpublish</button>}</div></div>)}</div>}
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map(([label, value]) => <article key={label} className="rounded-xl border bg-card p-5"><p className="text-sm text-muted-foreground">{label}</p><p className="mt-2 text-3xl font-bold">{value}</p></article>)}
        <article className="rounded-xl border bg-card p-5 sm:col-span-2 lg:col-span-4"><p className="text-sm text-muted-foreground">Captured gross (from persisted payment rows)</p><p className="mt-2 text-2xl font-bold">{money(data.overview?.grossCapturedMinor ?? 0)}</p></article>
      </section>

      <section className="space-y-4 rounded-xl border bg-card p-5">
        <div><h2 className="text-xl font-semibold">Customer bookings</h2><p className="text-sm text-muted-foreground">Bookings from gaming zones, events, tournaments, and cafes, stored in Supabase.</p></div>
        {data.appBookings.length === 0 ? <p className="text-sm text-muted-foreground">No customer bookings yet.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead><tr className="border-b text-muted-foreground"><th className="py-2 pr-3">Customer</th><th className="py-2 pr-3">Item</th><th className="py-2 pr-3">Date / time</th><th className="py-2 pr-3">Seats / order items</th><th className="py-2 pr-3">Booking</th><th className="py-2 pr-3">Payment</th><th className="py-2">Amount</th></tr></thead><tbody>{data.appBookings.map((booking) => <tr key={booking.id} className="border-b last:border-0"><td className="py-3 pr-3">{booking.profiles?.full_name || booking.profiles?.email || "Customer"}</td><td className="py-3 pr-3">{booking.title}<span className="ml-2 text-xs text-muted-foreground">{booking.item_type}</span></td><td className="py-3 pr-3">{booking.booking_date} {booking.booking_time}</td><td className="py-3 pr-3">{booking.selected_seats?.length ? booking.selected_seats.length : booking.order_items?.map((item) => `${item.quantity}× ${item.title}`).join(", ") || "—"}</td><td className="py-3 pr-3">{booking.booking_status}</td><td className="py-3 pr-3">{booking.payment_status}</td><td className="py-3">{money(booking.total_price_minor)}</td></tr>)}</tbody></table></div>}
      </section>

      <section className="space-y-4 rounded-xl border bg-card p-5">
        <div><h2 className="text-xl font-semibold">Register a game zone</h2><p className="text-sm text-muted-foreground">Admin registered zones publish immediately and appear in Explore. Add real seats before customers can book.</p></div>
        <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" onSubmit={(event) => { event.preventDefault(); void submit("/api/admin/venues", venueForm, "Game zone published. Add real seats so customers can reserve it."); }}>
          <input required maxLength={160} placeholder="Game zone name" value={venueForm.name} onChange={(event) => setVenueForm({ ...venueForm, name: event.target.value })} className="rounded border bg-background px-3 py-2" />
          <input placeholder="URL slug (optional)" value={venueForm.slug} onChange={(event) => setVenueForm({ ...venueForm, slug: event.target.value })} className="rounded border bg-background px-3 py-2" />
          <input placeholder="City" value={venueForm.city} onChange={(event) => setVenueForm({ ...venueForm, city: event.target.value })} className="rounded border bg-background px-3 py-2" />
          <input placeholder="Address" value={venueForm.address} onChange={(event) => setVenueForm({ ...venueForm, address: event.target.value })} className="rounded border bg-background px-3 py-2 sm:col-span-2" />
          <input placeholder="Timezone" value={venueForm.timezone} onChange={(event) => setVenueForm({ ...venueForm, timezone: event.target.value })} className="rounded border bg-background px-3 py-2" />
          <label className="grid gap-1 text-xs text-muted-foreground">Open<input required type="time" value={venueForm.opensAt} onChange={(event) => setVenueForm({ ...venueForm, opensAt: event.target.value })} className="rounded border bg-background px-3 py-2 text-sm text-foreground" /></label>
          <label className="grid gap-1 text-xs text-muted-foreground">Close<input required type="time" value={venueForm.closesAt} onChange={(event) => setVenueForm({ ...venueForm, closesAt: event.target.value })} className="rounded border bg-background px-3 py-2 text-sm text-foreground" /></label>
          <input placeholder="Available games (comma separated)" value={venueForm.gameTitles} onChange={(event) => setVenueForm({ ...venueForm, gameTitles: event.target.value })} className="rounded border bg-background px-3 py-2 sm:col-span-2" />
          <input placeholder="Amenities (comma separated)" value={venueForm.amenities} onChange={(event) => setVenueForm({ ...venueForm, amenities: event.target.value })} className="rounded border bg-background px-3 py-2 sm:col-span-2" />
          <button disabled={busy} className="cursor-pointer rounded-lg bg-primary px-4 py-2 text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50">Register game zone</button>
        </form>
      </section>

      <section className="space-y-4 rounded-xl border bg-card p-5">
        <div><h2 className="text-xl font-semibold">Game zone cover image</h2><p className="text-sm text-muted-foreground">Upload a JPG, PNG, or WebP image up to 5 MB. The selected game zone image appears in Explore and its booking page.</p></div>
        <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <label className="grid gap-1 text-sm">Game zone<select value={imageVenueId} onChange={(event) => setImageVenueId(event.target.value)} className="min-h-11 rounded border bg-background px-3 py-2"><option value="">Choose game zone</option>{data.venues.map((venue) => <option key={venue.id} value={venue.id}>{venue.name}</option>)}</select></label>
          <label className="grid gap-1 text-sm">Cover image<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setVenueImage(event.target.files?.[0] ?? null)} className="min-h-11 rounded border bg-background px-3 py-2 text-sm file:mr-3 file:cursor-pointer" /></label>
          <button type="button" onClick={() => void uploadVenueImage()} disabled={busy || !imageVenueId || !venueImage} className="min-h-11 cursor-pointer rounded-lg bg-primary px-4 py-2 text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50">{busy ? "Saving…" : "Save image"}</button>
        </div>
      </section>

      <section className="space-y-4 rounded-xl border bg-card p-5">
        <div><h2 className="text-xl font-semibold">Seats and stations</h2><p className="text-sm text-muted-foreground">Each seat is a station record. New seats are available and become occupied only when a booking reserves a time.</p></div>
        <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" onSubmit={(event) => { event.preventDefault(); void submit("/api/admin/stations", { venueId: stationForm.venueId, stationCode: stationForm.stationCode, name: stationForm.name, category: stationForm.category, hardwareSpecs: stationForm.specs, hourlyRateMinor: Math.round(Number(stationForm.hourlyRate) * 100), minDurationMinutes: Number(stationForm.minDuration), maxDurationMinutes: Number(stationForm.maxDuration) }, "Seat added and available for booking."); }}>
          <select required value={stationForm.venueId} onChange={(event) => setStationForm({ ...stationForm, venueId: event.target.value })} className="rounded border bg-background px-3 py-2"><option value="">Choose game zone</option>{data.venues.map((venue) => <option key={venue.id} value={venue.id}>{venue.name}</option>)}</select>
          <input required maxLength={40} placeholder="Seat code, e.g. A01" value={stationForm.stationCode} onChange={(event) => setStationForm({ ...stationForm, stationCode: event.target.value })} className="rounded border bg-background px-3 py-2" />
          <input placeholder="Display name" value={stationForm.name} onChange={(event) => setStationForm({ ...stationForm, name: event.target.value })} className="rounded border bg-background px-3 py-2" />
          <input placeholder="Specs, e.g. GPU:RTX 4090, Monitor:240Hz" value={stationForm.specs} onChange={(event) => setStationForm({ ...stationForm, specs: event.target.value })} className="rounded border bg-background px-3 py-2 sm:col-span-2" />
          <select value={stationForm.category} onChange={(event) => setStationForm({ ...stationForm, category: event.target.value })} className="rounded border bg-background px-3 py-2">{["PC", "PLAYSTATION", "XBOX", "VR", "RACING_SIMULATOR", "PRIVATE_ROOM", "GENERAL"].map((category) => <option key={category}>{category}</option>)}</select>
          <input required type="number" min="0" step="0.01" placeholder="Hourly price (INR)" value={stationForm.hourlyRate} onChange={(event) => setStationForm({ ...stationForm, hourlyRate: event.target.value })} className="rounded border bg-background px-3 py-2" />
          <input required type="number" min="30" max="720" step="30" aria-label="Minimum duration minutes" value={stationForm.minDuration} onChange={(event) => setStationForm({ ...stationForm, minDuration: event.target.value })} className="rounded border bg-background px-3 py-2" />
          <input required type="number" min="30" max="720" step="30" aria-label="Maximum duration minutes" value={stationForm.maxDuration} onChange={(event) => setStationForm({ ...stationForm, maxDuration: event.target.value })} className="rounded border bg-background px-3 py-2" />
          <button disabled={busy} className="rounded-lg bg-primary px-4 py-2 text-primary-foreground disabled:opacity-50">Add seat</button>
        </form>
        <div className="overflow-x-auto rounded-xl border"><table className="w-full text-left text-sm"><thead className="bg-muted/60"><tr><th className="p-3">Zone</th><th className="p-3">Seat</th><th className="p-3">Category</th><th className="p-3">Rate/hour</th><th className="p-3">Status</th><th className="p-3">Manage</th></tr></thead><tbody>{data.stations.map((station) => <tr key={station.id} className="border-t"><td className="p-3">{data.venues.find((venue) => venue.id === station.venue_id)?.name ?? "Game zone"}</td><td className="p-3">{station.name} ({station.station_code})</td><td className="p-3">{station.category}</td><td className="p-3">{money(Number(station.hourly_rate_minor))}</td><td className="p-3">{station.status}</td><td className="p-3"><select aria-label={`Status for ${station.station_code}`} value={station.status} disabled={busy} onChange={(event) => void mutate("/api/admin/stations", { stationId: station.id, status: event.target.value })} className="rounded border bg-background px-2 py-1">{["AVAILABLE", "MAINTENANCE", "DISABLED"].map((status) => <option key={status}>{status}</option>)}</select></td></tr>)}{data.stations.length === 0 && <tr><td colSpan={6} className="p-5 text-muted-foreground">No seats configured yet. Add the real seats for each venue.</td></tr>}</tbody></table></div>
      </section>

      <section className="space-y-4 rounded-xl border bg-card p-5">
        <div><h2 className="text-xl font-semibold">Reserve a seat for a customer</h2><p className="text-sm text-muted-foreground">This creates a confirmed reservation with payment pending. It does not claim that money was collected.</p></div>
        <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5" onSubmit={(event) => { event.preventDefault(); void submit("/api/admin/bookings/create", { customerEmail: bookingForm.customerEmail, stationId: bookingForm.stationId, startsAt: new Date(bookingForm.startsAt).toISOString(), endsAt: new Date(bookingForm.endsAt).toISOString() }, "Reservation created. Payment remains pending."); }}>
          <input required type="email" placeholder="Customer account email" value={bookingForm.customerEmail} onChange={(event) => setBookingForm({ ...bookingForm, customerEmail: event.target.value })} className="rounded border bg-background px-3 py-2" />
          <div className="grid gap-2 sm:col-span-2 lg:col-span-5 sm:grid-cols-2 lg:grid-cols-3">{bookableStations.map((station) => <button type="button" key={station.id} aria-pressed={bookingForm.stationId === station.id} onClick={() => setBookingForm({ ...bookingForm, stationId: station.id })} className={`flex min-h-16 cursor-pointer items-center gap-3 rounded-lg border p-3 text-left hover:border-primary ${bookingForm.stationId === station.id ? "border-primary bg-primary/10 ring-2 ring-primary/30" : "bg-background"}`}><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted text-primary">{station.category === "PC" ? <Monitor aria-hidden="true" className="h-5 w-5" /> : <Gamepad2 aria-hidden="true" className="h-5 w-5" />}</span><span className="min-w-0 flex-1"><strong className="block truncate">{data.venues.find((venue) => venue.id === station.venue_id)?.name}</strong><span className="text-xs text-muted-foreground">{station.name} · {station.station_code} · {money(Number(station.hourly_rate_minor))}/hr</span></span><span className="text-xs text-emerald-600">Available</span></button>)}{bookableStations.length === 0 && <p className="text-sm text-muted-foreground">No published seats are configured yet.</p>}</div>
          <select required value={bookingForm.stationId} onChange={(event) => setBookingForm({ ...bookingForm, stationId: event.target.value })} className="rounded border bg-background px-3 py-2"><option value="">Choose seat</option>{data.stations.filter((station) => station.status === "AVAILABLE" && data.venues.some((venue) => venue.id === station.venue_id && venue.status === "PUBLISHED" && venue.approval_status === "APPROVED")).map((station) => <option key={station.id} value={station.id}>{data.venues.find((venue) => venue.id === station.venue_id)?.name} · {station.station_code}</option>)}</select>
          <input required type="datetime-local" value={bookingForm.startsAt} onChange={(event) => setBookingForm({ ...bookingForm, startsAt: event.target.value })} className="rounded border bg-background px-3 py-2" />
          <input required type="datetime-local" value={bookingForm.endsAt} onChange={(event) => setBookingForm({ ...bookingForm, endsAt: event.target.value })} className="rounded border bg-background px-3 py-2" />
          <button disabled={busy || data.stations.length === 0} className="rounded-lg bg-primary px-4 py-2 text-primary-foreground disabled:opacity-50">Reserve seat</button>
        </form>
      </section>

      <section className="space-y-3"><h2 className="text-xl font-semibold">Venue approvals</h2><div className="overflow-x-auto rounded-xl border"><table className="w-full text-left text-sm"><thead className="bg-muted/60"><tr><th className="p-3">Venue</th><th className="p-3">City</th><th className="p-3">Status</th><th className="p-3">Actions</th></tr></thead><tbody>{data.venues.map((venue) => <tr key={venue.id} className="border-t"><td className="p-3 font-medium">{venue.name}</td><td className="p-3">{venue.city || "—"}</td><td className="p-3">{venue.approval_status} / {venue.status}</td><td className="flex flex-wrap gap-2 p-3">{venue.approval_status !== "APPROVED" && <button disabled={busy} onClick={() => void mutate("/api/admin/venues", { venueId: venue.id, decision: "approve" })} className="rounded border px-2 py-1">Approve</button>}{venue.approval_status !== "REJECTED" && <button disabled={busy} onClick={() => void mutate("/api/admin/venues", { venueId: venue.id, decision: "reject" })} className="rounded border px-2 py-1">Reject</button>}{venue.status !== "SUSPENDED" && <button disabled={busy} onClick={() => void mutate("/api/admin/venues", { venueId: venue.id, decision: "suspend" })} className="rounded border px-2 py-1 text-destructive">Suspend</button>}</td></tr>)}{data.venues.length === 0 && <tr><td colSpan={4} className="p-5 text-muted-foreground">No persisted venues yet.</td></tr>}</tbody></table></div></section>

      <section className="space-y-3"><h2 className="text-xl font-semibold">Users and roles</h2><div className="overflow-x-auto rounded-xl border"><table className="w-full text-left text-sm"><thead className="bg-muted/60"><tr><th className="p-3">Name</th><th className="p-3">Email</th><th className="p-3">Role</th><th className="p-3">Status</th><th className="p-3">Manage</th></tr></thead><tbody>{data.users.map((item) => <tr key={item.id} className="border-t"><td className="p-3">{item.full_name || "—"}</td><td className="p-3">{item.email}</td><td className="p-3"><select aria-label={`Role for ${item.email}`} value={item.role} disabled={busy || item.id === user.uid} onChange={(event) => void mutate("/api/admin/users", { userId: item.id, role: event.target.value })} className="rounded border bg-background px-2 py-1">{["CUSTOMER", "VENUE_OWNER", "VENUE_STAFF", "SUPER_ADMIN"].map((role) => <option key={role}>{role}</option>)}</select></td><td className="p-3">{item.account_status}</td><td className="p-3"><button disabled={busy || item.id === user.uid} onClick={() => void mutate("/api/admin/users", { userId: item.id, accountStatus: item.account_status === "ACTIVE" ? "SUSPENDED" : "ACTIVE" })} className="rounded border px-2 py-1">{item.account_status === "ACTIVE" ? "Suspend" : "Reactivate"}</button></td></tr>)}{data.users.length === 0 && <tr><td colSpan={5} className="p-5 text-muted-foreground">No persisted users yet.</td></tr>}</tbody></table></div></section>

      <section className="space-y-3 rounded-xl border bg-card p-5"><div><h2 className="text-xl font-semibold">Invite a user or another super admin</h2><p className="text-sm text-muted-foreground">Sends an email invitation and assigns the role on the server. Only an active super admin can invite another super admin.</p></div><form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" onSubmit={(event) => { event.preventDefault(); void submit("/api/admin/users/invite", inviteForm, "Invitation sent and role assigned."); }}><input required type="text" minLength={2} maxLength={120} placeholder="Full name" value={inviteForm.fullName} onChange={(event) => setInviteForm({ ...inviteForm, fullName: event.target.value })} className="rounded border bg-background px-3 py-2" /><input required type="email" placeholder="Email address" value={inviteForm.email} onChange={(event) => setInviteForm({ ...inviteForm, email: event.target.value })} className="rounded border bg-background px-3 py-2" /><select value={inviteForm.role} onChange={(event) => setInviteForm({ ...inviteForm, role: event.target.value })} className="rounded border bg-background px-3 py-2">{["CUSTOMER", "VENUE_OWNER", "VENUE_STAFF", "SUPER_ADMIN"].map((role) => <option key={role}>{role}</option>)}</select><button disabled={busy} className="rounded-lg bg-primary px-4 py-2 text-primary-foreground disabled:opacity-50">Send invitation</button></form></section>

      <section className="space-y-4 rounded-xl border bg-card p-5"><div><h2 className="text-xl font-semibold">Cafe registration and identity review</h2><p className="text-sm text-muted-foreground">New cafes remain private until an admin checks the owner and business details, then verifies them. Do not enter identity document numbers or scans here.</p></div><form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" onSubmit={(event) => { event.preventDefault(); void submit("/api/admin/cafes", cafeForm, "Cafe registered as pending verification."); }}><input required minLength={2} maxLength={160} placeholder="Cafe name" value={cafeForm.name} onChange={(event) => setCafeForm({ ...cafeForm, name: event.target.value })} className="rounded border bg-background px-3 py-2" /><input placeholder="Slug (optional)" value={cafeForm.slug} onChange={(event) => setCafeForm({ ...cafeForm, slug: event.target.value })} className="rounded border bg-background px-3 py-2" /><input required minLength={2} maxLength={120} placeholder="Owner full name" value={cafeForm.ownerName} onChange={(event) => setCafeForm({ ...cafeForm, ownerName: event.target.value })} className="rounded border bg-background px-3 py-2" /><input required type="email" placeholder="Owner email" value={cafeForm.ownerEmail} onChange={(event) => setCafeForm({ ...cafeForm, ownerEmail: event.target.value })} className="rounded border bg-background px-3 py-2" /><input placeholder="Phone" value={cafeForm.phone} onChange={(event) => setCafeForm({ ...cafeForm, phone: event.target.value })} className="rounded border bg-background px-3 py-2" /><input placeholder="City" value={cafeForm.city} onChange={(event) => setCafeForm({ ...cafeForm, city: event.target.value })} className="rounded border bg-background px-3 py-2" /><input placeholder="Address" value={cafeForm.address} onChange={(event) => setCafeForm({ ...cafeForm, address: event.target.value })} className="rounded border bg-background px-3 py-2 sm:col-span-2" /><button disabled={busy} className="rounded-lg bg-primary px-4 py-2 text-primary-foreground disabled:opacity-50">Register cafe</button></form><div className="overflow-x-auto rounded-xl border"><table className="w-full text-left text-sm"><thead className="bg-muted/60"><tr><th className="p-3">Cafe</th><th className="p-3">Owner</th><th className="p-3">Contact</th><th className="p-3">Verification</th><th className="p-3">Action</th></tr></thead><tbody>{data.cafes.map((cafe) => <tr key={cafe.id} className="border-t"><td className="p-3"><strong>{cafe.name}</strong><br /><span className="text-muted-foreground">{cafe.city || cafe.slug}</span></td><td className="p-3">{cafe.owner_name}</td><td className="p-3">{cafe.owner_email}<br />{cafe.contact_phone ?? ""}</td><td className="p-3">{cafe.verification_status} / {cafe.status}</td><td className="flex flex-wrap gap-2 p-3">{cafe.verification_status !== "VERIFIED" && <button disabled={busy} onClick={() => void mutate("/api/admin/cafes", { cafeId: cafe.id, decision: "verify" })} className="rounded border px-2 py-1">Verify and publish</button>}{cafe.verification_status === "PENDING" && <button disabled={busy} onClick={() => void mutate("/api/admin/cafes", { cafeId: cafe.id, decision: "reject" })} className="rounded border px-2 py-1">Reject</button>}{cafe.verification_status === "VERIFIED" && <button disabled={busy} onClick={() => void mutate("/api/admin/cafes", { cafeId: cafe.id, decision: "suspend" })} className="rounded border px-2 py-1">Suspend</button>}</td></tr>)}{data.cafes.length === 0 && <tr><td colSpan={5} className="p-5 text-muted-foreground">No cafes are registered yet.</td></tr>}</tbody></table></div></section>

      <section className="space-y-4 rounded-xl border bg-card p-5"><div><h2 className="text-xl font-semibold">Cafe menu</h2><p className="text-sm text-muted-foreground">Menu items become visible when their cafe is verified and published.</p></div><form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5" onSubmit={(event) => { event.preventDefault(); void submit("/api/admin/cafes/menu", { cafeId: selectedCafeId, ...menuForm, priceMinor: Math.round(Number(menuForm.price) * 100) }, "Cafe menu item saved."); }}><select required value={selectedCafeId} onChange={(event) => setSelectedCafeId(event.target.value)} className="rounded border bg-background px-3 py-2"><option value="">Choose cafe</option>{data.cafes.map((cafe) => <option key={cafe.id} value={cafe.id}>{cafe.name} ({cafe.verification_status})</option>)}</select><input required placeholder="Item name" value={menuForm.name} onChange={(event) => setMenuForm({ ...menuForm, name: event.target.value })} className="rounded border bg-background px-3 py-2" /><select value={menuForm.category} onChange={(event) => setMenuForm({ ...menuForm, category: event.target.value })} className="rounded border bg-background px-3 py-2">{["snacks", "beverages", "combos", "meals", "other"].map((category) => <option key={category}>{category}</option>)}</select><input required type="number" min="0" step="0.01" placeholder="Price INR" value={menuForm.price} onChange={(event) => setMenuForm({ ...menuForm, price: event.target.value })} className="rounded border bg-background px-3 py-2" /><button disabled={busy || !selectedCafeId} className="rounded-lg bg-primary px-4 py-2 text-primary-foreground disabled:opacity-50">Add menu item</button><input placeholder="Short description" value={menuForm.description} onChange={(event) => setMenuForm({ ...menuForm, description: event.target.value })} className="rounded border bg-background px-3 py-2 sm:col-span-2 lg:col-span-5" /></form><div className="space-y-2">{menuItems.map((item) => <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3"><span>{item.name} · {item.category} · {money(Number(item.price_minor))}</span><button disabled={busy} onClick={() => void mutate("/api/admin/cafes/menu", { itemId: item.id, isAvailable: String(!item.is_available) })} className="rounded border px-3 py-1">{item.is_available ? "Hide" : "Show"}</button></div>)}{selectedCafeId && menuItems.length === 0 && <p className="text-sm text-muted-foreground">No menu items saved for this cafe yet.</p>}</div></section>

      <section className="space-y-3 rounded-xl border bg-card p-5"><h2 className="text-xl font-semibold">Cafe reservations</h2><div className="overflow-x-auto rounded-xl border"><table className="w-full text-left text-sm"><thead className="bg-muted/60"><tr><th className="p-3">Cafe</th><th className="p-3">Customer</th><th className="p-3">When</th><th className="p-3">Party</th><th className="p-3">Status</th><th className="p-3">Manage</th></tr></thead><tbody>{data.cafeReservations.map((reservation) => <tr key={reservation.id} className="border-t"><td className="p-3">{reservation.cafes?.name ?? "Cafe"}<br /><span className="font-mono text-xs">{reservation.reference}</span></td><td className="p-3">{reservation.customer_name_snapshot}<br />{reservation.customer_email_snapshot}</td><td className="p-3">{new Date(reservation.starts_at).toLocaleString()}</td><td className="p-3">{reservation.party_size}</td><td className="p-3">{reservation.status}</td><td className="p-3">{reservation.status === "REQUESTED" && <button disabled={busy} onClick={() => void mutate("/api/admin/cafes/reservations", { reservationId: reservation.id, status: "CONFIRMED" })} className="rounded border px-2 py-1">Confirm</button>}</td></tr>)}{data.cafeReservations.length === 0 && <tr><td colSpan={6} className="p-5 text-muted-foreground">No cafe reservations yet.</td></tr>}</tbody></table></div></section>

      <section className="space-y-3"><h2 className="text-xl font-semibold">Recent bookings</h2><div className="overflow-x-auto rounded-xl border"><table className="w-full text-left text-sm"><thead className="bg-muted/60"><tr><th className="p-3">Reference</th><th className="p-3">Customer</th><th className="p-3">Starts</th><th className="p-3">Booking</th><th className="p-3">Payment</th><th className="p-3">Amount</th></tr></thead><tbody>{data.bookings.map((booking) => <tr key={booking.id} className="border-t"><td className="p-3 font-mono">{booking.reference}</td><td className="p-3">{booking.customer_email_snapshot}</td><td className="p-3">{new Date(booking.starts_at).toLocaleString("en-IN")}</td><td className="p-3">{booking.status}</td><td className="p-3">{booking.payment_status}</td><td className="p-3">{money(Number(booking.total_amount_minor))}</td></tr>)}{data.bookings.length === 0 && <tr><td colSpan={6} className="p-5 text-muted-foreground">No persisted bookings yet.</td></tr>}</tbody></table></div></section>
    </main>
  );
}
