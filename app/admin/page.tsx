"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/lib/supabase";

type Overview = { users: number; venues: number; bookings: number; capturedPayments: number; grossCapturedMinor: number };
type Venue = { id: string; name: string; city: string; status: string; approval_status: string };
type AdminUser = { id: string; email: string; full_name: string; role: string; account_status: string };
type Booking = { id: string; reference: string; customer_email_snapshot: string; status: string; payment_status: string; total_amount_minor: number; starts_at: string };
type Station = { id: string; venue_id: string; name: string; station_code: string; category: string; hourly_rate_minor: number; status: string; min_duration_minutes: number; max_duration_minutes: number };
type AdminData = { overview: Overview | null; venues: Venue[]; users: AdminUser[]; bookings: Booking[]; stations: Station[] };

const money = (minor: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(minor / 100);

export default function AdminPage() {
  const { user, profile, loading } = useAuth();
  const [data, setData] = useState<AdminData>({ overview: null, venues: [], users: [], bookings: [], stations: [] });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [venueForm, setVenueForm] = useState({ name: "", slug: "", city: "", address: "", timezone: "Asia/Kolkata", opensAt: "10:00", closesAt: "22:00" });
  const [stationForm, setStationForm] = useState({ venueId: "", stationCode: "", name: "", category: "PC", hourlyRate: "", minDuration: "60", maxDuration: "480" });
  const [bookingForm, setBookingForm] = useState({ customerEmail: "", stationId: "", startsAt: "", endsAt: "" });

  const api = useCallback(async (path: string, init?: RequestInit) => {
    const { data: { session } } = await supabase?.auth.getSession() ?? { data: { session: null } };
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
      const [overview, venues, users, bookings, stations] = await Promise.all([
        api("/api/admin/overview"), api("/api/admin/venues"), api("/api/admin/users"), api("/api/admin/bookings"), api("/api/admin/stations"),
      ]);
      setData({ overview, venues: venues.venues, users: users.users, bookings: bookings.bookings, stations: stations.stations });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to load admin data.");
    } finally {
      setBusy(false);
    }
  }, [api]);

  useEffect(() => {
    if (profile?.role === "SUPER_ADMIN" && profile.accountStatus === "ACTIVE") void load();
  }, [profile?.role, profile?.accountStatus, load]);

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
      if (path === "/api/admin/venues") setVenueForm({ name: "", slug: "", city: "", address: "", timezone: "Asia/Kolkata", opensAt: "10:00", closesAt: "22:00" });
      if (path === "/api/admin/stations") setStationForm((form) => ({ ...form, stationCode: "", name: "" }));
      if (path === "/api/admin/bookings/create") setBookingForm((form) => ({ ...form, stationId: "", startsAt: "", endsAt: "" }));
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
  if (!user) return <main className="mx-auto max-w-2xl p-8"><h1 className="text-2xl font-bold">Sign in required</h1><p className="mt-2 text-muted-foreground">Sign in with an account granted the SUPER_ADMIN role.</p><Link className="mt-4 inline-block text-primary underline" href="/login">Go to sign in</Link></main>;
  if (profile?.role !== "SUPER_ADMIN" || profile.accountStatus !== "ACTIVE") return <main className="mx-auto max-w-2xl p-8"><h1 className="text-2xl font-bold">Admin access denied</h1><p className="mt-2 text-muted-foreground">This account does not have an active SUPER_ADMIN role in the Supabase profiles table.</p></main>;

  const cards = [
    ["Users", data.overview?.users ?? 0],
    ["Venues", data.overview?.venues ?? 0],
    ["Bookings", data.overview?.bookings ?? 0],
    ["Captured payments", data.overview?.capturedPayments ?? 0],
  ] as const;

  return (
    <main className="mx-auto max-w-7xl space-y-8 px-4 py-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-sm font-semibold uppercase tracking-widest text-primary">Tracklyn</p><h1 className="mt-2 text-3xl font-bold">Admin console</h1><p className="mt-1 text-muted-foreground">User, venue, booking and payment oversight.</p></div>
        <button onClick={() => void load()} disabled={busy} className="rounded-lg border px-4 py-2 text-sm hover:bg-muted disabled:opacity-50">{busy ? "Loading…" : "Refresh"}</button>
      </header>
      {message && <div role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm">{message}</div>}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map(([label, value]) => <article key={label} className="rounded-xl border bg-card p-5"><p className="text-sm text-muted-foreground">{label}</p><p className="mt-2 text-3xl font-bold">{value}</p></article>)}
        <article className="rounded-xl border bg-card p-5 sm:col-span-2 lg:col-span-4"><p className="text-sm text-muted-foreground">Captured gross (from persisted payment rows)</p><p className="mt-2 text-2xl font-bold">{money(data.overview?.grossCapturedMinor ?? 0)}</p></article>
      </section>

      <section className="space-y-4 rounded-xl border bg-card p-5">
        <div><h2 className="text-xl font-semibold">Register a game zone</h2><p className="text-sm text-muted-foreground">New venues start as drafts with zero seats and zero bookings.</p></div>
        <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" onSubmit={(event) => { event.preventDefault(); void submit("/api/admin/venues", venueForm, "Game zone registered as draft."); }}>
          <input required maxLength={160} placeholder="Game zone name" value={venueForm.name} onChange={(event) => setVenueForm({ ...venueForm, name: event.target.value })} className="rounded border bg-background px-3 py-2" />
          <input placeholder="URL slug (optional)" value={venueForm.slug} onChange={(event) => setVenueForm({ ...venueForm, slug: event.target.value })} className="rounded border bg-background px-3 py-2" />
          <input placeholder="City" value={venueForm.city} onChange={(event) => setVenueForm({ ...venueForm, city: event.target.value })} className="rounded border bg-background px-3 py-2" />
          <input placeholder="Address" value={venueForm.address} onChange={(event) => setVenueForm({ ...venueForm, address: event.target.value })} className="rounded border bg-background px-3 py-2 sm:col-span-2" />
          <input placeholder="Timezone" value={venueForm.timezone} onChange={(event) => setVenueForm({ ...venueForm, timezone: event.target.value })} className="rounded border bg-background px-3 py-2" />
          <label className="grid gap-1 text-xs text-muted-foreground">Open<input required type="time" value={venueForm.opensAt} onChange={(event) => setVenueForm({ ...venueForm, opensAt: event.target.value })} className="rounded border bg-background px-3 py-2 text-sm text-foreground" /></label>
          <label className="grid gap-1 text-xs text-muted-foreground">Close<input required type="time" value={venueForm.closesAt} onChange={(event) => setVenueForm({ ...venueForm, closesAt: event.target.value })} className="rounded border bg-background px-3 py-2 text-sm text-foreground" /></label>
          <button disabled={busy} className="rounded-lg bg-primary px-4 py-2 text-primary-foreground disabled:opacity-50">Register game zone</button>
        </form>
      </section>

      <section className="space-y-4 rounded-xl border bg-card p-5">
        <div><h2 className="text-xl font-semibold">Seats and stations</h2><p className="text-sm text-muted-foreground">Each seat is a station record. New seats are available and become occupied only when a booking reserves a time.</p></div>
        <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" onSubmit={(event) => { event.preventDefault(); void submit("/api/admin/stations", { venueId: stationForm.venueId, stationCode: stationForm.stationCode, name: stationForm.name, category: stationForm.category, hourlyRateMinor: Math.round(Number(stationForm.hourlyRate) * 100), minDurationMinutes: Number(stationForm.minDuration), maxDurationMinutes: Number(stationForm.maxDuration) }, "Seat added and available for booking."); }}>
          <select required value={stationForm.venueId} onChange={(event) => setStationForm({ ...stationForm, venueId: event.target.value })} className="rounded border bg-background px-3 py-2"><option value="">Choose game zone</option>{data.venues.map((venue) => <option key={venue.id} value={venue.id}>{venue.name}</option>)}</select>
          <input required maxLength={40} placeholder="Seat code, e.g. A01" value={stationForm.stationCode} onChange={(event) => setStationForm({ ...stationForm, stationCode: event.target.value })} className="rounded border bg-background px-3 py-2" />
          <input placeholder="Display name" value={stationForm.name} onChange={(event) => setStationForm({ ...stationForm, name: event.target.value })} className="rounded border bg-background px-3 py-2" />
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
          <select required value={bookingForm.stationId} onChange={(event) => setBookingForm({ ...bookingForm, stationId: event.target.value })} className="rounded border bg-background px-3 py-2"><option value="">Choose seat</option>{data.stations.filter((station) => station.status === "AVAILABLE" && data.venues.some((venue) => venue.id === station.venue_id && venue.status === "PUBLISHED" && venue.approval_status === "APPROVED")).map((station) => <option key={station.id} value={station.id}>{data.venues.find((venue) => venue.id === station.venue_id)?.name} · {station.station_code}</option>)}</select>
          <input required type="datetime-local" value={bookingForm.startsAt} onChange={(event) => setBookingForm({ ...bookingForm, startsAt: event.target.value })} className="rounded border bg-background px-3 py-2" />
          <input required type="datetime-local" value={bookingForm.endsAt} onChange={(event) => setBookingForm({ ...bookingForm, endsAt: event.target.value })} className="rounded border bg-background px-3 py-2" />
          <button disabled={busy || data.stations.length === 0} className="rounded-lg bg-primary px-4 py-2 text-primary-foreground disabled:opacity-50">Reserve seat</button>
        </form>
      </section>

      <section className="space-y-3"><h2 className="text-xl font-semibold">Venue approvals</h2><div className="overflow-x-auto rounded-xl border"><table className="w-full text-left text-sm"><thead className="bg-muted/60"><tr><th className="p-3">Venue</th><th className="p-3">City</th><th className="p-3">Status</th><th className="p-3">Actions</th></tr></thead><tbody>{data.venues.map((venue) => <tr key={venue.id} className="border-t"><td className="p-3 font-medium">{venue.name}</td><td className="p-3">{venue.city || "—"}</td><td className="p-3">{venue.approval_status} / {venue.status}</td><td className="flex flex-wrap gap-2 p-3">{venue.approval_status !== "APPROVED" && <button disabled={busy} onClick={() => void mutate("/api/admin/venues", { venueId: venue.id, decision: "approve" })} className="rounded border px-2 py-1">Approve</button>}{venue.approval_status !== "REJECTED" && <button disabled={busy} onClick={() => void mutate("/api/admin/venues", { venueId: venue.id, decision: "reject" })} className="rounded border px-2 py-1">Reject</button>}{venue.status !== "SUSPENDED" && <button disabled={busy} onClick={() => void mutate("/api/admin/venues", { venueId: venue.id, decision: "suspend" })} className="rounded border px-2 py-1 text-destructive">Suspend</button>}</td></tr>)}{data.venues.length === 0 && <tr><td colSpan={4} className="p-5 text-muted-foreground">No persisted venues yet.</td></tr>}</tbody></table></div></section>

      <section className="space-y-3"><h2 className="text-xl font-semibold">Users and roles</h2><div className="overflow-x-auto rounded-xl border"><table className="w-full text-left text-sm"><thead className="bg-muted/60"><tr><th className="p-3">Name</th><th className="p-3">Email</th><th className="p-3">Role</th><th className="p-3">Status</th><th className="p-3">Manage</th></tr></thead><tbody>{data.users.map((item) => <tr key={item.id} className="border-t"><td className="p-3">{item.full_name || "—"}</td><td className="p-3">{item.email}</td><td className="p-3"><select aria-label={`Role for ${item.email}`} value={item.role} disabled={busy || item.id === user.uid} onChange={(event) => void mutate("/api/admin/users", { userId: item.id, role: event.target.value })} className="rounded border bg-background px-2 py-1">{["CUSTOMER", "VENUE_OWNER", "VENUE_STAFF", "SUPER_ADMIN"].map((role) => <option key={role}>{role}</option>)}</select></td><td className="p-3">{item.account_status}</td><td className="p-3"><button disabled={busy || item.id === user.uid} onClick={() => void mutate("/api/admin/users", { userId: item.id, accountStatus: item.account_status === "ACTIVE" ? "SUSPENDED" : "ACTIVE" })} className="rounded border px-2 py-1">{item.account_status === "ACTIVE" ? "Suspend" : "Reactivate"}</button></td></tr>)}{data.users.length === 0 && <tr><td colSpan={5} className="p-5 text-muted-foreground">No persisted users yet.</td></tr>}</tbody></table></div></section>

      <section className="space-y-3"><h2 className="text-xl font-semibold">Recent bookings</h2><div className="overflow-x-auto rounded-xl border"><table className="w-full text-left text-sm"><thead className="bg-muted/60"><tr><th className="p-3">Reference</th><th className="p-3">Customer</th><th className="p-3">Starts</th><th className="p-3">Booking</th><th className="p-3">Payment</th><th className="p-3">Amount</th></tr></thead><tbody>{data.bookings.map((booking) => <tr key={booking.id} className="border-t"><td className="p-3 font-mono">{booking.reference}</td><td className="p-3">{booking.customer_email_snapshot}</td><td className="p-3">{new Date(booking.starts_at).toLocaleString("en-IN")}</td><td className="p-3">{booking.status}</td><td className="p-3">{booking.payment_status}</td><td className="p-3">{money(Number(booking.total_amount_minor))}</td></tr>)}{data.bookings.length === 0 && <tr><td colSpan={6} className="p-5 text-muted-foreground">No persisted bookings yet.</td></tr>}</tbody></table></div></section>
    </main>
  );
}
