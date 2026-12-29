"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Calendar, MapPin, Search, Trophy } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { fetchPublishedTournaments, mapLiveTournament } from "@/lib/catalog-api";
import { useSupabaseRealtime } from "@/lib/use-realtime";
import type { Tournament } from "@/lib/types";

export default function TournamentsPage() {
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedGame, setSelectedGame] = useState("All Games");
  const [sortBy, setSortBy] = useState("date");

  const load = useCallback(async () => {
    try {
      const raw = await fetchPublishedTournaments();
      setTournaments(raw.map(mapLiveTournament));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);
  useSupabaseRealtime(["tournaments"], () => { void load(); }, "tournaments-list-rt");

  const gameTypes = useMemo(() => {
    const s = new Set(tournaments.map((t) => t.gameType).filter(Boolean));
    return ["All Games", ...Array.from(s).sort()];
  }, [tournaments]);

  const filtered = useMemo(() => {
    let list = [...tournaments];
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter((t) => t.title.toLowerCase().includes(q) || t.gameType.toLowerCase().includes(q));
    }
    if (selectedGame !== "All Games") {
      list = list.filter((t) => t.gameType === selectedGame);
    }
    if (sortBy === "prize") list.sort((a, b) => b.prizePoolInr - a.prizePoolInr);
    else if (sortBy === "slots") list.sort((a, b) => b.availableSlots - a.availableSlots);
    else list.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    return list;
  }, [tournaments, searchQuery, selectedGame, sortBy]);

  return (
    <div className="min-h-screen pb-20">
      <div className="bg-gradient-gaming py-12 lg:py-16 border-b border-border">
        <div className="mx-auto max-w-7xl px-4 lg:px-8">
          <h1 className="text-3xl lg:text-4xl font-bold mb-2 flex items-center gap-3">
            <Trophy className="h-8 w-8 text-primary" /> Tournaments
          </h1>
          <p className="text-muted-foreground max-w-2xl">
            Compete in official LAN and online esports brackets hosted by Tracklyn partner venues.
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 lg:px-8 py-8 space-y-6">
        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Search tournaments or game..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="pl-10" />
          </div>
          <Select value={selectedGame} onValueChange={setSelectedGame}>
            <SelectTrigger className="w-[170px]"><SelectValue /></SelectTrigger>
            <SelectContent>{gameTypes.map((g) => <SelectItem key={g} value={g}>{g}</SelectItem>)}</SelectContent>
          </Select>
          <Select value={sortBy} onValueChange={setSortBy}>
            <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="date">Upcoming</SelectItem>
              <SelectItem value="prize">Highest Prize</SelectItem>
              <SelectItem value="slots">Most Slots Left</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => <div key={i} className="h-80 animate-pulse rounded-2xl border border-border bg-card" />)}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card p-12 text-center text-sm text-muted-foreground">
            {tournaments.length === 0 ? "No tournaments published yet." : "No tournaments match your filters."}
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((t) => (
              <Link key={t.id} href={`/tournaments/${t.slug}`}>
                <div className="group rounded-2xl border border-border bg-card overflow-hidden hover:border-primary/50 transition-all h-full flex flex-col">
                  <div className="relative h-48 overflow-hidden">
                    <Image src={t.imageUrl} alt={t.title} fill className="object-cover transition-transform group-hover:scale-105" />
                    <div className="absolute top-3 left-3"><Badge className="bg-primary/20 text-primary border-primary/30">{t.gameType}</Badge></div>
                  </div>
                  <div className="p-5 flex flex-col flex-1">
                    <h3 className="font-bold text-lg group-hover:text-primary transition-colors">{t.title}</h3>
                    <div className="mt-2 space-y-1 text-xs text-muted-foreground">
                      <p className="flex items-center gap-1.5"><Calendar className="h-3.5 w-3.5" />{new Date(t.date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })} · {t.time}</p>
                      <p className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" />{t.location}</p>
                    </div>
                    <div className="mt-auto pt-4 grid grid-cols-3 gap-2 text-center border-t border-border/50">
                      <div><p className="font-bold text-gradient text-sm">₹{t.prizePoolInr.toLocaleString("en-IN")}</p><p className="text-[11px] text-muted-foreground">Prize</p></div>
                      <div><p className="font-bold text-sm">{t.availableSlots}/{t.totalSlots}</p><p className="text-[11px] text-muted-foreground">Slots</p></div>
                      <div><p className="font-bold text-sm">{t.entryFeeInr === 0 ? "Free" : `₹${t.entryFeeInr}`}</p><p className="text-[11px] text-muted-foreground">Entry</p></div>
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
