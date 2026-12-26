"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Gamepad2, Search } from "lucide-react";

type GameZone = { id: string; name: string; slug: string; description: string; city: string; address: string; imageUrl: string | null; totalSeats: number; onlineSeats: number; fromHourlyRateMinor: number | null };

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
    <section className="bg-gradient-gaming py-14"><div className="mx-auto max-w-7xl px-4 lg:px-8"><p className="text-sm font-semibold uppercase tracking-widest text-primary">Tracklyn</p><h1 className="mt-3 text-4xl font-bold">Gaming zones</h1><p className="mt-3 max-w-2xl text-muted-foreground">Browse published venues and seats configured by their operators.</p><div className="relative mt-6 max-w-lg"><Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by zone or city" className="w-full rounded-lg border bg-background py-3 pl-10 pr-4" /></div></div></section>
    <section className="mx-auto max-w-7xl px-4 py-8 lg:px-8">
      {error && <p role="alert" className="rounded-lg border border-destructive/40 p-4 text-destructive">{error}</p>}
      {loading ? <p className="py-12 text-muted-foreground">Loading published game zones...</p> : filtered.length === 0 ? <div className="rounded-2xl border border-dashed p-12 text-center"><h2 className="text-xl font-semibold">No published game zones</h2><p className="mt-2 text-muted-foreground">There are no live venues matching this search. New venues appear after an administrator configures and publishes them.</p></div> : <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{filtered.map((zone) => <article key={zone.id} className="overflow-hidden rounded-2xl border bg-card"><div className="relative mx-5 mt-5 flex h-40 select-none items-center justify-center overflow-hidden rounded-xl bg-muted">{zone.imageUrl ? <Image src={zone.imageUrl} alt={`${zone.name} gaming zone`} fill sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" className="object-cover" unoptimized /> : <Gamepad2 aria-hidden="true" className="pointer-events-none h-14 w-14 text-primary" />}</div><div className="p-6 pt-4"><p className="text-sm text-muted-foreground">{zone.city || zone.address || "Location not provided"}</p><h2 className="mt-1 text-xl font-semibold">{zone.name}</h2><p className="mt-2 line-clamp-3 min-h-12 text-sm text-muted-foreground">{zone.description || "Venue information is being added."}</p><div className="mt-5 flex items-center justify-between gap-2 text-sm"><span>{zone.onlineSeats} available of {zone.totalSeats} seats</span><span>{zone.fromHourlyRateMinor === null ? "No seats listed" : `${money(zone.fromHourlyRateMinor)} / hr`}</span></div><Link href={`/gamingzone/${zone.slug}`} className="mt-5 inline-flex w-full justify-center rounded-lg bg-primary px-4 py-2 font-medium text-primary-foreground">View seats</Link></div></article>)}</div>}
    </section>
  </main>;
}
