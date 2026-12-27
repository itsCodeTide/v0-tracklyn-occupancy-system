"use client";

import { use, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Trophy,
  Calendar,
  Clock,
  MapPin,
  Users,
  ChevronLeft,
  Share2,
  Heart,
  CheckCircle,
  AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { tournaments } from "@/lib/seed-data";
import { useBookingStore } from "@/lib/store";
import { useAuth } from "@/lib/auth-context";
import { toast } from "sonner";
import { format } from "date-fns";

export default function TournamentDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const router = useRouter();
  const { user } = useAuth();
  const { setCurrentItem, setQuantity, setBookingDate, setBookingTime, clearSeats } = useBookingStore();

  const [tournament, setTournament] = useState<(typeof tournaments)[number] | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch(`/api/tournaments/${encodeURIComponent(slug)}`, { cache: "no-store" }).then(async (response) => {
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Tournament not found.");
      if (active) setTournament(result.tournament);
    }).catch(() => { if (active) setTournament(null); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [slug]);

  if (loading) return <main className="mx-auto max-w-6xl p-8">Loading tournament…</main>;
  if (!tournament) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-4">Tournament Not Found</h1>
          <Link href="/tournaments">
            <Button>Browse Tournaments</Button>
          </Link>
        </div>
      </div>
    );
  }

  const slotsFilledPercentage = ((tournament.totalSlots - tournament.availableSlots) / tournament.totalSlots) * 100;

  const handleRegister = () => {
    if (!user) {
      toast.error("Please sign in to register");
      router.push("/login");
      return;
    }

    setCurrentItem({
      id: tournament.slug,
      type: "tournament",
      title: tournament.title,
      image: tournament.imageUrl,
      price: tournament.entryFeeInr,
      location: tournament.location,
      subtitle: `${tournament.gameType} tournament entry`,
    });
    clearSeats();
    setBookingDate(tournament.date);
    setBookingTime(tournament.time);
    setQuantity(1);
    router.push("/checkout");
  };

  return (
    <div className="min-h-screen pb-20">
      {/* Header */}
      <div className="relative h-[350px] lg:h-[450px] overflow-hidden">
        <Image
          src={tournament.imageUrl}
          alt={tournament.title}
          fill
          className="object-cover"
          priority
        />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/70 to-transparent" />
        
        <div className="absolute top-4 left-4 z-10">
          <Link href="/tournaments">
            <Button variant="secondary" size="icon" className="rounded-full glass">
              <ChevronLeft className="h-5 w-5" />
            </Button>
          </Link>
        </div>

        <div className="absolute top-4 right-4 z-10 flex gap-2">
          <Button variant="secondary" size="icon" className="rounded-full glass">
            <Heart className="h-5 w-5" />
          </Button>
          <Button variant="secondary" size="icon" className="rounded-full glass">
            <Share2 className="h-5 w-5" />
          </Button>
        </div>

        <div className="absolute bottom-0 left-0 right-0 p-6 lg:p-8">
          <div className="mx-auto max-w-7xl">
            <div className="flex flex-wrap items-center gap-2 mb-3">
              {tournament.isFeatured && (
                <Badge className="bg-primary text-primary-foreground">Featured</Badge>
              )}
              <Badge variant="secondary">{tournament.gameType}</Badge>
            </div>
            <h1 className="text-3xl lg:text-5xl font-bold mb-4">{tournament.title}</h1>
            <div className="flex flex-wrap items-center gap-6 text-muted-foreground">
              <span className="flex items-center gap-2">
                <Calendar className="h-5 w-5 text-primary" />
                {format(new Date(tournament.date), "EEEE, MMMM d, yyyy")}
              </span>
              <span className="flex items-center gap-2">
                <Clock className="h-5 w-5 text-primary" />
                {tournament.time}
              </span>
              <span className="flex items-center gap-2">
                <MapPin className="h-5 w-5 text-primary" />
                {tournament.location}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 lg:px-8 py-8">
        <div className="grid lg:grid-cols-3 gap-8">
          {/* Left Content */}
          <div className="lg:col-span-2 space-y-8">
            {/* Stats */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="grid grid-cols-2 sm:grid-cols-4 gap-4"
            >
              <div className="rounded-2xl border border-border bg-card p-6 text-center">
                <Trophy className="h-8 w-8 text-primary mx-auto mb-2" />
                <p className="text-2xl font-bold text-gradient">
                  ₹{(tournament.prizePoolInr / 100000).toFixed(1)}L
                </p>
                <p className="text-sm text-muted-foreground">Prize Pool</p>
              </div>
              <div className="rounded-2xl border border-border bg-card p-6 text-center">
                <Users className="h-8 w-8 text-primary mx-auto mb-2" />
                <p className="text-2xl font-bold">{tournament.teamSize}</p>
                <p className="text-sm text-muted-foreground">Team Size</p>
              </div>
              <div className="rounded-2xl border border-border bg-card p-6 text-center">
                <div className="h-8 w-8 rounded-full bg-primary/20 flex items-center justify-center mx-auto mb-2">
                  <span className="text-primary font-bold">{tournament.totalSlots}</span>
                </div>
                <p className="text-2xl font-bold">{tournament.availableSlots}</p>
                <p className="text-sm text-muted-foreground">Slots Left</p>
              </div>
              <div className="rounded-2xl border border-border bg-card p-6 text-center">
                <div className="h-8 w-8 rounded-full bg-primary/20 flex items-center justify-center mx-auto mb-2">
                  <span className="text-primary font-bold">₹</span>
                </div>
                <p className="text-2xl font-bold">₹{tournament.entryFeeInr}</p>
                <p className="text-sm text-muted-foreground">Entry Fee</p>
              </div>
            </motion.div>

            {/* About */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="rounded-2xl border border-border bg-card p-6"
            >
              <h2 className="text-xl font-semibold mb-4">About Tournament</h2>
              <p className="text-muted-foreground">{tournament.description}</p>
            </motion.div>

            {/* Rules */}
            {tournament.rules && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="rounded-2xl border border-border bg-card p-6"
              >
                <h2 className="text-xl font-semibold mb-4">Tournament Rules</h2>
                <ul className="space-y-3">
                  {tournament.rules.map((rule, index) => (
                    <li key={index} className="flex items-start gap-3">
                      <CheckCircle className="h-5 w-5 text-primary mt-0.5 shrink-0" />
                      <span className="text-muted-foreground">{rule}</span>
                    </li>
                  ))}
                </ul>
              </motion.div>
            )}

            {/* Bracket Placeholder */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="rounded-2xl border border-border bg-card p-6"
            >
              <h2 className="text-xl font-semibold mb-4">Tournament Bracket</h2>
              <div className="rounded-xl bg-secondary/50 p-8 text-center">
                <AlertCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground">
                  Bracket will be available once registration closes
                </p>
              </div>
            </motion.div>
          </div>

          {/* Right Sidebar */}
          <div className="lg:col-span-1">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="sticky top-24 rounded-2xl border border-border bg-card p-6 space-y-6"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm text-muted-foreground">Slots Filled</span>
                  <span className="text-sm font-medium">
                    {tournament.totalSlots - tournament.availableSlots}/{tournament.totalSlots}
                  </span>
                </div>
                <Progress value={slotsFilledPercentage} className="h-2" />
              </div>

              <div className="space-y-4 pt-4 border-t border-border">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Entry Fee</span>
                  <span className="text-xl font-bold">₹{tournament.entryFeeInr}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Team Size</span>
                  <span className="font-medium">{tournament.teamSize} Players</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Prize Pool</span>
                  <span className="font-medium text-gradient">
                    ₹{(tournament.prizePoolInr / 100000).toFixed(1)} Lakh
                  </span>
                </div>
              </div>

              <div className="space-y-4 pt-4 border-t border-border">
                <div className="rounded-xl bg-primary/10 p-4">
                  <p className="text-sm font-medium text-primary mb-1">
                    Only {tournament.availableSlots} slots remaining!
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Registration closes on {format(new Date(tournament.date), "MMM d")}
                  </p>
                </div>

                <Button
                  className="w-full glow"
                  size="lg"
                  onClick={handleRegister}
                  disabled={tournament.availableSlots === 0}
                >
                  {tournament.availableSlots === 0
                    ? "Registration Closed"
                    : `Register Now - ₹${tournament.entryFeeInr}`}
                </Button>

                <p className="text-xs text-center text-muted-foreground">
                  By registering, you agree to tournament rules and terms
                </p>
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    </div>
  );
}
