"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Coffee, MapPin, Star, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { fetchPublishedVenues, mapVenueToGamingZone } from "@/lib/catalog-api";
import type { GamingZone } from "@/lib/types";

export default function CafesDirectoryPage() {
  const [cafes, setCafes] = useState<GamingZone[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const raw = await fetchPublishedVenues("GAMING_CAFE");
      setCafes(raw.map(mapVenueToGamingZone));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  return (
    <div className="min-h-screen pb-20">
      <div className="bg-gradient-gaming py-12 lg:py-16 border-b border-border">
        <div className="mx-auto max-w-7xl px-4 lg:px-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl lg:text-4xl font-bold flex items-center gap-3"><Coffee className="h-8 w-8 text-accent" /> Gaming Cafes</h1>
            <p className="text-muted-foreground mt-2 max-w-2xl">Explore esports cafes with PC specs, console lounges, food & drinks, and seat booking.</p>
          </div>
          <Link href="/cafe"><Button variant="outline">View Food & Drinks Menu</Button></Link>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 lg:px-8 py-10">
        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">{[1, 2, 3].map((i) => <div key={i} className="h-72 animate-pulse rounded-2xl bg-card border border-border" />)}</div>
        ) : cafes.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card p-12 text-center text-sm text-muted-foreground">
            No gaming cafes published yet. Add gaming cafes in the Admin Console.
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {cafes.map((cafe) => (
              <Link key={cafe.id} href={`/cafes/${cafe.slug}`} className="group rounded-2xl border border-border bg-card overflow-hidden hover:border-accent/50 transition-all">
                <div className="relative h-48"><Image src={cafe.imageUrls[0]} alt={cafe.title} fill className="object-cover" /></div>
                <div className="p-5">
                  <h2 className="font-semibold text-lg group-hover:text-accent">{cafe.title}</h2>
                  <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1"><MapPin className="h-3.5 w-3.5" />{cafe.location}</p>
                  <div className="flex items-center justify-between mt-4 pt-3 border-t border-border/50 text-sm">
                    <span className="flex items-center gap-2"><Star className="h-4 w-4 fill-primary text-primary" />{cafe.rating > 0 ? cafe.rating.toFixed(1) : "New"} <Users className="h-3.5 w-3.5 text-muted-foreground ml-1" />{cafe.availableSeats}</span>
                    <span className="font-semibold">₹{cafe.priceInr}/hr</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

