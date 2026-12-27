"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Gamepad2, MapPin, Search, Star, Users } from "lucide-react";

type GameZone = { id: string; name: string; slug: string; description: string; city: string; address: string; imageUrl: string | null; totalSeats: number; onlineSeats: number; fromHourlyRateMinor: number | null; rating: number | null; reviewCount: number; amenities: string[]; games: string[] };

export default function GamingZonePage() {
  const [zones, setZones] = useState<GameZone[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const loadZones = useCallback(async () => {
    try {
      const response = await fetch("/api/gamezones", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load game zones.");
      setZones(result.gameZones);
      setError("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load game zones.");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void loadZones();
    const interval = window.setInterval(() => void loadZones(), 15000);
    window.addEventListener("focus", loadZones);
    return () => { window.clearInterval(interval); window.removeEventListener("focus", loadZones); };
  }, [loadZones]);
  const filtered = useMemo(() => zones.filter((zone) => `${zone.name} ${zone.city} ${zone.description}`.toLowerCase().includes(query.toLowerCase())), [zones, query]);
  const money = (minor: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(minor / 100);
  return <main className="min-h-screen bg-background pb-20">
    <section className="relative overflow-hidden border-b bg-gradient-gaming py-12 sm:py-16"><div className="pointer-events-none absolute -right-20 -top-16 h-64 w-64 rounded-full bg-primary/10 blur-3xl" /><div className="relative mx-auto max-w-7xl px-4 lg:px-8"><p className="text-xs font-bold uppercase tracking-[.22em] text-primary">Play nearby</p><h1 className="mt-2 text-4xl font-bold tracking-tight sm:text-5xl">Gaming zones</h1><p className="mt-3 max-w-2xl text-muted-foreground">Explore real venues, check live seat availability, and book your session.</p><label className="relative mt-6 block max-w-xl"><Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by zone or city" className="min-h-12 w-full rounded-xl border bg-background/85 pl-10 pr-4 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" /></label></div></section>
    <section className="mx-auto max-w-7xl px-4 py-8 lg:px-8">
      {error && <p role="alert" className="rounded-lg border border-destructive/40 p-4 text-destructive">{error}</p>}
      {loading ? <p className="py-12 text-muted-foreground">Loading published game zones…</p> : filtered.length === 0 ? <div className="rounded-2xl border border-dashed p-12 text-center"><Gamepad2 className="mx-auto h-10 w-10 text-muted-foreground" /><h2 className="mt-3 text-xl font-semibold">No published game zones</h2><p className="mt-2 text-muted-foreground">There are no live venues matching this search.</p></div> : <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{filtered.map((zone) => <article key={zone.id} className="group overflow-hidden rounded-2xl border bg-card shadow-sm transition duration-300 hover:-translate-y-1 hover:border-primary/40 hover:shadow-xl"><Link href={`/gamingzone/${zone.slug}`} className="block"><div className="relative mx-4 mt-4 flex h-48 select-none items-center justify-center overflow-hidden rounded-xl bg-muted">{zone.imageUrl ? <Image src={zone.imageUrl} alt={`${zone.name} gaming zone`} fill sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" className="object-cover transition duration-500 group-hover:scale-105" unoptimized /> : <Gamepad2 aria-hidden="true" className="pointer-events-none h-14 w-14 text-primary" />}<span className="absolute left-3 top-3 rounded-full border border-white/10 bg-background/90 px-3 py-1 text-xs font-semibold"><span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-emerald-500" />{zone.onlineSeats} open seats</span></div><div className="p-5"><p className="flex items-center gap-1.5 text-sm text-muted-foreground"><MapPin className="h-4 w-4 text-primary" />{zone.city || zone.address || "Location not provided"}</p><div className="mt-2 flex items-start justify-between gap-3"><h2 className="text-xl font-bold">{zone.name}</h2><span className="flex shrink-0 items-center gap-1 rounded-full bg-amber-400/10 px-2.5 py-1 text-sm font-semibold text-amber-500"><Star className="h-3.5 w-3.5 fill-current" />{zone.rating === null ? "New" : zone.rating.toFixed(1)}{zone.rating !== null && <span className="font-normal text-muted-foreground">({zone.reviewCount})</span>}</span></div><p className="mt-2 line-clamp-2 min-h-10 text-sm text-muted-foreground">{zone.description || "Explore stations, session options, and the facilities at this venue."}</p><div className="mt-4 flex min-h-7 flex-wrap gap-1.5">{zone.amenities.slice(0, 3).map((amenity) => <span key={amenity} className="rounded-full bg-muted px-2.5 py-1 text-xs">{amenity}</span>)}{zone.games.slice(0, 2).map((game) => <span key={game} className="rounded-full bg-primary/10 px-2.5 py-1 text-xs text-primary">{game}</span>)}</div><div className="mt-5 flex items-end justify-between border-t pt-4"><span className="flex items-center gap-1.5 text-sm text-muted-foreground"><Users className="h-4 w-4" />{zone.onlineSeats} / {zone.totalSeats} open</span><span className="text-right"><span className="block text-[11px] text-muted-foreground">Starting at</span><strong>{zone.fromHourlyRateMinor === null ? "No seats" : `${money(zone.fromHourlyRateMinor)} / hr`}</strong></span></div><span className="mt-4 flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary font-semibold text-primary-foreground">Explore & choose seats <ArrowUpRight className="h-4 w-4 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" /></span></div></Link></article>)}</div>}
    </section>
  </main>;
}
