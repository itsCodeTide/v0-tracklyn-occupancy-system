"use client";

import { useMemo, useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { Calendar, Clock, Filter, MapPin, Search, Trophy } from "lucide-react";
import { format } from "date-fns";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { tournaments } from "@/lib/seed-data";

const gameTypes = ["All Games", "Valorant", "BGMI", "CS2", "FIFA 24"];

export default function TournamentsPage() {
  const [tournamentList, setTournamentList] = useState<typeof tournaments>([]);
  const [loadMessage, setLoadMessage] = useState("Loading tournaments…");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedGame, setSelectedGame] = useState("All Games");
  const [sortBy, setSortBy] = useState("date");

  useEffect(() => {
    let active = true;
    fetch("/api/tournaments", { cache: "no-store" }).then(async (response) => {
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load tournaments.");
      if (active) { setTournamentList(result.tournaments); setLoadMessage(""); }
    }).catch((error) => { if (active) setLoadMessage(error instanceof Error ? error.message : "Could not load tournaments."); });
    return () => { active = false; };
  }, []);

  const filteredTournaments = useMemo(() => {
    let filtered = [...tournamentList];

    if (searchQuery) {
      filtered = filtered.filter(
        (tournament) =>
          tournament.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          tournament.gameType.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    if (selectedGame !== "All Games") {
      filtered = filtered.filter((tournament) => tournament.gameType === selectedGame);
    }

    switch (sortBy) {
      case "prize":
        filtered.sort((a, b) => b.prizePoolInr - a.prizePoolInr);
        break;
      case "slots":
        filtered.sort((a, b) => b.availableSlots - a.availableSlots);
        break;
      default:
        filtered.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    }

    return filtered;
  }, [tournamentList, searchQuery, selectedGame, sortBy]);

  return (
    <div className="min-h-screen pb-20">
      <div className="relative overflow-hidden bg-gradient-gaming py-12 lg:py-20">
        <div className="absolute right-10 top-10 h-48 w-48 rounded-full bg-primary/10 blur-3xl" />
        <div className="relative mx-auto max-w-7xl px-4 lg:px-8">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <div className="mb-4 flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/20">
                <Trophy className="h-6 w-6 text-primary" />
              </div>
              <h1 className="text-3xl font-bold lg:text-4xl">Tournaments</h1>
            </div>
            <p className="max-w-2xl text-muted-foreground">
              Compete with the best players in exciting esports tournaments. Win massive prize
              pools and earn recognition in the gaming community.
            </p>
          </motion.div>
        </div>
      </div>

      <div className="sticky top-[73px] z-30 border-b border-border bg-background/95 backdrop-blur-sm">
        <div className="mx-auto max-w-7xl px-4 py-4 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div className="relative w-full sm:w-80">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search tournaments..."
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                className="pl-10"
              />
            </div>

            <div className="flex gap-3">
              <Select value={selectedGame} onValueChange={setSelectedGame}>
                <SelectTrigger className="w-[140px]">
                  <Filter className="mr-2 h-4 w-4" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {gameTypes.map((game) => (
                    <SelectItem key={game} value={game}>
                      {game}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={sortBy} onValueChange={setSortBy}>
                <SelectTrigger className="w-[140px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="date">By Date</SelectItem>
                  <SelectItem value="prize">By Prize Pool</SelectItem>
                  <SelectItem value="slots">By Slots</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-8 lg:px-8">
        <div className="mb-6 flex items-center justify-between">
          <p className="text-muted-foreground">
            Showing <span className="font-medium text-foreground">{filteredTournaments.length}</span> tournaments
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {filteredTournaments.map((tournament, index) => {
            const isFifaCard = tournament.slug === "fifa-24-championship";
            const imageSrc = isFifaCard ? "/fifa-24-championship.jpg" : tournament.imageUrl;
            const overlayClass =
              tournament.gameType === "FIFA 24"
                ? "bg-[radial-gradient(circle_at_top_right,rgba(59,214,134,0.32),transparent_35%),linear-gradient(155deg,rgba(8,12,18,0.12),rgba(8,12,18,0.9))]"
                : "bg-[radial-gradient(circle_at_top_right,rgba(197,78,255,0.22),transparent_35%),linear-gradient(155deg,rgba(8,12,18,0.12),rgba(8,12,18,0.9))]";

            return (
              <motion.div
                key={tournament.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: index * 0.05 }}
              >
                <Link href={`/tournaments/${tournament.slug}`}>
                  <div
                    className={`group relative min-h-[430px] overflow-hidden rounded-2xl border transition-all ${
                      isFifaCard
                        ? "border-primary/40 hover:border-primary glow"
                        : "border-border hover:border-primary/50 hover:shadow-[0_20px_60px_rgba(0,0,0,0.28)]"
                    }`}
                  >
                    <Image
                      src={imageSrc}
                      alt={tournament.title}
                      fill
                      sizes="(max-width: 768px) 100vw, 50vw"
                      className="object-cover transition-transform duration-500 group-hover:scale-105"
                      priority={index < 2}
                    />
                    <div className={`absolute inset-0 ${overlayClass}`} />

                    <div className="absolute left-4 top-4 flex flex-col gap-2">
                      {tournament.isFeatured && (
                        <Badge className="bg-primary text-primary-foreground">Featured</Badge>
                      )}
                      {isFifaCard && (
                        <Badge className="w-fit border border-primary/30 bg-black/55 text-primary">
                          FIFA Spotlight
                        </Badge>
                      )}
                    </div>

                    <div className="absolute right-4 top-4">
                      <Badge
                        variant="secondary"
                        className="border border-white/10 bg-black/35 text-white"
                      >
                        {tournament.gameType}
                      </Badge>
                    </div>

                    <div className="absolute inset-x-0 bottom-0 p-5">
                      <div className="rounded-2xl border border-white/10 bg-black/35 p-5 shadow-[0_18px_50px_rgba(0,0,0,0.35)] backdrop-blur-md">
                        <h3 className="mb-2 text-xl font-bold text-white transition-colors group-hover:text-primary">
                          {tournament.title}
                        </h3>
                        <div className="flex flex-wrap items-center gap-4 text-sm text-white/75">
                          <span className="flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            {format(new Date(tournament.date), "MMM d, yyyy")}
                          </span>
                          <span className="flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {tournament.time}
                          </span>
                        </div>

                        <p className="mt-4 line-clamp-2 text-sm text-white/75">{tournament.description}</p>

                        <div className="mb-4 mt-4 grid grid-cols-3 gap-4">
                          <div className="rounded-xl border border-white/10 bg-white/10 p-3 text-center">
                            <p className="text-lg font-bold text-primary">
                              ₹{(tournament.prizePoolInr / 1000).toFixed(0)}K
                            </p>
                            <p className="text-xs text-white/70">Prize Pool</p>
                          </div>
                          <div className="rounded-xl border border-white/10 bg-white/10 p-3 text-center">
                            <p className="text-lg font-bold text-white">
                              {tournament.availableSlots}/{tournament.totalSlots}
                            </p>
                            <p className="text-xs text-white/70">Slots Left</p>
                          </div>
                          <div className="rounded-xl border border-white/10 bg-white/10 p-3 text-center">
                            <p className="text-lg font-bold text-white">{tournament.teamSize}</p>
                            <p className="text-xs text-white/70">Team Size</p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between border-t border-white/10 pt-4">
                          <div className="flex items-center gap-1 text-sm text-white/75">
                            <MapPin className="h-3 w-3" />
                            {tournament.location.split(",")[0]}
                          </div>
                          <div className="text-right">
                            <p className="text-xs text-white/70">Entry Fee</p>
                            <p className="text-lg font-bold text-white">₹{tournament.entryFeeInr}</p>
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
        {filteredTournaments.length === 0 && <p role="status" className="mt-6 rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">{loadMessage || "No tournaments match your filters."}</p>}
      </div>
    </div>
  );
}
