"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { Clock, Gamepad2, MapPin, Search, SlidersHorizontal, Star, Users, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiUrl } from "@/lib/api-client";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
type GamingZone = { id: string; title: string; slug: string; description: string; imageUrls: string[]; gameName: string; priceInr: number; totalSeats: number; availableSeats: number; occupancyStatus: "available" | "almost-full" | "full"; location: string; amenities: string[]; rating: number; reviewCount: number; isFeatured: boolean; createdAt: string };

export default function GamingZonePage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedLocation, setSelectedLocation] = useState("All Locations");
  const [sortBy, setSortBy] = useState("featured");
  const [showAvailableOnly, setShowAvailableOnly] = useState(false);
  const [gamingZones, setGamingZones] = useState<GamingZone[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const response = await fetch(apiUrl("/gamezones"), { cache: "no-store" });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not load game zones.");
        if (active) { setGamingZones(result.gameZones); setLoadError(""); }
      } catch (error) { if (active) setLoadError(error instanceof Error ? error.message : "Could not load game zones."); }
      finally { if (active) setLoading(false); }
    };
    void load();
    const interval = window.setInterval(() => void load(), 15000);
    window.addEventListener("focus", load);
    return () => { active = false; window.clearInterval(interval); window.removeEventListener("focus", load); };
  }, []);
  const locations = useMemo(() => ["All Locations", ...new Set(gamingZones.map((zone) => zone.location).filter(Boolean))], [gamingZones]);

  const filteredZones = useMemo(() => {
    let zones = [...gamingZones];

    if (searchQuery) {
      zones = zones.filter(
        (zone) =>
          zone.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          zone.gameName.toLowerCase().includes(searchQuery.toLowerCase()) ||
          zone.location.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    if (selectedLocation !== "All Locations") {
      zones = zones.filter((zone) =>
        zone.location.toLowerCase().includes(selectedLocation.toLowerCase())
      );
    }

    if (showAvailableOnly) {
      zones = zones.filter((zone) => zone.occupancyStatus !== "full");
    }

    switch (sortBy) {
      case "price-low":
        zones.sort((a, b) => a.priceInr - b.priceInr);
        break;
      case "price-high":
        zones.sort((a, b) => b.priceInr - a.priceInr);
        break;
      case "rating":
        zones.sort((a, b) => b.rating - a.rating);
        break;
      case "availability":
        zones.sort((a, b) => b.availableSeats - a.availableSeats);
        break;
      default:
        zones.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }

    return zones;
  }, [searchQuery, selectedLocation, sortBy, showAvailableOnly]);

  return (
    <div className="min-h-screen pb-20">
      <div className="bg-gradient-gaming py-12 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 lg:px-8">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <h1 className="mb-4 text-3xl font-bold lg:text-4xl">Gaming Zones</h1>
            <p className="max-w-2xl text-muted-foreground">
              Discover and book premium gaming zones near you. Real-time occupancy tracking,
              instant booking, and seamless check-in experience.
            </p>
          </motion.div>
        </div>
      </div>

      <div className="sticky top-[73px] z-30 border-b border-border bg-background/95 backdrop-blur-sm">
        <div className="mx-auto max-w-7xl px-4 py-4 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-4 lg:flex-row lg:items-center">
            <div className="relative w-full lg:w-80">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search zones, games, locations..."
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                className="pl-10"
              />
            </div>

            <div className="flex w-full flex-wrap items-center gap-3 lg:w-auto">
              <Select value={locations.includes(selectedLocation) ? selectedLocation : "All Locations"} onValueChange={setSelectedLocation}>
                <SelectTrigger className="w-[160px]">
                  <MapPin className="mr-2 h-4 w-4" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {locations.map((location) => (
                    <SelectItem key={location} value={location}>
                      {location}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={sortBy} onValueChange={setSortBy}>
                <SelectTrigger className="w-[150px]">
                  <SlidersHorizontal className="mr-2 h-4 w-4" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="featured">Featured</SelectItem>
                  <SelectItem value="rating">Top Rated</SelectItem>
                  <SelectItem value="price-low">Price: Low to High</SelectItem>
                  <SelectItem value="price-high">Price: High to Low</SelectItem>
                  <SelectItem value="availability">Most Available</SelectItem>
                </SelectContent>
              </Select>

              <Button
                variant={showAvailableOnly ? "default" : "outline"}
                size="sm"
                onClick={() => setShowAvailableOnly((value) => !value)}
                className="whitespace-nowrap"
              >
                {showAvailableOnly && <X className="mr-1 h-3 w-3" />}
                Available Only
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-8 lg:px-8">
        <div className="mb-6 flex items-center justify-between">
          <p className="text-muted-foreground">
            Showing{" "}
            <span className="font-medium text-foreground">{filteredZones.length}</span> gaming zones
          </p>
        </div>

        {loadError && <div role="alert" className="mb-5 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">{loadError}</div>}
        {loading ? <div className="py-20 text-center text-muted-foreground">Loading published game zones…</div> : filteredZones.length === 0 ? (
          <div className="py-20 text-center">
            <div className="mx-auto mb-4 flex h-24 w-24 items-center justify-center rounded-full bg-muted">
              <Search className="h-10 w-10 text-muted-foreground" />
            </div>
            <h3 className="mb-2 text-lg font-semibold">No gaming zones found</h3>
            <p className="text-muted-foreground">New game zones appear here after an admin registers and publishes them.</p>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredZones.map((zone, index) => {
              const overlayClass =
                zone.occupancyStatus === "available"
                  ? "bg-[radial-gradient(circle_at_top_right,rgba(72,255,165,0.28),transparent_35%),linear-gradient(160deg,rgba(5,8,12,0.12),rgba(5,8,12,0.88))]"
                  : zone.occupancyStatus === "almost-full"
                    ? "bg-[radial-gradient(circle_at_top_right,rgba(255,206,84,0.24),transparent_35%),linear-gradient(160deg,rgba(5,8,12,0.12),rgba(5,8,12,0.88))]"
                    : "bg-[radial-gradient(circle_at_top_right,rgba(255,99,99,0.22),transparent_35%),linear-gradient(160deg,rgba(5,8,12,0.12),rgba(5,8,12,0.88))]";

              return (
                <motion.div
                  key={zone.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, delay: index * 0.05 }}
                >
                  <Link href={`/gamingzone/${zone.slug}`}>
                    <div
                      className={`group relative min-h-[420px] overflow-hidden rounded-2xl border transition-all ${
                        "border-border hover:border-primary/50 hover:shadow-[0_20px_60px_rgba(0,0,0,0.28)]"
                      }`}
                    >
                      {zone.imageUrls[0] ? <Image src={zone.imageUrls[0]} alt={zone.title} fill unoptimized sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw" priority={index < 3} className="object-cover transition-transform duration-500 group-hover:scale-105" /> : <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-primary/30 via-card to-background"><Gamepad2 aria-hidden="true" className="h-16 w-16 text-primary/70" /></div>}
                      <div className={`absolute inset-0 ${overlayClass}`} />

                      <div className="absolute left-4 top-4 flex flex-col gap-2">
                        {zone.isFeatured && (
                          <Badge className="bg-primary/90 text-primary-foreground">Featured</Badge>
                        )}
                      </div>

                      <div className="absolute right-4 top-4">
                        <Badge
                          className={
                            zone.occupancyStatus === "available"
                              ? "bg-green-500/90 text-white"
                              : zone.occupancyStatus === "almost-full"
                                ? "bg-yellow-500/90 text-black"
                                : "bg-red-500/90 text-white"
                          }
                        >
                          <Users className="mr-1 h-3 w-3" />
                          {zone.availableSeats}/{zone.totalSeats}
                        </Badge>
                      </div>

                      <div className="absolute inset-x-0 bottom-0 p-5">
                        <div className="rounded-2xl border border-white/10 bg-black/35 p-5 backdrop-blur-md">
                          <h3 className="text-lg font-semibold text-white transition-colors group-hover:text-primary">
                            {zone.title}
                          </h3>
                          <p className="mt-1 flex items-center gap-1 text-sm text-white/80">
                            <MapPin className="h-3 w-3" />
                            {zone.location}
                          </p>
                          <p className="mt-2 line-clamp-2 text-sm text-white/75">{zone.description}</p>
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {zone.amenities.slice(0, 3).map((amenity) => (
                              <Badge
                                key={amenity}
                                variant="secondary"
                                className="border border-white/10 bg-white/10 text-xs text-white"
                              >
                                {amenity}
                              </Badge>
                            ))}
                          </div>
                          <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-4">
                            <div className="flex items-center gap-2">
                              <div className="flex items-center gap-1">
                                <Star className="h-4 w-4 fill-primary text-primary" />
                                <span className="text-sm font-medium text-white">{zone.rating}</span>
                              </div>
                              <span className="text-xs text-white/70">({zone.reviewCount} reviews)</span>
                            </div>
                            <div className="text-right">
                              <p className="text-lg font-bold text-white">{`\u20B9${zone.priceInr}`}</p>
                              <p className="flex items-center justify-end gap-1 text-xs text-white/70">
                                <Clock className="h-3 w-3" />
                                per hour
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </Link>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
