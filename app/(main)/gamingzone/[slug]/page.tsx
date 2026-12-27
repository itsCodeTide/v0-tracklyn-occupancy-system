"use client";

import { use, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { CalendarDays, Coffee, Gamepad2, MapPin, Monitor, Star, Users, Wifi, Wind } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { customerSupabase } from "@/lib/customer-supabase";
import { apiUrl } from "@/lib/api-client";

type Seat = { id: string; name: string; station_code: string; category: string; description: string; hardware_specs: Record<string, string>; hourly_rate_minor: number; status: string; available?: boolean };
type Rating = { id: string; customer_name: string; rating: number; review: string; created_at: string };
type Zone = { id: string; name: string; slug: string; description: string; city: string; address_line: string; timezone: string; imageUrl: string | null; game_titles: string[]; amenities: string[]; rating: number | null; reviewCount: number; reviews: Rating[]; gaming_stations: Seat[] };
const localInput = (date: Date) => new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
const money = (minor: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(minor / 100);

export default function GamingZoneDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const { user } = useAuth();
  const [zone, setZone] = useState<Zone | null>(null);
  const [seats, setSeats] = useState<Seat[]>([]);
  const [startsAt, setStartsAt] = useState(() => localInput(new Date(Date.now() + 60 * 60_000)));
  const [endsAt, setEndsAt] = useState(() => localInput(new Date(Date.now() + 120 * 60_000)));
  const [selected, setSelected] = useState<string[]>([]);
  const [rating, setRating] = useState(5);
  const [review, setReview] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch(apiUrl(`/gamezones/${encodeURIComponent(slug)}`), { cache: "no-store" }).then(async (response) => { const result = await response.json(); if (!response.ok) throw new Error(result.error || "Game zone not found."); if (active) setZone(result.gameZone); }).catch((error) => { if (active) setMessage(error instanceof Error ? error.message : "Could not load game zone."); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [slug]);

  useEffect(() => {
    if (!zone || !startsAt || !endsAt || new Date(endsAt) <= new Date(startsAt)) { setSeats([]); setSelected([]); return; }
    let active = true;
    const load = async () => {
      try {
        const query = new URLSearchParams({ venueId: zone.id, startsAt: new Date(startsAt).toISOString(), endsAt: new Date(endsAt).toISOString() });
        const response = await fetch(apiUrl(`/gamezones/availability?${query}`), { cache: "no-store" }); const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not check seat availability.");
        if (active) { setSeats(result.stations); setSelected((current) => current.filter((id) => result.stations.some((seat: Seat) => seat.id === id && seat.available))); }
      } catch (error) { if (active) setMessage(error instanceof Error ? error.message : "Could not check seat availability."); }
    };
    void load(); const interval = window.setInterval(() => void load(), 15000);
    return () => { active = false; window.clearInterval(interval); };
  }, [zone, startsAt, endsAt]);

  const selectedSeats = seats.filter((seat) => selected.includes(seat.id));
  const durationMinutes = Math.round((new Date(endsAt).getTime() - new Date(startsAt).getTime()) / 60000);
  const totalMinor = useMemo(() => selectedSeats.reduce((sum, seat) => sum + Math.ceil(Number(seat.hourly_rate_minor) * durationMinutes / 60), 0), [selectedSeats, durationMinutes]);
  const toggleSeat = (seat: Seat) => { if (!seat.available) return; setSelected((ids) => ids.includes(seat.id) ? ids.filter((id) => id !== seat.id) : ids.length < 8 ? [...ids, seat.id] : ids); };

  const submitRating = async () => {
    if (!user) { setMessage("Sign in to rate this game zone."); return; }
    setBusy(true); setMessage("");
    try {
      const { data: { session } } = await customerSupabase?.auth.getSession() ?? { data: { session: null } };
      const token = session?.access_token;
      if (!token) throw new Error("Sign in again to save your rating.");
      const response = await fetch(apiUrl(`/gamezones/${encodeURIComponent(slug)}/ratings`), { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ rating, review }) });
      const result = await response.json(); if (!response.ok) throw new Error(result.error || "Could not save rating.");
      const refresh = await fetch(apiUrl(`/gamezones/${encodeURIComponent(slug)}`), { cache: "no-store" });
      const refreshed = await refresh.json();
      if (refresh.ok) setZone(refreshed.gameZone);
      setReview(""); setMessage("Your rating was saved.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not save rating."); }
    finally { setBusy(false); }
  };

  if (loading) return <main className="mx-auto max-w-6xl p-8">Loading game zone…</main>;
  if (!zone) return <main className="mx-auto max-w-3xl p-8"><h1 className="text-2xl font-bold">Game zone not found</h1><Link className="mt-4 inline-block text-primary underline" href="/gamingzone">Browse game zones</Link></main>;
  const amenityIcon = (index: number) => [Monitor, Wifi, Wind, Coffee][index % 4];
  return <main className="min-h-screen pb-20"><div className="mx-auto max-w-7xl px-4 pt-6 lg:px-8"><Link href="/gamingzone" className="text-sm text-primary underline">← All gaming zones</Link></div><div className="mx-auto grid max-w-7xl gap-6 px-4 py-4 lg:grid-cols-[minmax(0,1fr)_360px] lg:px-8"><div className="space-y-5">
    <header className="overflow-hidden rounded-2xl border bg-card">{zone.imageUrl ? <div className="relative h-64 sm:h-80"><Image src={zone.imageUrl} alt={`${zone.name} game zone`} fill priority sizes="(max-width: 1024px) 100vw, 70vw" unoptimized className="object-cover" /><div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" /><div className="absolute bottom-0 p-6 text-white"><p className="flex items-center gap-2 text-sm text-white/80"><MapPin className="h-4 w-4" />{zone.city}{zone.address_line ? ` · ${zone.address_line}` : ""}</p><h1 className="mt-1 text-3xl font-bold sm:text-4xl">{zone.name}</h1><p className="mt-2 flex items-center gap-1"><Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />{zone.rating ? zone.rating.toFixed(1) : "New"} <span className="text-white/70">({zone.reviewCount} ratings)</span></p></div></div> : <div className="bg-gradient-to-br from-primary/20 to-card p-7"><p className="text-sm text-muted-foreground">{zone.city || "Location details pending"}</p><h1 className="mt-1 text-3xl font-bold">{zone.name}</h1><p className="mt-2 flex items-center gap-1 text-sm"><Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />{zone.rating ? zone.rating.toFixed(1) : "New"} <span className="text-muted-foreground">({zone.reviewCount} ratings)</span></p></div>}<div className="p-5"><p className="leading-7 text-muted-foreground">{zone.description || "Explore configured stations and facilities at this gaming zone."}</p><div className="mt-4 flex flex-wrap gap-2">{zone.amenities.map((item) => <span key={item} className="rounded-full bg-muted px-3 py-1.5 text-xs">{item}</span>)}</div></div></header>
    <section className="rounded-2xl border bg-card p-5"><h2 className="text-xl font-bold">Games available</h2>{zone.game_titles.length ? <div className="mt-3 flex flex-wrap gap-2">{zone.game_titles.map((game) => <span key={game} className="rounded-lg bg-primary/10 px-3 py-2 text-sm text-primary">{game}</span>)}</div> : <p className="mt-2 text-sm text-muted-foreground">Game list will be added by the venue administrator.</p>}</section>
    <section className="rounded-2xl border bg-card p-5"><div className="flex flex-wrap items-end justify-between gap-2"><div><h2 className="text-xl font-bold">Seat availability</h2><p className="mt-1 text-sm text-muted-foreground">Pick a session to see the real station inventory and reservations.</p></div><span className="text-xs text-muted-foreground">Refreshes every 15 seconds</span></div><div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{seats.map((seat) => { const checked = selected.includes(seat.id); return <button key={seat.id} type="button" disabled={!seat.available} aria-pressed={checked} onClick={() => toggleSeat(seat)} className={`min-h-28 cursor-pointer rounded-xl border p-4 text-left transition hover:border-primary disabled:cursor-not-allowed disabled:opacity-50 ${checked ? "border-primary bg-primary/10 ring-2 ring-primary/20" : "bg-background"}`}><div className="flex items-center justify-between"><span className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted text-primary">{seat.category === "PC" ? <Monitor className="h-5 w-5" /> : <Gamepad2 className="h-5 w-5" />}</span><span className="text-xs">{checked ? "Selected" : seat.available ? "Available" : "Reserved"}</span></div><p className="mt-3 font-semibold">{seat.name}</p><p className="text-xs text-muted-foreground">{seat.station_code} · {seat.category}</p><p className="mt-2 text-sm font-semibold">{money(Number(seat.hourly_rate_minor))}<span className="font-normal text-muted-foreground"> / hr</span></p>{Object.entries(seat.hardware_specs ?? {}).slice(0, 3).map(([key, value]) => <p key={key} className="mt-1 text-xs text-muted-foreground">{key}: {value}</p>)}</button>; })}{seats.length === 0 && <p className="rounded-xl border border-dashed p-5 text-sm text-muted-foreground sm:col-span-2 xl:col-span-3">No configured seats are available for this time.</p>}</div></section>
    <section className="rounded-2xl border bg-card p-5"><h2 className="text-xl font-bold">Rate this game zone</h2><p className="mt-1 text-sm text-muted-foreground">One rating per signed-in account. You can update your rating later.</p><div className="mt-4 flex gap-1" role="radiogroup" aria-label="Rating"><span className="sr-only">Rating {rating} out of 5</span>{[1,2,3,4,5].map((value) => <button key={value} type="button" onClick={() => setRating(value)} aria-label={`${value} star${value === 1 ? "" : "s"}`} aria-pressed={rating === value} className="cursor-pointer rounded p-1"><Star className={`h-7 w-7 ${value <= rating ? "fill-yellow-400 text-yellow-400" : "text-muted-foreground"}`} /></button>)}</div><textarea value={review} onChange={(event) => setReview(event.target.value)} maxLength={2000} placeholder="Share a short review (optional)" className="mt-3 min-h-24 w-full rounded-xl border bg-background p-3 text-sm" /><div className="mt-3 flex flex-wrap items-center justify-between gap-3"><span className="text-xs text-muted-foreground">Ratings are saved in Supabase using your Supabase account.</span><button type="button" disabled={busy || !user} onClick={() => void submitRating()} className="min-h-10 cursor-pointer rounded-lg bg-primary px-4 font-semibold text-primary-foreground disabled:opacity-50">{user ? busy ? "Saving…" : "Save rating" : "Sign in to rate"}</button></div>{message && <p role="status" className="mt-3 text-sm text-muted-foreground">{message}</p>}<div className="mt-5 space-y-3">{zone.reviews.slice(0, 8).map((item) => <article key={item.id} className="rounded-xl bg-muted/40 p-3"><div className="flex items-center justify-between gap-2"><strong>{item.customer_name || "Tracklyn player"}</strong><span className="flex items-center gap-1 text-sm"><Star className="h-3.5 w-3.5 fill-yellow-400 text-yellow-400" />{item.rating}/5</span></div>{item.review && <p className="mt-2 text-sm text-muted-foreground">{item.review}</p>}</article>)}</div></section>
  </div><aside className="h-fit rounded-2xl border bg-card p-5 lg:sticky lg:top-24"><h2 className="text-xl font-bold">Choose a session</h2><label className="mt-4 grid gap-2 text-sm font-medium">Start date and time<span className="relative"><CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><input type="datetime-local" value={startsAt} min={localInput(new Date(Date.now() + 5 * 60_000))} onChange={(event) => setStartsAt(event.target.value)} className="min-h-11 w-full cursor-pointer rounded-lg border bg-background pl-10 pr-3 text-sm font-normal" /></span></label><label className="mt-4 grid gap-2 text-sm font-medium">End date and time<input type="datetime-local" value={endsAt} min={startsAt} onChange={(event) => setEndsAt(event.target.value)} className="min-h-11 cursor-pointer rounded-lg border bg-background px-3 text-sm font-normal" /></label><div className="mt-5 border-t py-4 text-sm"><div className="flex justify-between"><span className="text-muted-foreground">Selected seats</span><strong>{selectedSeats.length}</strong></div><p className="mt-2 text-right font-semibold">{selectedSeats.length ? selectedSeats.map((seat) => seat.station_code).join(", ") : "No seats selected"}</p></div><div className="flex justify-between border-t py-4"><span className="font-semibold">Estimated total</span><strong className="text-xl text-primary">{money(totalMinor)}</strong></div><p className="text-xs leading-5 text-muted-foreground">This estimate reflects database seat rates. Booking payment is not available from the main branch yet.</p></aside></div></main>;
}
