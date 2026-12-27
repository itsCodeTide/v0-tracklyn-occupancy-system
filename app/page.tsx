"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { motion } from "framer-motion";
import {
  Gamepad2,
  Trophy,
  Calendar,
  Coffee,
  Users,
  Star,
  ChevronRight,
  Zap,
  Shield,
  Clock,
  MapPin,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";
import { gamingZones, tournaments, events } from "@/lib/seed-data";
import { apiUrl } from "@/lib/api-client";

const stats = [
  { label: "Gaming Zones", value: "50+", icon: Gamepad2 },
  { label: "Active Gamers", value: "10K+", icon: Users },
  { label: "Tournaments", value: "200+", icon: Trophy },
  { label: "Cities", value: "15+", icon: MapPin },
];

const features = [
  {
    icon: Zap,
    title: "Real-time Occupancy",
    description: "Check live seat availability before you visit. No more waiting in lines.",
  },
  {
    icon: Shield,
    title: "Secure Booking",
    description: "Book your favorite gaming spot with confidence. 100% secure payments.",
  },
  {
    icon: Clock,
    title: "Instant Confirmation",
    description: "Get instant booking confirmation and QR code for quick check-in.",
  },
  {
    icon: Star,
    title: "Earn Rewards",
    description: "Collect points with every booking and redeem for exciting rewards.",
  },
];

const howItWorks = [
  { step: "01", title: "Browse", description: "Explore gaming zones, tournaments, and events near you" },
  { step: "02", title: "Select", description: "Choose your preferred date, time slot, and seats" },
  { step: "03", title: "Book", description: "Complete payment securely via UPI, cards, or wallets" },
  { step: "04", title: "Play", description: "Show your QR code and start gaming instantly" },
];

const testimonials = [
  {
    name: "Rahul Sharma",
    role: "Pro Gamer",
    content: "Tracklyn changed how I find gaming spots. The real-time occupancy feature is a game-changer!",
    avatar: "RS",
  },
  {
    name: "Priya Patel",
    role: "Tournament Player",
    content: "Best platform for tournament registrations. Clean UI and seamless booking experience.",
    avatar: "PP",
  },
  {
    name: "Arjun Kumar",
    role: "Casual Gamer",
    content: "Love the seat selection feature - just like booking movie tickets but for gaming!",
    avatar: "AK",
  },
];

export default function HomePage() {
  const [zoneCards, setZoneCards] = useState<typeof gamingZones>([]);
  const [zoneLoadError, setZoneLoadError] = useState("");
  const [tournamentCards, setTournamentCards] = useState<typeof tournaments>([]);
  const [eventCards, setEventCards] = useState<typeof events>([]);
  useEffect(() => {
    let active = true;
    const loadZones = async () => {
      try {
        const response = await fetch(apiUrl("/gamezones"), { cache: "no-store" });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not load game zones.");
        if (active && Array.isArray(result.gameZones)) { setZoneCards(result.gameZones); setZoneLoadError(""); }
      } catch (error) { if (active) setZoneLoadError(error instanceof Error ? error.message : "Could not load game zones."); }
    };
    void loadZones();
    return () => { active = false; };
  }, []);
  useEffect(() => {
    let active = true;
    void Promise.all([fetch("/api/tournaments", { cache: "no-store" }).then((response) => response.json()), fetch("/api/events", { cache: "no-store" }).then((response) => response.json())]).then(([tournamentResult, eventResult]) => {
      if (!active) return;
      if (Array.isArray(tournamentResult.tournaments)) setTournamentCards(tournamentResult.tournaments);
      if (Array.isArray(eventResult.events)) setEventCards(eventResult.events);
    }).catch(() => undefined);
    return () => { active = false; };
  }, []);
  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      
      {/* Hero Section */}
      <section className="relative pt-32 pb-20 lg:pt-40 lg:pb-32 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-primary/20 via-transparent to-transparent" />
        <div className="absolute top-40 left-10 h-72 w-72 rounded-full bg-primary/10 blur-3xl" />
        <div className="absolute bottom-20 right-10 h-64 w-64 rounded-full bg-accent/10 blur-3xl" />
        
        <div className="relative mx-auto max-w-7xl px-4 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
            >
              <Badge className="mb-6 bg-primary/20 text-primary border-primary/30 hover:bg-primary/30">
                <Sparkles className="mr-1 h-3 w-3" />
                Now in 15+ cities across India
              </Badge>
              
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold leading-tight mb-6">
                Book Gaming Zones{" "}
                <span className="text-gradient">Like Never Before</span>
              </h1>
              
              <p className="text-lg text-muted-foreground mb-8 max-w-xl">
                Real-time occupancy tracking, instant seat booking, tournaments, events, and more. 
                Your ultimate gaming destination awaits.
              </p>
              
              <div className="flex flex-col sm:flex-row gap-4">
                <Link href="/gamingzone">
                  <Button size="lg" className="glow w-full sm:w-auto">
                    Explore Gaming Zones
                    <ChevronRight className="ml-2 h-4 w-4" />
                  </Button>
                </Link>
                <Link href="/tournaments">
                  <Button size="lg" variant="outline" className="w-full sm:w-auto">
                    View Tournaments
                  </Button>
                </Link>
              </div>
              
              {/* Stats */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 mt-12 pt-8 border-t border-border">
                {stats.map((stat) => (
                  <div key={stat.label} className="text-center sm:text-left">
                    <p className="text-2xl lg:text-3xl font-bold text-gradient">{stat.value}</p>
                    <p className="text-sm text-muted-foreground">{stat.label}</p>
                  </div>
                ))}
              </div>
            </motion.div>
            
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="relative hidden lg:block"
            >
              <div className="relative rounded-2xl overflow-hidden border border-border">
                <Image
                  src="https://images.unsplash.com/photo-1542751371-adc38448a05e?w=800"
                  alt="Gaming Zone"
                  width={600}
                  height={400}
                  className="w-full h-auto object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-background/80 to-transparent" />
                <div className="absolute bottom-4 left-4 right-4 glass rounded-xl p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-semibold">Cyber Arena Pro</p>
                      <p className="text-sm text-muted-foreground">28/40 seats available</p>
                    </div>
                    <Badge variant="secondary" className="bg-primary/20 text-primary">
                      Live
                    </Badge>
                  </div>
                </div>
              </div>
              
              {/* Floating Cards */}
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.6, delay: 0.4 }}
                className="absolute -right-4 top-20 glass rounded-xl p-4 shadow-xl"
              >
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-primary/20 flex items-center justify-center">
                    <Trophy className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">Tournament Live</p>
                    <p className="text-xs text-muted-foreground">Valorant Series</p>
                  </div>
                </div>
              </motion.div>
              
              <motion.div
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.6, delay: 0.5 }}
                className="absolute -left-4 bottom-32 glass rounded-xl p-4 shadow-xl"
              >
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-accent/20 flex items-center justify-center">
                    <Users className="h-5 w-5 text-accent" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">10,000+</p>
                    <p className="text-xs text-muted-foreground">Happy Gamers</p>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Featured Gaming Zones */}
      <section className="py-20 bg-card/50">
        <div className="mx-auto max-w-7xl px-4 lg:px-8">
          <div className="flex items-center justify-between mb-10">
            <div>
              <h2 className="text-3xl font-bold">Featured Gaming Zones</h2>
              <p className="text-muted-foreground mt-2">Top-rated zones near you</p>
            </div>
            <Link href="/gamingzone">
              <Button variant="ghost">
                View all <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
          </div>
          
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {zoneCards.slice(0, 3).map((zone, index) => (
              <motion.div
                key={zone.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
                viewport={{ once: true }}
              >
                <Link href={`/gamingzone/${zone.slug}`}>
                  <div className="group rounded-2xl border border-border bg-card overflow-hidden hover:border-primary/50 transition-all">
                    <div className="relative h-48 overflow-hidden">
                      {zone.imageUrls[0] ? <Image src={zone.imageUrls[0]} alt={zone.title} fill className="object-cover transition-transform group-hover:scale-105" /> : <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-primary/30 via-card to-background"><Gamepad2 aria-hidden="true" className="h-16 w-16 text-primary/70" /></div>}
                      <div className="absolute top-4 right-4">
                        <Badge
                          className={
                            zone.occupancyStatus === "available"
                              ? "bg-green-500/20 text-green-400 border-green-500/30"
                              : zone.occupancyStatus === "almost-full"
                              ? "bg-yellow-500/20 text-yellow-400 border-yellow-500/30"
                              : "bg-red-500/20 text-red-400 border-red-500/30"
                          }
                        >
                          {zone.occupancyStatus === "available"
                            ? "Available"
                            : zone.occupancyStatus === "almost-full"
                            ? "Almost Full"
                            : "Full"}
                        </Badge>
                      </div>
                    </div>
                    <div className="p-5">
                      <h3 className="font-semibold text-lg group-hover:text-primary transition-colors">
                        {zone.title}
                      </h3>
                      <p className="text-sm text-muted-foreground mt-1 flex items-center gap-1">
                        <MapPin className="h-3 w-3" />
                        {zone.location}
                      </p>
                      <div className="flex items-center justify-between mt-4">
                        <div className="flex items-center gap-1">
                          <Star className="h-4 w-4 fill-primary text-primary" />
                          <span className="text-sm font-medium">{zone.rating}</span>
                          <span className="text-xs text-muted-foreground">
                            ({zone.reviewCount})
                          </span>
                        </div>
                        <p className="font-semibold">
                          ₹{zone.priceInr}
                          <span className="text-sm text-muted-foreground font-normal">/hr</span>
                        </p>
                      </div>
                    </div>
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>
          {zoneCards.length === 0 && <p role="status" className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">{zoneLoadError || "Loading game zones…"}</p>}
        </div>
      </section>

      {/* Features */}
      <section className="py-20">
        <div className="mx-auto max-w-7xl px-4 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold">Why Choose Tracklyn?</h2>
            <p className="text-muted-foreground mt-2 max-w-2xl mx-auto">
              We make gaming zone bookings simple, fast, and reliable
            </p>
          </div>
          
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {features.map((feature, index) => (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
                viewport={{ once: true }}
                className="rounded-2xl border border-border bg-card p-6 hover:border-primary/50 transition-colors"
              >
                <div className="h-12 w-12 rounded-xl bg-primary/20 flex items-center justify-center mb-4">
                  <feature.icon className="h-6 w-6 text-primary" />
                </div>
                <h3 className="font-semibold text-lg mb-2">{feature.title}</h3>
                <p className="text-sm text-muted-foreground">{feature.description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Tournaments */}
      <section className="py-20 bg-card/50">
        <div className="mx-auto max-w-7xl px-4 lg:px-8">
          <div className="flex items-center justify-between mb-10">
            <div>
              <h2 className="text-3xl font-bold">Upcoming Tournaments</h2>
              <p className="text-muted-foreground mt-2">Compete and win big prizes</p>
            </div>
            <Link href="/tournaments">
              <Button variant="ghost">
                View all <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
          </div>
          
          <div className="grid sm:grid-cols-2 gap-6">
            {tournamentCards.filter(t => t.isFeatured).slice(0, 2).map((tournament, index) => (
              <motion.div
                key={tournament.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
                viewport={{ once: true }}
              >
                <Link href={`/tournaments/${tournament.slug}`}>
                  <div className="group rounded-2xl border border-border bg-card overflow-hidden hover:border-primary/50 transition-all">
                    <div className="relative h-56 overflow-hidden">
                      <Image
                        src={tournament.imageUrl}
                        alt={tournament.title}
                        fill
                        className="object-cover transition-transform group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-background/90 to-transparent" />
                      <div className="absolute bottom-4 left-4 right-4">
                        <Badge className="mb-2 bg-primary/20 text-primary border-primary/30">
                          {tournament.gameType}
                        </Badge>
                        <h3 className="font-bold text-xl">{tournament.title}</h3>
                      </div>
                    </div>
                    <div className="p-5">
                      <div className="grid grid-cols-3 gap-4 text-center">
                        <div>
                          <p className="text-lg font-bold text-gradient">
                            ₹{(tournament.prizePoolInr / 100000).toFixed(1)}L
                          </p>
                          <p className="text-xs text-muted-foreground">Prize Pool</p>
                        </div>
                        <div>
                          <p className="text-lg font-bold">
                            {tournament.availableSlots}/{tournament.totalSlots}
                          </p>
                          <p className="text-xs text-muted-foreground">Slots Left</p>
                        </div>
                        <div>
                          <p className="text-lg font-bold">₹{tournament.entryFeeInr}</p>
                          <p className="text-xs text-muted-foreground">Entry Fee</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-20">
        <div className="mx-auto max-w-7xl px-4 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold">How Tracklyn Works</h2>
            <p className="text-muted-foreground mt-2">Book your gaming session in 4 simple steps</p>
          </div>
          
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {howItWorks.map((item, index) => (
              <motion.div
                key={item.step}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
                viewport={{ once: true }}
                className="relative text-center"
              >
                <div className="text-6xl font-bold text-gradient opacity-20 mb-4">
                  {item.step}
                </div>
                <h3 className="font-semibold text-lg mb-2">{item.title}</h3>
                <p className="text-sm text-muted-foreground">{item.description}</p>
                {index < howItWorks.length - 1 && (
                  <div className="hidden lg:block absolute top-8 left-[60%] w-[80%] border-t border-dashed border-border" />
                )}
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Events */}
      <section className="py-20 bg-card/50">
        <div className="mx-auto max-w-7xl px-4 lg:px-8">
          <div className="flex items-center justify-between mb-10">
            <div>
              <h2 className="text-3xl font-bold">Upcoming Events</h2>
              <p className="text-muted-foreground mt-2">Meet fellow gamers and have fun</p>
            </div>
            <Link href="/events">
              <Button variant="ghost">
                View all <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
          </div>
          
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {eventCards.filter(e => e.isFeatured).slice(0, 3).map((event, index) => (
              <motion.div
                key={event.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
                viewport={{ once: true }}
              >
                <Link href={`/events/${event.slug}`}>
                  <div className="group rounded-2xl border border-border bg-card overflow-hidden hover:border-primary/50 transition-all">
                    <div className="relative h-40 overflow-hidden">
                      <Image
                        src={event.imageUrl}
                        alt={event.title}
                        fill
                        className="object-cover transition-transform group-hover:scale-105"
                      />
                      <div className="absolute top-4 left-4">
                        <Badge variant="secondary">{event.category}</Badge>
                      </div>
                    </div>
                    <div className="p-5">
                      <h3 className="font-semibold group-hover:text-primary transition-colors">
                        {event.title}
                      </h3>
                      <div className="flex items-center gap-4 mt-3 text-sm text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {new Date(event.date).toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "short",
                          })}
                        </span>
                        <span className="flex items-center gap-1">
                          <MapPin className="h-3 w-3" />
                          {event.location.split(",")[0]}
                        </span>
                      </div>
                      <div className="flex items-center justify-between mt-4">
                        <p className="font-semibold">₹{event.priceInr}</p>
                        <span className="text-sm text-muted-foreground">
                          {event.availableSeats} seats left
                        </span>
                      </div>
                    </div>
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="py-20">
        <div className="mx-auto max-w-7xl px-4 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold">What Gamers Say</h2>
            <p className="text-muted-foreground mt-2">Trusted by thousands of gamers</p>
          </div>
          
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {testimonials.map((testimonial, index) => (
              <motion.div
                key={testimonial.name}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
                viewport={{ once: true }}
                className="rounded-2xl border border-border bg-card p-6"
              >
                <div className="flex items-center gap-1 mb-4">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="h-4 w-4 fill-primary text-primary" />
                  ))}
                </div>
                <p className="text-muted-foreground mb-6">{testimonial.content}</p>
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-primary/20 flex items-center justify-center text-sm font-semibold text-primary">
                    {testimonial.avatar}
                  </div>
                  <div>
                    <p className="font-medium">{testimonial.name}</p>
                    <p className="text-sm text-muted-foreground">{testimonial.role}</p>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 bg-gradient-gaming relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-primary/20 via-transparent to-transparent" />
        <div className="relative mx-auto max-w-4xl px-4 lg:px-8 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            viewport={{ once: true }}
          >
            <h2 className="text-3xl lg:text-4xl font-bold mb-4">
              Ready to Level Up Your Gaming?
            </h2>
            <p className="text-muted-foreground mb-8 max-w-2xl mx-auto">
              Join thousands of gamers who book their sessions through Tracklyn. 
              Start exploring gaming zones near you today!
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link href="/signup">
                <Button size="lg" className="glow w-full sm:w-auto">
                  Get Started Free
                  <ChevronRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
              <Link href="/about">
                <Button size="lg" variant="outline" className="w-full sm:w-auto">
                  Learn More
                </Button>
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
