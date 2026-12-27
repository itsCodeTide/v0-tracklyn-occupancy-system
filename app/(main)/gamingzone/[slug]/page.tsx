"use client";

import { use, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarDays, Check, Clock3, Coffee, Gamepad2, MapPin, Monitor, ShieldCheck, Snowflake, Star, Users, Wifi, Zap } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/lib/supabase";

type Station = { id: string; name: string; station_code: string; category: string; description: string; hardware_specs: Record<string, string>; hourly_rate_minor: number; min_duration_minutes: number; max_duration_minutes: number; status: string; available?: boolean };
type GameZone = { id: string; name: string; slug: string; description: string; address_line: string; city: string; timezone: string; imageUrl: string | null; game_titles: string[]; amenities: string[]; rating: number | null; reviewCount: number; venue_operating_hours: { weekday: number; opens_at: string; closes_at: string; is_closed: boolean }[] };
declare global { interface Window { Razorpay?: new (options: Record<string, unknown>) => { open: () => void }; } }

const localInput = (date: Date) => new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
const money = (minor: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(minor / 100);
const localDay = (value: string) => value ? new Date(value).toLocaleDateString("en-CA") : "";

export default function GamingZoneDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const router = useRouter();
  const { user } = useAuth();
  const [zone, setZone] = useState<GameZone | null>(null);
  const [stations, setStations] = useState<Station[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [startsAt, setStartsAt] = useState(() => localInput(new Date(Date.now() + 60 * 60 * 1000)));
  const [endsAt, setEndsAt] = useState(() => localInput(new Date(Date.now() + 2 * 60 * 60 * 1000)));
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    fetch(`/api/gamezones/${encodeURIComponent(slug)}`, { cache: "no-store" }).then(async (response) => { const result = await response.json(); if (!response.ok) throw new Error(result.error || "Game zone not found."); if (active) setZone(result.gameZone); }).catch((error) => { if (active) setMessage(error instanceof Error ? error.message : "Game zone not found."); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [slug]);

  useEffect(() => {
    if (!zone || !startsAt || !endsAt || new Date(endsAt) <= new Date(startsAt)) { setStations([]); setSelectedIds([]); return; }
    const params = new URLSearchParams({ venueId: zone.id, startsAt: new Date(startsAt).toISOString(), endsAt: new Date(endsAt).toISOString() });
    let active = true;
    const refresh = async () => { try { const response = await fetch(`/api/gamezones/availability?${params}`, { cache: "no-store" }); const result = await response.json(); if (!response.ok) throw new Error(result.error || "Could not check availability."); if (!active) return; setStations(result.stations); setSelectedIds((current) => current.filter((id) => result.stations.some((seat: Station) => seat.id === id && seat.available))); setMessage(""); } catch (error) { if (active) setMessage(error instanceof Error ? error.message : "Could not check availability."); } };
    void refresh(); const interval = window.setInterval(() => void refresh(), 5000); window.addEventListener("focus", refresh);
    return () => { active = false; window.clearInterval(interval); window.removeEventListener("focus", refresh); };
  }, [zone, startsAt, endsAt]);

  const selectedSeats = stations.filter((station) => selectedIds.includes(station.id));
  const durationMinutes = Math.round((new Date(endsAt).getTime() - new Date(startsAt).getTime()) / 60000);
  const validDuration = selectedSeats.length > 0 && durationMinutes % 30 === 0 && selectedSeats.every((seat) => durationMinutes >= seat.min_duration_minutes && durationMinutes <= seat.max_duration_minutes);
  const totalMinor = useMemo(() => selectedSeats.reduce((sum, seat) => sum + Math.ceil(Number(seat.hourly_rate_minor) * durationMinutes / 60), 0), [selectedSeats, durationMinutes]);
  const onlineCount = stations.filter((seat) => seat.available).length;
  const basePrice = stations.length ? Math.min(...stations.map((seat) => Number(seat.hourly_rate_minor))) : null;
  const testMode = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID?.startsWith("rzp_test_") ?? false;

  const toggleSeat = (station: Station) => { if (!station.available) return; setSelectedIds((current) => current.includes(station.id) ? current.filter((id) => id !== station.id) : current.length < 8 ? [...current, station.id] : current); setMessage(""); };
  const reserve = async () => {
    setMessage("");
    if (!user) { router.push(`/login?next=${encodeURIComponent(`/gamingzone/${slug}`)}`); return; }
    if (!selectedIds.length || !validDuration || !supabase) { setMessage("Choose available seats and a valid session duration first."); return; }
    setBusy(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error("Please sign in again.");
      const response = await fetch("/api/gamezones/reserve", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` }, body: JSON.stringify({ stationIds: selectedIds, startsAt: new Date(startsAt).toISOString(), endsAt: new Date(endsAt).toISOString(), idempotencyKey: crypto.randomUUID() }) });
      const result = await response.json(); if (!response.ok) throw new Error(result.error || "Could not reserve these seats.");
      const script = document.createElement("script"); script.src = "https://checkout.razorpay.com/v1/checkout.js"; script.async = true;
      script.onload = () => {
        if (!window.Razorpay) { setMessage("Razorpay Checkout did not load. No payment was collected; your seat hold will expire."); setBusy(false); return; }
        new window.Razorpay({ key: result.publicConfig.keyId, order_id: result.order.id, amount: result.order.amount, currency: result.order.currency, name: result.publicConfig.companyName, description: `${zone?.name}: ${selectedSeats.map((seat) => seat.station_code).join(", ")}`, handler: async (payment: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
          try { const verifyResponse = await fetch("/api/payments/verify", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` }, body: JSON.stringify(payment) }); const verified = await verifyResponse.json(); if (!verifyResponse.ok) throw new Error(verified.error || "Payment was not captured; booking remains unconfirmed."); router.push(`/bookings?payment=${encodeURIComponent(verified.transactionRef)}`); }
          catch (error) { setMessage(error instanceof Error ? error.message : "Payment confirmation failed."); }
          finally { setBusy(false); }
        }, modal: { ondismiss: () => setBusy(false) }, prefill: { email: user.email ?? "" }, theme: { color: "#16a34a" } }).open();
      };
      script.onerror = () => { setMessage("Razorpay Checkout could not load. No payment was collected."); setBusy(false); }; document.body.appendChild(script);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not start checkout."); setBusy(false); }
  };

  if (loading) return <main className="mx-auto max-w-6xl p-8">Loading game zone…</main>;
  if (!zone) return <main className="mx-auto max-w-3xl p-8"><h1 className="text-2xl font-semibold">Game zone not found</h1><Link className="mt-4 inline-block text-primary underline" href="/gamingzone">Browse game zones</Link></main>;
  return <main className="min-h-screen bg-background pb-20">
    <div className="mx-auto max-w-7xl px-4 pt-5 lg:px-8"><Link href="/gamingzone" className="inline-flex min-h-10 items-center text-sm text-primary underline">← All gaming zones</Link></div>
    <div className="mx-auto grid max-w-7xl gap-6 px-4 py-4 lg:grid-cols-[minmax(0,1fr)_390px] lg:items-start lg:px-8">
      <div className="space-y-5">
        <header className="overflow-hidden rounded-2xl border bg-card shadow-sm"><div className="relative h-56 bg-muted sm:h-[350px]">{zone.imageUrl ? <Image src={zone.imageUrl} alt={`${zone.name} gaming zone`} fill sizes="(max-width: 1024px) 100vw, 70vw" priority className="object-cover" unoptimized /> : <div className="flex h-full items-center justify-center"><Gamepad2 aria-hidden="true" className="h-16 w-16 text-primary" /></div>}<div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/10" /><div className="absolute bottom-0 p-5 text-white sm:p-7"><p className="flex items-center gap-1.5 text-sm text-white/80"><MapPin className="h-4 w-4" />{zone.city || "Location pending"}{zone.address_line ? ` · ${zone.address_line}` : ""}</p><h1 className="mt-1 text-3xl font-bold sm:text-4xl">{zone.name}</h1><div className="mt-2 flex items-center gap-1 text-sm"><Star className="h-4 w-4 fill-amber-400 text-amber-400" />{zone.rating === null ? "New venue" : `${zone.rating.toFixed(1)} · ${zone.reviewCount} reviews`}</div></div></div><div className="p-5 sm:p-7"><p className="max-w-4xl leading-7 text-muted-foreground">{zone.description || "Book a real station and enjoy your gaming session."}</p><div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">{[[onlineCount, "Open seats"], [stations.length, "Configured seats"], [durationMinutes > 0 ? `${Math.floor(durationMinutes / 60)}h${durationMinutes % 60 ? ` ${durationMinutes % 60}m` : ""}` : "—", "Session"], [basePrice === null ? "—" : money(basePrice), "From / hr"]].map(([value, label]) => <div key={String(label)} className="rounded-xl bg-muted/55 p-4 text-center"><p className="text-xl font-bold text-primary sm:text-2xl">{value}</p><p className="mt-1 text-xs text-muted-foreground sm:text-sm">{label}</p></div>)}</div></div></header>
        <section className="rounded-2xl border bg-card p-5 sm:p-6"><h2 className="text-xl font-bold">Available games</h2>{zone.game_titles.length ? <div className="mt-4 flex flex-wrap gap-2">{zone.game_titles.map((game) => <span key={game} className="rounded-xl bg-muted px-3 py-2 text-sm font-semibold">{game}</span>)}</div> : <p className="mt-3 text-sm text-muted-foreground">Game list will be added by the venue operator.</p>}</section>
        <section className="rounded-2xl border bg-card p-5 sm:p-6"><h2 className="text-xl font-bold">Amenities</h2>{zone.amenities.length ? <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{zone.amenities.map((amenity, index) => { const Icon = [Monitor, Wifi, Snowflake, Coffee, Zap][index % 5]; return <div key={amenity} className="flex min-h-14 items-center gap-3 rounded-xl bg-muted/45 px-3 py-2"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-500"><Icon className="h-5 w-5" /></span><span className="font-medium">{amenity}</span></div>; })}</div> : <p className="mt-3 text-sm text-muted-foreground">Venue facilities will be listed here when configured.</p>}</section>
        <section className="rounded-2xl border bg-card p-5 sm:p-6"><div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-xl font-bold">Select your seats</h2><p className="mt-1 text-sm text-muted-foreground">Choose up to eight stations. Cards show real seats configured by the venue.</p></div><div className="flex flex-wrap gap-3 text-xs text-muted-foreground"><span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-emerald-500" />Open</span><span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-primary" />Selected</span><span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-muted-foreground" />Booked</span></div></div><div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{stations.map((station) => { const selected = selectedIds.includes(station.id); const Icon = station.category === "PC" ? Monitor : Gamepad2; return <button type="button" key={station.id} disabled={!station.available} aria-pressed={selected} onClick={() => toggleSeat(station)} className={`min-h-28 cursor-pointer rounded-xl border p-4 text-left transition hover:-translate-y-0.5 hover:border-primary disabled:cursor-not-allowed disabled:opacity-45 ${selected ? "border-primary bg-primary/10 ring-2 ring-primary/30" : "bg-background"}`}><div className="flex items-start justify-between gap-2"><span className={`flex h-10 w-10 items-center justify-center rounded-xl ${selected ? "bg-primary text-primary-foreground" : "bg-muted text-primary"}`}><Icon className="h-5 w-5" /></span><span className={`rounded-full px-2 py-1 text-[11px] ${selected ? "bg-primary text-primary-foreground" : station.available ? "bg-emerald-500/10 text-emerald-600" : "bg-muted text-muted-foreground"}`}>{selected ? "Selected" : station.available ? "Available" : "Booked"}</span></div><div className="mt-3 flex items-end justify-between gap-2"><div><strong>{station.name}</strong><p className="text-xs text-muted-foreground">{station.station_code} · {station.category}</p>{Object.entries(station.hardware_specs ?? {}).slice(0, 2).map(([label, value]) => <p key={label} className="mt-1 text-[11px] text-muted-foreground">{label}: {value}</p>)}</div><strong className="whitespace-nowrap text-sm">{money(Number(station.hourly_rate_minor))}<span className="font-normal text-muted-foreground"> / hr</span></strong></div></button>; })}{stations.length === 0 && <p className="rounded-xl border border-dashed p-5 text-sm text-muted-foreground sm:col-span-2 xl:col-span-3">No seats are open for the selected time. Pick another date and time.</p>}</div></section>
      </div>
      <aside className="rounded-2xl border bg-card p-5 shadow-lg sm:p-6 lg:sticky lg:top-24"><div className="flex items-start justify-between"><div><p className="text-sm text-muted-foreground">Starting from</p><p className="text-3xl font-bold">{basePrice === null ? "—" : money(basePrice)}<span className="ml-1 text-sm font-normal text-muted-foreground">/hour</span></p></div><span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold">Per session</span></div><div className="mt-6 grid gap-4"><label className="grid gap-2 text-sm font-semibold">Select date and start<CalendarDays className="sr-only" /><input type="datetime-local" min={localInput(new Date(Date.now() + 5 * 60_000))} value={startsAt} onChange={(event) => setStartsAt(event.target.value)} className="min-h-11 cursor-pointer rounded-xl border bg-background px-3 text-sm font-normal" /></label><label className="grid gap-2 text-sm font-semibold">Select end time<Clock3 className="sr-only" /><input type="datetime-local" min={startsAt} value={endsAt} onChange={(event) => setEndsAt(event.target.value)} className="min-h-11 cursor-pointer rounded-xl border bg-background px-3 text-sm font-normal" /></label></div><div className="mt-5 flex items-center justify-between border-t py-4 text-sm"><span className="text-muted-foreground">Selected seats</span><strong>{selectedSeats.length}</strong></div><div className="-mt-2 flex items-start justify-between gap-3 text-sm"><span className="text-muted-foreground">Seats</span><strong className="text-right">{selectedSeats.length ? selectedSeats.map((seat) => seat.station_code).join(", ") : "Choose seats"}</strong></div><div className="mt-4 flex items-center justify-between border-t pt-4 text-sm"><span className="text-muted-foreground">Duration</span><strong>{durationMinutes > 0 ? `${durationMinutes} minutes` : "Choose times"}</strong></div><div className="mt-4 flex items-center justify-between border-t py-4"><span className="font-semibold">Total</span><strong className="text-2xl text-primary">{money(totalMinor)}</strong></div><p className="-mt-2 text-xs text-muted-foreground">Exact amount is recomputed from current database prices before checkout.</p>{message && <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{message}</p>}<button type="button" disabled={busy || selectedSeats.length === 0 || !validDuration} onClick={() => void reserve()} className="min-h-12 w-full cursor-pointer rounded-xl bg-primary px-4 py-3 font-semibold text-primary-foreground shadow-lg shadow-primary/15 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50">{busy ? "Preparing secure checkout…" : user ? "Reserve seats and pay" : "Sign in to book"}</button><div className="flex items-center justify-center gap-2 rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground"><ShieldCheck className="h-4 w-4 text-emerald-500" />{testMode ? "Razorpay test mode · test payments only" : "Secure Razorpay checkout"}</div><p className="text-center text-xs leading-5 text-muted-foreground">Booking confirms only after Razorpay reports a captured payment. Closing or failing checkout leaves the booking unconfirmed.</p></aside>
    </div>
  </main>;
}
