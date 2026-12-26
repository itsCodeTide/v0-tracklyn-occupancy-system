"use client";

import { use, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Gamepad2, MapPin, Monitor, ShieldCheck } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/lib/supabase";

type Station = { id: string; name: string; station_code: string; category: string; hourly_rate_minor: number; min_duration_minutes: number; max_duration_minutes: number; status: string; available?: boolean };
type GameZone = { id: string; name: string; slug: string; description: string; address_line: string; city: string; timezone: string; imageUrl: string | null; venue_operating_hours: { weekday: number; opens_at: string; closes_at: string; is_closed: boolean }[] };
declare global { interface Window { Razorpay?: new (options: Record<string, unknown>) => { open: () => void }; } }

const localInput = (date: Date) => new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
const money = (minor: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(minor / 100);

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
    fetch(`/api/gamezones/${encodeURIComponent(slug)}`, { cache: "no-store" }).then(async (response) => {
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Game zone not found.");
      if (active) setZone(result.gameZone);
    }).catch((error) => { if (active) setMessage(error instanceof Error ? error.message : "Game zone not found."); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [slug]);

  useEffect(() => {
    if (!zone || !startsAt || !endsAt || new Date(endsAt) <= new Date(startsAt)) { setStations([]); setSelectedIds([]); return; }
    const params = new URLSearchParams({ venueId: zone.id, startsAt: new Date(startsAt).toISOString(), endsAt: new Date(endsAt).toISOString() });
    let active = true;
    const refresh = async () => {
      try {
        const response = await fetch(`/api/gamezones/availability?${params}`, { cache: "no-store" });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not check seat availability.");
        if (!active) return;
        setStations(result.stations);
        setSelectedIds((current) => current.filter((id) => result.stations.some((seat: Station) => seat.id === id && seat.available)));
        setMessage("");
      } catch (error) { if (active) setMessage(error instanceof Error ? error.message : "Could not check seat availability."); }
    };
    void refresh();
    const interval = window.setInterval(() => void refresh(), 5000);
    window.addEventListener("focus", refresh);
    return () => { active = false; window.clearInterval(interval); window.removeEventListener("focus", refresh); };
  }, [zone, startsAt, endsAt]);

  const selectedSeats = stations.filter((station) => selectedIds.includes(station.id));
  const durationMinutes = Math.round((new Date(endsAt).getTime() - new Date(startsAt).getTime()) / 60000);
  const validDuration = selectedSeats.length > 0 && durationMinutes % 30 === 0 && selectedSeats.every((seat) => durationMinutes >= seat.min_duration_minutes && durationMinutes <= seat.max_duration_minutes);
  const totalMinor = useMemo(() => selectedSeats.reduce((sum, seat) => sum + Math.ceil(Number(seat.hourly_rate_minor) * durationMinutes / 60), 0), [selectedSeats, durationMinutes]);

  const toggleSeat = (station: Station) => {
    if (!station.available) return;
    setSelectedIds((current) => current.includes(station.id) ? current.filter((id) => id !== station.id) : current.length < 8 ? [...current, station.id] : current);
    setMessage("");
  };

  const reserve = async () => {
    setMessage("");
    if (!user) { router.push(`/login?next=${encodeURIComponent(`/gamingzone/${slug}`)}`); return; }
    if (!selectedIds.length || !validDuration || !supabase) { setMessage("Choose one or more available seats and a valid session duration."); return; }
    setBusy(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error("Please sign in again.");
      const response = await fetch("/api/gamezones/reserve", {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ stationIds: selectedIds, startsAt: new Date(startsAt).toISOString(), endsAt: new Date(endsAt).toISOString(), idempotencyKey: crypto.randomUUID() }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not reserve these seats.");
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.async = true;
      script.onload = () => {
        if (!window.Razorpay) { setMessage("Payment checkout did not load. Your temporary seat hold will expire automatically."); setBusy(false); return; }
        new window.Razorpay({
          key: result.publicConfig.keyId, order_id: result.order.id, amount: result.order.amount, currency: result.order.currency,
          name: result.publicConfig.companyName, description: `${zone?.name}: ${selectedSeats.map((seat) => seat.station_code).join(", ")}`,
          handler: async (payment: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
            try {
              const verifyResponse = await fetch("/api/payments/verify", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` }, body: JSON.stringify(payment) });
              const verified = await verifyResponse.json();
              if (!verifyResponse.ok) throw new Error(verified.error || "Payment confirmation failed.");
              router.push(`/bookings?payment=${encodeURIComponent(verified.transactionRef)}`);
            } catch (error) { setMessage(error instanceof Error ? error.message : "Payment confirmation failed."); }
            finally { setBusy(false); }
          },
          modal: { ondismiss: () => setBusy(false) }, prefill: { email: user.email ?? "" }, theme: { color: "#16a34a" },
        }).open();
      };
      script.onerror = () => { setMessage("Payment checkout could not load. Your temporary seat hold will expire automatically."); setBusy(false); };
      document.body.appendChild(script);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not start checkout."); setBusy(false); }
  };

  if (loading) return <main className="mx-auto max-w-5xl p-8">Loading game zone...</main>;
  if (!zone) return <main className="mx-auto max-w-3xl p-8"><h1 className="text-2xl font-semibold">Game zone not found</h1><Link className="mt-4 inline-block text-primary underline" href="/gamingzone">Browse game zones</Link></main>;
  return <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:py-10">
    <Link href="/gamingzone" className="inline-flex min-h-10 items-center text-sm text-primary underline">All game zones</Link>
    <header className="overflow-hidden rounded-2xl border bg-card">
      <div className="relative flex h-48 items-center justify-center bg-muted sm:h-64">{zone.imageUrl ? <Image src={zone.imageUrl} alt={`${zone.name} gaming zone`} fill sizes="100vw" className="object-cover" unoptimized /> : <Gamepad2 aria-hidden="true" className="pointer-events-none h-16 w-16 text-primary" />}</div>
      <div className="p-5 sm:p-7"><p className="flex items-center gap-2 text-sm text-muted-foreground"><MapPin aria-hidden="true" className="h-4 w-4" />{zone.city || "Location details pending"}{zone.address_line ? ` · ${zone.address_line}` : ""}</p><h1 className="mt-2 text-3xl font-bold">{zone.name}</h1><p className="mt-3 whitespace-pre-wrap text-muted-foreground">{zone.description || "Choose real gaming stations and reserve your session."}</p></div>
    </header>
    <section className="space-y-5 rounded-2xl border bg-card p-4 sm:p-6">
      <div><h2 className="text-xl font-semibold">Choose a time and seats</h2><p className="mt-1 text-sm text-muted-foreground">Select up to 8 seats. Availability refreshes while you choose; checkout holds them for 10 minutes.</p></div>
      <div className="grid gap-3 sm:grid-cols-2"><label className="grid gap-1 text-sm">Start time<input required type="datetime-local" min={localInput(new Date(Date.now() + 5 * 60_000))} value={startsAt} onChange={(event) => setStartsAt(event.target.value)} className="min-h-11 rounded-lg border bg-background px-3 py-2" /></label><label className="grid gap-1 text-sm">End time<input required type="datetime-local" min={startsAt} value={endsAt} onChange={(event) => setEndsAt(event.target.value)} className="min-h-11 rounded-lg border bg-background px-3 py-2" /></label></div>
      <div className="flex flex-wrap items-center gap-4 rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground"><span className="flex items-center gap-1.5"><Gamepad2 className="h-4 w-4 text-emerald-500" /> Available</span><span className="flex items-center gap-1.5"><Gamepad2 className="h-4 w-4 text-muted-foreground" /> Reserved</span><span className="flex items-center gap-1.5"><Check className="h-4 w-4 text-primary" /> Selected</span><span className="ml-auto flex items-center gap-1"><ShieldCheck className="h-4 w-4" /> Live availability</span></div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{stations.map((station) => { const selected = selectedIds.includes(station.id); return <button type="button" key={station.id} disabled={!station.available} aria-pressed={selected} onClick={() => toggleSeat(station)} className={`group min-h-28 cursor-pointer rounded-xl border p-4 text-left transition hover:border-primary hover:bg-primary/5 disabled:cursor-not-allowed disabled:opacity-45 ${selected ? "border-primary bg-primary/10 ring-2 ring-primary/30" : "bg-background"}`}><div className="flex items-start justify-between gap-3"><span className={`flex h-11 w-11 items-center justify-center rounded-xl ${selected ? "bg-primary text-primary-foreground" : "bg-muted text-primary"}`}>{station.category === "PC" ? <Monitor aria-hidden="true" className="h-5 w-5" /> : <Gamepad2 aria-hidden="true" className="h-5 w-5" />}</span><span className={`rounded-full px-2 py-1 text-xs ${selected ? "bg-primary text-primary-foreground" : station.available ? "bg-emerald-500/10 text-emerald-600" : "bg-muted text-muted-foreground"}`}>{selected ? "Selected" : station.available ? "Available" : "Reserved"}</span></div><div className="mt-3 flex items-end justify-between gap-2"><div><strong>{station.name}</strong><p className="text-xs text-muted-foreground">{station.station_code} · {station.category}</p></div><strong className="whitespace-nowrap text-sm">{money(Number(station.hourly_rate_minor))}<span className="font-normal text-muted-foreground">/hr</span></strong></div></button>; })}{stations.length === 0 && <p className="rounded-lg border border-dashed p-5 text-sm text-muted-foreground sm:col-span-2 lg:col-span-3">No seats are available for this time. Choose another time, or check back when this venue adds seats.</p>}</div>
      {selectedSeats.length > 0 && <div className="grid gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4 sm:grid-cols-[1fr_auto] sm:items-center"><div><p className="font-semibold">Selected seats: {selectedSeats.map((seat) => seat.station_code).join(", ")}</p><p className="mt-1 text-sm text-muted-foreground">{selectedSeats.length} seat{selectedSeats.length === 1 ? "" : "s"} · {durationMinutes} minutes · each seat is priced by its hourly rate</p>{!validDuration && <p className="mt-1 text-sm text-destructive">Choose a duration allowed for every selected seat, in 30-minute steps.</p>}</div><div className="text-left sm:text-right"><p className="text-xs text-muted-foreground">Estimated total</p><p className="text-2xl font-bold">{money(totalMinor)}</p></div></div>}
      {message && <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm">{message}</p>}
      <button type="button" disabled={busy || selectedSeats.length === 0 || !validDuration} onClick={() => void reserve()} className="min-h-12 w-full cursor-pointer rounded-lg bg-primary px-5 py-3 font-semibold text-primary-foreground transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto">{busy ? "Preparing secure checkout…" : user ? "Reserve seats and pay" : "Sign in to book"}</button>
    </section>
  </main>;
}
