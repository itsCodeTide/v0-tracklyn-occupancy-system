"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Calendar,
  ChevronRight,
  Clock,
  Coffee,
  Gamepad2,
  MapPin,
  Search,
  Shield,
  Sparkles,
  Star,
  Trophy,
  Users,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";
import {
  fetchPublishedEvents,
  fetchPublishedTournaments,
  fetchPublishedVenues,
  mapLiveEvent,
  mapLiveTournament,
  mapVenueToGamingZone,
} from "@/lib/catalog-api";
import { useSupabaseRealtime } from "@/lib/use-realtime";
import type { Event, GamingZone, Tournament } from "@/lib/types";

const features = [
  {
    icon: Zap,
    title: "Real-time Occupancy",
    description: "Check seat availability and live venue capacity before you visit.",
  },
  {
    icon: Shield,
    title: "Concurrency-Safe Booking",
    description: "Database-backed seat holds prevent double bookings automatically.",
  },
  {
    icon: Clock,
    title: "Instant Confirmation",
    description: "Receive booking references and status updates in real time.",
  },
  {
    icon: Star,
    title: "Verified Community",
    description: "Reviews from completed bookings and admin-verified venues.",
  },
];

export default function HomePage() {
  const router = useRouter();
  const [searchTerm, setSearchTerm] = useState("");
  const [zones, setZones] = useState<GamingZone[]>([]);
  const [cafes, setCafes] = useState<GamingZone[]>([]);
  const [events, setEvents] = useState<Event[]>([]);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [loading, setLoading] = useState(true);

  const loadCatalog = useCallback(async () => {
    try {
      const [rawZones, rawCafes, rawEvents, rawTournaments] = await Promise.all([
        fetchPublishedVenues("GAMEZONE"),
        fetchPublishedVenues("GAMING_CAFE"),
        fetchPublishedEvents(),
        fetchPublishedTournaments(),
      ]);
      setZones(rawZones.map(mapVenueToGamingZone));
      setCafes(rawCafes.map(mapVenueToGamingZone));
      setEvents(rawEvents.map(mapLiveEvent));
      setTournaments(rawTournaments.map(mapLiveTournament));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  useSupabaseRealtime(["venues", "events", "tournaments"], () => {
    void loadCatalog();
  }, "home-catalog-rt");

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchTerm.trim();
    router.push(q ? `/search?q=${encodeURIComponent(q)}` : "/explore");
  };

  const featuredZones = zones.slice(0, 3);
  const featuredCafes = cafes.slice(0, 3);
  const upcomingEvents = events.slice(0, 3);
  const upcomingTournaments = tournaments.slice(0, 2);

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      {/* Hero Section */}
      <section className="relative pt-32 pb-20 lg:pt-40 lg:pb-28 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-primary/20 via-transparent to-transparent" />
        <div className="absolute top-40 left-10 h-72 w-72 rounded-full bg-primary/10 blur-3xl" />
        <div className="absolute bottom-20 right-10 h-64 w-64 rounded-full bg-accent/10 blur-3xl" />

        <div className="relative mx-auto max-w-7xl px-4 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
            >
              <Badge className="mb-6 bg-primary/20 text-primary border-primary/30 hover:bg-primary/30">
                <Sparkles className="mr-1 h-3 w-3" />
                Live Gaming & Entertainment Marketplace
              </Badge>

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold leading-tight mb-6">
                Discover & Book{" "}
                <span className="text-gradient">Gaming Venues</span>
              </h1>

              <p className="text-lg text-muted-foreground mb-6 max-w-xl">
                Explore verified gaming zones, gaming cafes, esports tournaments, and live community events with real-time availability.
              </p>

              {/* Live Marketplace Search */}
              <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-3 mb-8 max-w-xl">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search gaming zones, cafes, cities, events..."
                    className="pl-10 h-12 bg-card"
                  />
                </div>
                <Button type="submit" size="lg" className="h-12 glow px-6">
                  Search
                </Button>
              </form>

              <div className="flex flex-wrap gap-3">
                <Link href="/explore">
                  <Button size="lg" variant="outline">
                    Explore All <ChevronRight className="ml-2 h-4 w-4" />
                  </Button>
                </Link>
                <Link href="/tournaments">
                  <Button size="lg" variant="ghost">
                    Upcoming Tournaments
                  </Button>
                </Link>
              </div>

              {/* Real Live Counts */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 mt-10 pt-8 border-t border-border">
                <div>
                  <p className="text-2xl font-bold text-gradient">{zones.length}</p>
                  <p className="text-xs text-muted-foreground">Gamezones</p>
                </div>
                <div>
                  <p className="text-2xl font-bold text-gradient">{cafes.length}</p>
                  <p className="text-xs text-muted-foreground">Gaming Cafes</p>
                </div>
                <div>
                  <p className="text-2xl font-bold text-gradient">{tournaments.length}</p>
                  <p className="text-xs text-muted-foreground">Tournaments</p>
                </div>
                <div>
                  <p className="text-2xl font-bold text-gradient">{events.length}</p>
                  <p className="text-xs text-muted-foreground">Events</p>
                </div>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, delay: 0.15 }}
              className="relative hidden lg:block"
            >
              <div className="relative rounded-2xl overflow-hidden border border-border">
                <Image
                  src={featuredZones[0]?.imageUrls[0] || "https://images.unsplash.com/photo-1542751371-adc38448a05e?w=1200"}
                  alt={featuredZones[0]?.title || "Tracklyn Arena"}
                  width={640}
                  height={420}
                  className="w-full h-[380px] object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-background/90 via-background/20 to-transparent" />
                <div className="absolute bottom-4 left-4 right-4 glass rounded-xl p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-semibold">{featuredZones[0]?.title || "Live Marketplace Ready"}</p>
                      <p className="text-sm text-muted-foreground">
                        {featuredZones[0]
                          ? `${featuredZones[0].availableSeats}/${featuredZones[0].totalSeats} seats open · ${featuredZones[0].location}`
                          : "Publish venues in the Admin Console to feature them here."}
                      </p>
                    </div>
                    <Badge className="bg-primary/20 text-primary border-primary/30">Live</Badge>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Featured Gamezones */}
      <section className="py-16 bg-card/40">
        <div className="mx-auto max-w-7xl px-4 lg:px-8">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold flex items-center gap-2">
                <Gamepad2 className="h-6 w-6 text-primary" /> Featured Gaming Zones
              </h2>
              <p className="text-muted-foreground mt-1 text-sm">Published directly from our database</p>
            </div>
            <Link href="/gamingzone"><Button variant="ghost">View all <ArrowRight className="ml-2 h-4 w-4" /></Button></Link>
          </div>

          {loading ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((i) => <div key={i} className="h-72 animate-pulse rounded-2xl border border-border bg-card" />)}
            </div>
          ) : featuredZones.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center">
              <p className="font-medium">No published gaming zones yet.</p>
              <p className="text-sm text-muted-foreground mt-1">Sign in to the Admin Console to create and publish your first gamezone.</p>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {featuredZones.map((zone) => (
                <Link key={zone.id} href={`/gamingzone/${zone.slug}`}>
                  <div className="group rounded-2xl border border-border bg-card overflow-hidden hover:border-primary/50 transition-all h-full">
                    <div className="relative h-48 overflow-hidden">
                      <Image src={zone.imageUrls[0]} alt={zone.title} fill className="object-cover transition-transform group-hover:scale-105" />
                      <div className="absolute top-3 right-3">
                        <Badge className={zone.occupancyStatus === "available" ? "bg-green-500/20 text-green-400" : zone.occupancyStatus === "almost-full" ? "bg-yellow-500/20 text-yellow-400" : "bg-red-500/20 text-red-400"}>
                          {zone.occupancyStatus === "available" ? "Available" : zone.occupancyStatus === "almost-full" ? "Almost Full" : "Full"}
                        </Badge>
                      </div>
                    </div>
                    <div className="p-5">
                      <h3 className="font-semibold text-lg group-hover:text-primary transition-colors">{zone.title}</h3>
                      <p className="text-sm text-muted-foreground mt-1 flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{zone.location}</p>
                      <div className="flex items-center justify-between mt-4">
                        <span className="flex items-center gap-1 text-sm"><Star className="h-4 w-4 fill-primary text-primary" />{zone.rating > 0 ? zone.rating.toFixed(1) : "New"}</span>
                        <p className="font-semibold">₹{zone.priceInr}<span className="text-xs text-muted-foreground font-normal">/hr</span></p>
                      </div>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Gaming Cafes */}
      <section className="py-16">
        <div className="mx-auto max-w-7xl px-4 lg:px-8">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold flex items-center gap-2">
                <Coffee className="h-6 w-6 text-accent" /> Popular Gaming Cafes
              </h2>
              <p className="text-muted-foreground mt-1 text-sm">High-FPS rigs paired with specialty coffee & snacks</p>
            </div>
            <Link href="/cafes"><Button variant="ghost">View all <ArrowRight className="ml-2 h-4 w-4" /></Button></Link>
          </div>
          {featuredCafes.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
              No gaming cafes published yet. Visit <Link href="/cafe" className="text-primary underline">Cafe Menu</Link> or add cafes from the Admin Console.
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {featuredCafes.map((cafe) => (
                <Link key={cafe.id} href={`/cafes/${cafe.slug}`}>
                  <div className="group rounded-2xl border border-border bg-card overflow-hidden hover:border-accent/50 transition-all">
                    <div className="relative h-44 overflow-hidden">
                      <Image src={cafe.imageUrls[0]} alt={cafe.title} fill className="object-cover transition-transform group-hover:scale-105" />
                    </div>
                    <div className="p-5">
                      <h3 className="font-semibold text-lg group-hover:text-accent transition-colors">{cafe.title}</h3>
                      <p className="text-sm text-muted-foreground mt-1 flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{cafe.location}</p>
                      <div className="flex items-center justify-between mt-4">
                        <span className="flex items-center gap-1 text-xs text-muted-foreground"><Users className="h-3.5 w-3.5" />{cafe.availableSeats} open</span>
                        <p className="font-semibold">₹{cafe.priceInr}<span className="text-xs text-muted-foreground font-normal">/hr</span></p>
                      </div>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Tournaments */}
      <section className="py-16 bg-card/40">
        <div className="mx-auto max-w-7xl px-4 lg:px-8">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold flex items-center gap-2">
                <Trophy className="h-6 w-6 text-primary" /> Upcoming Tournaments
              </h2>
              <p className="text-muted-foreground mt-1 text-sm">Compete solo or with your squad</p>
            </div>
            <Link href="/tournaments"><Button variant="ghost">View all <ArrowRight className="ml-2 h-4 w-4" /></Button></Link>
          </div>
          {upcomingTournaments.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
              No tournaments published yet.
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 gap-6">
              {upcomingTournaments.map((t) => (
                <Link key={t.id} href={`/tournaments/${t.slug}`}>
                  <div className="group rounded-2xl border border-border bg-card overflow-hidden hover:border-primary/50 transition-all">
                    <div className="relative h-52 overflow-hidden">
                      <Image src={t.imageUrl} alt={t.title} fill className="object-cover transition-transform group-hover:scale-105" />
                      <div className="absolute inset-0 bg-gradient-to-t from-background/90 to-transparent" />
                      <div className="absolute bottom-4 left-4 right-4">
                        <Badge className="mb-2 bg-primary/20 text-primary border-primary/30">{t.gameType}</Badge>
                        <h3 className="font-bold text-xl">{t.title}</h3>
                      </div>
                    </div>
                    <div className="p-5 grid grid-cols-3 gap-4 text-center">
                      <div><p className="text-lg font-bold text-gradient">₹{t.prizePoolInr.toLocaleString("en-IN")}</p><p className="text-xs text-muted-foreground">Prize Pool</p></div>
                      <div><p className="text-lg font-bold">{t.availableSlots}/{t.totalSlots}</p><p className="text-xs text-muted-foreground">Slots Left</p></div>
                      <div><p className="text-lg font-bold">₹{t.entryFeeInr}</p><p className="text-xs text-muted-foreground">Entry Fee</p></div>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Events */}
      <section className="py-16">
        <div className="mx-auto max-w-7xl px-4 lg:px-8">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold flex items-center gap-2">
                <Calendar className="h-6 w-6 text-accent" /> Upcoming Events
              </h2>
              <p className="text-muted-foreground mt-1 text-sm">LAN parties, expos, workshops, and meetups</p>
            </div>
            <Link href="/events"><Button variant="ghost">View all <ArrowRight className="ml-2 h-4 w-4" /></Button></Link>
          </div>
          {upcomingEvents.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
              No upcoming events published yet.
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {upcomingEvents.map((ev) => (
                <Link key={ev.id} href={`/events/${ev.slug}`}>
                  <div className="group rounded-2xl border border-border bg-card overflow-hidden hover:border-primary/50 transition-all">
                    <div className="relative h-40 overflow-hidden">
                      <Image src={ev.imageUrl} alt={ev.title} fill className="object-cover transition-transform group-hover:scale-105" />
                      <div className="absolute top-3 left-3"><Badge variant="secondary">{ev.category}</Badge></div>
                    </div>
                    <div className="p-5">
                      <h3 className="font-semibold group-hover:text-primary transition-colors">{ev.title}</h3>
                      <p className="text-xs text-muted-foreground mt-2 flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{ev.location}</p>
                      <div className="flex items-center justify-between mt-4">
                        <p className="font-semibold">{ev.priceInr === 0 ? "Free" : `₹${ev.priceInr}`}</p>
                        <span className="text-xs text-muted-foreground">{ev.availableSeats} spots left</span>
                      </div>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Platform Features */}
      <section className="py-16 bg-card/40">
        <div className="mx-auto max-w-7xl px-4 lg:px-8">
          <div className="text-center mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold">Built for Modern Gaming Venues</h2>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {features.map((f) => (
              <div key={f.title} className="rounded-2xl border border-border bg-card p-6">
                <div className="h-11 w-11 rounded-xl bg-primary/15 flex items-center justify-center mb-4">
                  <f.icon className="h-5 w-5 text-primary" />
                </div>
                <h3 className="font-semibold mb-1.5">{f.title}</h3>
                <p className="text-sm text-muted-foreground">{f.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
