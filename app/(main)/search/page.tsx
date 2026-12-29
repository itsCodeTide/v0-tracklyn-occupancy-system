"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Search as SearchIcon } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  fetchPublishedEvents,
  fetchPublishedTournaments,
  fetchPublishedVenues,
  type LiveEvent,
  type LiveTournament,
  type LiveVenue,
} from "@/lib/catalog-api";

function SearchResultsInner() {
  const params = useSearchParams();
  const router = useRouter();
  const initialQ = params.get("q") || "";
  const [query, setQuery] = useState(initialQ);
  const [venues, setVenues] = useState<LiveVenue[]>([]);
  const [events, setEvents] = useState<LiveEvent[]>([]);
  const [tournaments, setTournaments] = useState<LiveTournament[]>([]);
  const [loading, setLoading] = useState(true);

  const runSearch = useCallback(async (q: string) => {
    setLoading(true);
    try {
      const [v, e, t] = await Promise.all([
        fetchPublishedVenues(undefined, q || undefined),
        fetchPublishedEvents(q || undefined),
        fetchPublishedTournaments(q || undefined),
      ]);
      setVenues(v);
      setEvents(e);
      setTournaments(t);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setQuery(initialQ);
    void runSearch(initialQ);
  }, [initialQ, runSearch]);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    router.push(query.trim() ? `/search?q=${encodeURIComponent(query.trim())}` : "/search");
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 space-y-8">
      <div>
        <h1 className="text-3xl font-bold mb-4">Search Tracklyn</h1>
        <form onSubmit={onSubmit} className="flex gap-3 max-w-2xl">
          <div className="relative flex-1">
            <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search gamezones, cafes, tournaments, events, cities..." className="pl-10 h-11" />
          </div>
          <Button type="submit" className="h-11">Search</Button>
        </form>
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">Searching database...</p>
      ) : venues.length === 0 && events.length === 0 && tournaments.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
          No listings matched &ldquo;{initialQ || "your query"}&rdquo;.
        </div>
      ) : (
        <div className="space-y-8">
          {venues.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-xl font-semibold">Venues ({venues.length})</h2>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {venues.map((v) => (
                  <Link key={v.id} href={v.venue_type === "GAMING_CAFE" ? `/cafes/${v.slug}` : `/gamingzone/${v.slug}`} className="rounded-xl border border-border bg-card p-4 hover:border-primary/50">
                    <Badge variant="outline" className="mb-2">{v.venue_type}</Badge>
                    <p className="font-semibold">{v.name}</p>
                    <p className="text-xs text-muted-foreground mt-1">{v.city} · ₹{Math.round((v.base_hourly_rate_minor || 0) / 100)}/hr</p>
                  </Link>
                ))}
              </div>
            </section>
          )}
          {tournaments.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-xl font-semibold">Tournaments ({tournaments.length})</h2>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {tournaments.map((t) => (
                  <Link key={t.id} href={`/tournaments/${t.slug}`} className="rounded-xl border border-border bg-card p-4 hover:border-primary/50">
                    <Badge className="mb-2 bg-primary/20 text-primary">{t.game_type}</Badge>
                    <p className="font-semibold">{t.title}</p>
                    <p className="text-xs text-muted-foreground mt-1">{t.location || "Online"}</p>
                  </Link>
                ))}
              </div>
            </section>
          )}
          {events.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-xl font-semibold">Events ({events.length})</h2>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {events.map((e) => (
                  <Link key={e.id} href={`/events/${e.slug}`} className="rounded-xl border border-border bg-card p-4 hover:border-primary/50">
                    <Badge variant="secondary" className="mb-2">{e.category}</Badge>
                    <p className="font-semibold">{e.title}</p>
                    <p className="text-xs text-muted-foreground mt-1">{e.location}</p>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="p-12 text-sm text-muted-foreground">Loading search...</div>}>
      <SearchResultsInner />
    </Suspense>
  );
}

