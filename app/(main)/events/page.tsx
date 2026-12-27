"use client";

import { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { motion } from "framer-motion";
import { Search, Calendar, MapPin, Users, Filter, Ticket } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { events } from "@/lib/seed-data";
import { format } from "date-fns";

const categories = ["All Categories", "Expo", "Meetup", "Social", "Workshop"];

export default function EventsPage() {
  const [eventList, setEventList] = useState<typeof events>([]);
  const [loadMessage, setLoadMessage] = useState("Loading events…");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All Categories");
  const [sortBy, setSortBy] = useState("date");

  useEffect(() => {
    let active = true;
    fetch("/api/events", { cache: "no-store" }).then(async (response) => {
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load events.");
      if (active) { setEventList(result.events); setLoadMessage(""); }
    }).catch((error) => { if (active) setLoadMessage(error instanceof Error ? error.message : "Could not load events."); });
    return () => { active = false; };
  }, []);

  const filteredEvents = useMemo(() => {
    let filtered = [...eventList];

    if (searchQuery) {
      filtered = filtered.filter(
        (e) =>
          e.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          e.location.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    if (selectedCategory !== "All Categories") {
      filtered = filtered.filter((e) => e.category === selectedCategory);
    }

    switch (sortBy) {
      case "price":
        filtered.sort((a, b) => a.priceInr - b.priceInr);
        break;
      case "seats":
        filtered.sort((a, b) => b.availableSeats - a.availableSeats);
        break;
      default:
        filtered.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    }

    return filtered;
  }, [eventList, searchQuery, selectedCategory, sortBy]);

  return (
    <div className="min-h-screen pb-20">
      {/* Header */}
      <div className="bg-gradient-gaming py-12 lg:py-20 relative overflow-hidden">
        <div className="absolute bottom-10 left-10 h-48 w-48 rounded-full bg-accent/10 blur-3xl" />
        <div className="mx-auto max-w-7xl px-4 lg:px-8 relative">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <div className="flex items-center gap-3 mb-4">
              <div className="h-12 w-12 rounded-xl bg-accent/20 flex items-center justify-center">
                <Calendar className="h-6 w-6 text-accent" />
              </div>
              <h1 className="text-3xl lg:text-4xl font-bold">Events</h1>
            </div>
            <p className="text-muted-foreground max-w-2xl">
              Discover gaming expos, meetups, workshops, and social events. 
              Connect with fellow gamers and industry experts.
            </p>
          </motion.div>
        </div>
      </div>

      {/* Filters */}
      <div className="sticky top-[73px] z-30 bg-background/95 backdrop-blur-sm border-b border-border">
        <div className="mx-auto max-w-7xl px-4 lg:px-8 py-4">
          <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
            <div className="relative w-full sm:w-80">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search events..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>

            <div className="flex gap-3">
              <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                <SelectTrigger className="w-[160px]">
                  <Filter className="h-4 w-4 mr-2" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((cat) => (
                    <SelectItem key={cat} value={cat}>
                      {cat}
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
                  <SelectItem value="price">By Price</SelectItem>
                  <SelectItem value="seats">By Availability</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
      </div>

      {/* Results */}
      <div className="mx-auto max-w-7xl px-4 lg:px-8 py-8">
        <div className="flex items-center justify-between mb-6">
          <p className="text-muted-foreground">
            Showing <span className="text-foreground font-medium">{filteredEvents.length}</span> events
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredEvents.map((event, index) => (
            <motion.div
              key={event.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: index * 0.05 }}
            >
              <Link href={`/events/${event.slug}`}>
                <div className="group rounded-2xl border border-border bg-card overflow-hidden hover:border-primary/50 transition-all h-full">
                  <div className="relative h-48 overflow-hidden">
                    <Image
                      src={event.imageUrl}
                      alt={event.title}
                      fill
                      className="object-cover transition-transform group-hover:scale-105"
                    />
                    <div className="absolute top-4 left-4">
                      <Badge variant="secondary">{event.category}</Badge>
                    </div>
                    {event.isFeatured && (
                      <div className="absolute top-4 right-4">
                        <Badge className="bg-accent text-accent-foreground">Featured</Badge>
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-background/60 to-transparent" />
                  </div>
                  <div className="p-5">
                    <h3 className="font-semibold text-lg group-hover:text-primary transition-colors">
                      {event.title}
                    </h3>
                    <p className="text-sm text-muted-foreground mt-2 line-clamp-2">
                      {event.description}
                    </p>
                    
                    <div className="flex flex-col gap-2 mt-4">
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Calendar className="h-4 w-4" />
                        {format(new Date(event.date), "EEE, MMM d")} at {event.time}
                      </div>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <MapPin className="h-4 w-4" />
                        {event.location.split(",")[0]}
                      </div>
                    </div>

                    <div className="flex items-center justify-between mt-4 pt-4 border-t border-border">
                      <div className="flex items-center gap-1 text-sm">
                        <Ticket className="h-4 w-4 text-primary" />
                        <span className="text-muted-foreground">
                          {event.availableSeats} left
                        </span>
                      </div>
                      <p className="font-bold text-lg">₹{event.priceInr}</p>
                    </div>
                  </div>
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
        {filteredEvents.length === 0 && <p role="status" className="mt-6 rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">{loadMessage || "No events match your filters."}</p>}
      </div>
    </div>
  );
}
