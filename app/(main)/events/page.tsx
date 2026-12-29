"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Calendar, MapPin, Search, Users } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { fetchPublishedEvents, mapLiveEvent } from "@/lib/catalog-api";
import { useSupabaseRealtime } from "@/lib/use-realtime";
import type { Event } from "@/lib/types";

export default function EventsPage() {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All Categories");
  const [sortBy, setSortBy] = useState("date");

  const load = useCallback(async () => {
    try {
      const raw = await fetchPublishedEvents();
      setEvents(raw.map(mapLiveEvent));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);
  useSupabaseRealtime(["events"], () => { void load(); }, "events-list-rt");

  const categories = useMemo(() => {
    const s = new Set(events.map((e) => e.category).filter(Boolean));
    return ["All Categories", ...Array.from(s).sort()];
  }, [events]);

  const filteredEvents = useMemo(() => {
    let list = [...events];
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter((e) => e.title.toLowerCase().includes(q) || e.location.toLowerCase().includes(q));
    }
    if (selectedCategory !== "All Categories") {
      list = list.filter((e) => e.category === selectedCategory);
    }
    if (sortBy === "price") list.sort((a, b) => a.priceInr - b.priceInr);
    else if (sortBy === "seats") list.sort((a, b) => b.availableSeats - a.availableSeats);
    else list.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    return list;
  }, [events, searchQuery, selectedCategory, sortBy]);

  return (
    <div className="min-h-screen pb-20">
      <div className="bg-gradient-gaming py-12 lg:py-16 border-b border-border">
        <div className="mx-auto max-w-7xl px-4 lg:px-8">
          <h1 className="text-3xl lg:text-4xl font-bold mb-2">Gaming Events</h1>
          <p className="text-muted-foreground max-w-2xl">
            Discover LAN parties, expos, workshops, and community meetups with instant registration.
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 lg:px-8 py-8 space-y-6">
        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Search events or locations..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="pl-10" />
          </div>
          <Select value={selectedCategory} onValueChange={setSelectedCategory}>
            <SelectTrigger className="w-[180px]"><SelectValue /></SelectTrigger>
            <SelectContent>{categories.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
          </Select>
          <Select value={sortBy} onValueChange={setSortBy}>
            <SelectTrigger className="w-[150px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="date">Upcoming</SelectItem>
              <SelectItem value="price">Price: Low</SelectItem>
              <SelectItem value="seats">Most Spots</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => <div key={i} className="h-72 animate-pulse rounded-2xl border border-border bg-card" />)}
          </div>
        ) : filteredEvents.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card p-12 text-center text-sm text-muted-foreground">
            {events.length === 0 ? "No events published yet. Admins can publish events from the Admin Console." : "No events match your filters."}
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredEvents.map((ev) => (
              <Link key={ev.id} href={`/events/${ev.slug}`}>
                <div className="group rounded-2xl border border-border bg-card overflow-hidden hover:border-primary/50 transition-all h-full flex flex-col">
                  <div className="relative h-44 overflow-hidden">
                    <Image src={ev.imageUrl} alt={ev.title} fill className="object-cover transition-transform group-hover:scale-105" />
                    <div className="absolute top-3 left-3"><Badge variant="secondary">{ev.category}</Badge></div>
                  </div>
                  <div className="p-5 flex flex-col flex-1">
                    <h3 className="font-semibold text-lg group-hover:text-primary transition-colors">{ev.title}</h3>
                    <div className="mt-2 space-y-1 text-xs text-muted-foreground">
                      <p className="flex items-center gap-1.5"><Calendar className="h-3.5 w-3.5" />{new Date(ev.date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })} · {ev.time}</p>
                      <p className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" />{ev.location}</p>
                    </div>
                    <div className="mt-auto pt-4 flex items-center justify-between border-t border-border/50">
                      <p className="font-semibold">{ev.priceInr === 0 ? "Free" : `₹${ev.priceInr}`}</p>
                      <span className="text-xs text-muted-foreground flex items-center gap-1"><Users className="h-3.5 w-3.5" />{ev.availableSeats} spots left</span>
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
