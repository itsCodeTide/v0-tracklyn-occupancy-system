"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { MapPin, Search, Star, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { fetchPublishedVenues, mapVenueToGamingZone } from "@/lib/catalog-api";
import { useSupabaseRealtime } from "@/lib/use-realtime";
import type { GamingZone } from "@/lib/types";

export default function GamingZonePage() {
  const [zones, setZones] = useState<GamingZone[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCity, setSelectedCity] = useState("All Cities");
  const [sortBy, setSortBy] = useState("featured");
  const [showAvailableOnly, setShowAvailableOnly] = useState(false);

  const load = useCallback(async () => {
    try {
      const raw = await fetchPublishedVenues("GAMEZONE");
      setZones(raw.map(mapVenueToGamingZone));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useSupabaseRealtime(["venues", "occupancy_snapshots"], () => {
    void load();
  }, "gamezones-list-rt");

  const cities = useMemo(() => {
    const set = new Set<string>();
    zones.forEach((z) => {
      const city = z.location.split(",").pop()?.trim();
      if (city) set.add(city);
    });
    return ["All Cities", ...Array.from(set).sort()];
  }, [zones]);

  const filteredZones = useMemo(() => {
    let list = [...zones];
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (z) =>
          z.title.toLowerCase().includes(q) ||
          z.gameName.toLowerCase().includes(q) ||
          z.location.toLowerCase().includes(q)
      );
    }
    if (selectedCity !== "All Cities") {
      list = list.filter((z) => z.location.toLowerCase().includes(selectedCity.toLowerCase()));
    }
    if (showAvailableOnly) {
      list = list.filter((z) => z.occupancyStatus !== "full");
    }
    switch (sortBy) {
      case "price-low":
        list.sort((a, b) => a.priceInr - b.priceInr);
        break;
      case "price-high":
        list.sort((a, b) => b.priceInr - a.priceInr);
        break;
      case "rating":
        list.sort((a, b) => b.rating - a.rating);
        break;
      case "availability":
        list.sort((a, b) => b.availableSeats - a.availableSeats);
        break;
      default:
        list.sort((a, b) => (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0));
    }
    return list;
  }, [zones, searchQuery, selectedCity, showAvailableOnly, sortBy]);

  return (
    <div className="min-h-screen pb-20">
      <div className="bg-gradient-gaming py-12 lg:py-16 border-b border-border">
        <div className="mx-auto max-w-7xl px-4 lg:px-8">
          <h1 className="text-3xl lg:text-4xl font-bold mb-2">Gaming Zones</h1>
          <p className="text-muted-foreground max-w-2xl">
            Browse verified PC arenas, console lounges, VR hubs, and racing sims with live seat availability.
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 lg:px-8 py-8 space-y-6">
        <div className="flex flex-wrap gap-3 items-center">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search venue, game, or city..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
          <Select value={selectedCity} onValueChange={setSelectedCity}>
            <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              {cities.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={sortBy} onValueChange={setSortBy}>
            <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="featured">Featured</SelectItem>
              <SelectItem value="price-low">Price: Low to High</SelectItem>
              <SelectItem value="price-high">Price: High to Low</SelectItem>
              <SelectItem value="rating">Highest Rated</SelectItem>
              <SelectItem value="availability">Most Available</SelectItem>
            </SelectContent>
          </Select>
          <Button
            variant={showAvailableOnly ? "default" : "outline"}
            onClick={() => setShowAvailableOnly((v) => !v)}
          >
            Available Now
          </Button>
        </div>

        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => <div key={i} className="h-80 animate-pulse rounded-2xl border border-border bg-card" />)}
          </div>
        ) : filteredZones.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card p-12 text-center">
            <p className="font-semibold">No gaming zones match your search.</p>
            <p className="text-sm text-muted-foreground mt-1">
              {zones.length === 0
                ? "Publish a gamezone in the Admin Console to list it here."
                : "Try clearing filters or searching another city."}
            </p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredZones.map((zone) => (
              <Link key={zone.id} href={`/gamingzone/${zone.slug}`}>
                <div className="group rounded-2xl border border-border bg-card overflow-hidden hover:border-primary/50 transition-all h-full flex flex-col">
                  <div className="relative h-48 overflow-hidden">
                    <Image src={zone.imageUrls[0]} alt={zone.title} fill className="object-cover transition-transform group-hover:scale-105" />
                    <div className="absolute top-3 right-3">
                      <Badge className={zone.occupancyStatus === "available" ? "bg-green-500/20 text-green-400" : zone.occupancyStatus === "almost-full" ? "bg-yellow-500/20 text-yellow-400" : "bg-red-500/20 text-red-400"}>
                        {zone.occupancyStatus === "available" ? "Available" : zone.occupancyStatus === "almost-full" ? "Almost Full" : "Full"}
                      </Badge>
                    </div>
                  </div>
                  <div className="p-5 flex flex-col flex-1">
                    <h3 className="font-semibold text-lg group-hover:text-primary transition-colors">{zone.title}</h3>
                    <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{zone.location}</p>
                    <p className="text-xs text-muted-foreground mt-2 line-clamp-1">{zone.gameName}</p>
                    <div className="mt-auto pt-4 flex items-center justify-between border-t border-border/50">
                      <span className="flex items-center gap-1 text-sm">
                        <Star className="h-4 w-4 fill-primary text-primary" />
                        {zone.rating > 0 ? zone.rating.toFixed(1) : "New"}
                        <span className="text-xs text-muted-foreground ml-2 flex items-center gap-1">
                          <Users className="h-3 w-3" /> {zone.availableSeats}/{zone.totalSeats}
                        </span>
                      </span>
                      <p className="font-semibold">₹{zone.priceInr}<span className="text-xs text-muted-foreground font-normal">/hr</span></p>
                    </div>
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
