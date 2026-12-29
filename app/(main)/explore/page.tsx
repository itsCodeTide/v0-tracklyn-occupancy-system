"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Calendar, Coffee, Gamepad2, MapPin, Star, Trophy } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  fetchPublishedEvents,
  fetchPublishedTournaments,
  fetchPublishedVenues,
  mapLiveEvent,
  mapLiveTournament,
  mapVenueToGamingZone,
} from "@/lib/catalog-api";
import type { Event, GamingZone, Tournament } from "@/lib/types";

export default function ExplorePage() {
  const [zones, setZones] = useState<GamingZone[]>([]);
  const [cafes, setCafes] = useState<GamingZone[]>([]);
  const [events, setEvents] = useState<Event[]>([]);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"all" | "gamezones" | "cafes" | "events" | "tournaments">("all");

  const load = useCallback(async () => {
    try {
      const [gz, cf, ev, tr] = await Promise.all([
        fetchPublishedVenues("GAMEZONE"),
        fetchPublishedVenues("GAMING_CAFE"),
        fetchPublishedEvents(),
        fetchPublishedTournaments(),
      ]);
      setZones(gz.map(mapVenueToGamingZone));
      setCafes(cf.map(mapVenueToGamingZone));
      setEvents(ev.map(mapLiveEvent));
      setTournaments(tr.map(mapLiveTournament));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const show = (section: typeof tab) => tab === "all" || tab === section;

  return (
    <div className="min-h-screen pb-20">
      <div className="bg-gradient-gaming py-12 border-b border-border">
        <div className="mx-auto max-w-7xl px-4 lg:px-8 space-y-4">
          <h1 className="text-3xl lg:text-4xl font-bold">Explore Tracklyn</h1>
          <p className="text-muted-foreground max-w-2xl">Everything live across gaming zones, gaming cafes, events, and esports tournaments.</p>
          <div className="flex flex-wrap gap-2">
            {(["all", "gamezones", "cafes", "events", "tournaments"] as const).map((t) => (
              <Button key={t} size="sm" variant={tab === t ? "default" : "outline"} onClick={() => setTab(t)} className="capitalize">{t}</Button>
            ))}
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 lg:px-8 py-10 space-y-12">
        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">{[1, 2, 3, 4, 5, 6].map((i) => <div key={i} className="h-64 animate-pulse rounded-2xl bg-card border border-border" />)}</div>
        ) : (
          <>
            {show("gamezones") && (
              <section className="space-y-4">
                <h2 className="text-2xl font-bold flex items-center gap-2"><Gamepad2 className="h-5 w-5 text-primary" /> Gaming Zones ({zones.length})</h2>
                {zones.length === 0 ? <p className="text-sm text-muted-foreground">No gamezones published yet.</p> : (
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {zones.map((z) => (
                      <Link key={z.id} href={`/gamingzone/${z.slug}`} className="group rounded-2xl border border-border bg-card overflow-hidden hover:border-primary/50 transition-all">
                        <div className="relative h-44"><Image src={z.imageUrls[0]} alt={z.title} fill className="object-cover" /></div>
                        <div className="p-4">
                          <p className="font-semibold group-hover:text-primary">{z.title}</p>
                          <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1"><MapPin className="h-3 w-3" />{z.location}</p>
                          <div className="flex justify-between items-center mt-3 text-sm"><span className="flex items-center gap-1"><Star className="h-3.5 w-3.5 fill-primary text-primary" />{z.rating > 0 ? z.rating.toFixed(1) : "New"}</span><span className="font-semibold">₹{z.priceInr}/hr</span></div>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </section>
            )}

            {show("cafes") && (
              <section className="space-y-4">
                <h2 className="text-2xl font-bold flex items-center gap-2"><Coffee className="h-5 w-5 text-accent" /> Gaming Cafes ({cafes.length})</h2>
                {cafes.length === 0 ? <p className="text-sm text-muted-foreground">No gaming cafes published yet.</p> : (
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {cafes.map((c) => (
                      <Link key={c.id} href={`/cafes/${c.slug}`} className="group rounded-2xl border border-border bg-card overflow-hidden hover:border-accent/50 transition-all">
                        <div className="relative h-44"><Image src={c.imageUrls[0]} alt={c.title} fill className="object-cover" /></div>
                        <div className="p-4">
                          <p className="font-semibold group-hover:text-accent">{c.title}</p>
                          <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1"><MapPin className="h-3 w-3" />{c.location}</p>
                          <p className="font-semibold text-sm mt-3">₹{c.priceInr}/hr</p>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </section>
            )}

            {show("tournaments") && (
              <section className="space-y-4">
                <h2 className="text-2xl font-bold flex items-center gap-2"><Trophy className="h-5 w-5 text-primary" /> Tournaments ({tournaments.length})</h2>
                {tournaments.length === 0 ? <p className="text-sm text-muted-foreground">No tournaments published yet.</p> : (
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {tournaments.map((t) => (
                      <Link key={t.id} href={`/tournaments/${t.slug}`} className="group rounded-2xl border border-border bg-card overflow-hidden hover:border-primary/50 transition-all">
                        <div className="relative h-44"><Image src={t.imageUrl} alt={t.title} fill className="object-cover" /></div>
                        <div className="p-4">
                          <Badge className="mb-1.5 bg-primary/20 text-primary">{t.gameType}</Badge>
                          <p className="font-semibold group-hover:text-primary">{t.title}</p>
                          <p className="text-xs text-muted-foreground mt-1">Prize ₹{t.prizePoolInr.toLocaleString("en-IN")} · {t.availableSlots} slots left</p>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </section>
            )}

            {show("events") && (
              <section className="space-y-4">
                <h2 className="text-2xl font-bold flex items-center gap-2"><Calendar className="h-5 w-5 text-accent" /> Events ({events.length})</h2>
                {events.length === 0 ? <p className="text-sm text-muted-foreground">No events published yet.</p> : (
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {events.map((e) => (
                      <Link key={e.id} href={`/events/${e.slug}`} className="group rounded-2xl border border-border bg-card overflow-hidden hover:border-primary/50 transition-all">
                        <div className="relative h-44"><Image src={e.imageUrl} alt={e.title} fill className="object-cover" /></div>
                        <div className="p-4">
                          <Badge variant="secondary" className="mb-1.5">{e.category}</Badge>
                          <p className="font-semibold group-hover:text-primary">{e.title}</p>
                          <p className="text-xs text-muted-foreground mt-1">{e.location} · {e.priceInr === 0 ? "Free" : `₹${e.priceInr}`}</p>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}

