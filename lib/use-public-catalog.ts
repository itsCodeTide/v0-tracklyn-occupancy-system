"use client";

import { useEffect, useState } from "react";
import { gamingZones as fallbackZones, tournaments as fallbackTournaments, events as fallbackEvents, cafeItems as fallbackCafeItems } from "@/lib/seed-data";
import { supabase } from "@/lib/supabase";
import type { CafeItem, Event, GamingZone, Tournament } from "@/lib/types";

export type PublicCafe = { id: string; name: string; slug: string; city: string; address_line: string; description: string };

export function usePublicCatalog() {
  const [zones, setZones] = useState<GamingZone[]>(supabase ? [] : fallbackZones as GamingZone[]);
  const [tournaments, setTournaments] = useState<Tournament[]>(supabase ? [] : fallbackTournaments.map((row) => ({ ...row, createdAt: "" })));
  const [events, setEvents] = useState<Event[]>(supabase ? [] : fallbackEvents.map((row) => ({ ...row, createdAt: "" })));
  const [cafeItems, setCafeItems] = useState<CafeItem[]>(supabase ? [] : fallbackCafeItems.map((row) => ({ ...row, createdAt: "" })));
  const [cafes, setCafes] = useState<PublicCafe[]>([]);
  const [loading, setLoading] = useState(Boolean(supabase));

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    const load = async () => {
      const [venues, stations, images, facilities, hours, tournamentRows, eventRows, cafes, menu, bookingCounts] = await Promise.all([
        supabase!.from("venues").select("id,name,slug,description,address_line,city,game_titles").eq("status", "PUBLISHED").eq("approval_status", "APPROVED").order("name"),
        supabase!.from("gaming_stations").select("id,venue_id,name,category,hourly_rate_minor,min_duration_minutes,status").eq("status", "AVAILABLE"),
        supabase!.from("venue_images").select("venue_id,storage_path,sort_order").order("sort_order"),
        supabase!.from("venue_facilities").select("venue_id,facility"),
        supabase!.from("venue_operating_hours").select("venue_id,weekday,opens_at,closes_at,is_closed"),
        supabase!.from("tournaments").select("id,title,slug,game_type,description,rules,location,starts_at,registration_deadline,total_slots,entry_fee_minor,prize_pool_minor,team_size,image_url,featured,status").eq("status", "PUBLISHED").order("starts_at"),
        supabase!.from("events").select("id,title,slug,description,category,location,starts_at,price_minor,total_seats,image_url,featured,status").eq("status", "PUBLISHED").order("starts_at"),
        supabase!.from("cafes").select("id,name,slug,description,address_line,city,image_path").eq("status", "PUBLISHED").eq("verification_status", "VERIFIED"),
        supabase!.from("cafe_menu_items").select("id,cafe_id,name,description,category,price_minor,is_available").eq("is_available", true),
        supabase!.from("app_public_booking_counts").select("item_type,item_id,booked_quantity"),
      ]);
      const errors = [venues, stations, images, facilities, hours, tournamentRows, eventRows, cafes, menu, bookingCounts].filter((query) => query.error);
      if (errors.length) {
        console.error("Supabase catalog load failed", errors.map((query) => query.error?.message));
        if (active) { setZones([]); setTournaments([]); setEvents([]); setCafeItems([]); setCafes([]); setLoading(false); }
        return;
      }
      if (!active) return;
      setLoading(false);
      const bookedFor = (type: string, itemId: string) => Number(bookingCounts.data?.find((row) => row.item_type === type && row.item_id === itemId)?.booked_quantity ?? 0);

      {
        const mapped: GamingZone[] = (venues.data ?? []).map((venue) => {
          const venueStations = (stations.data ?? []).filter((row) => row.venue_id === venue.id);
          const venueImages = (images.data ?? []).filter((row) => row.venue_id === venue.id).map((row) => row.storage_path.startsWith("http") ? row.storage_path : supabase!.storage.from("venue-images").getPublicUrl(row.storage_path).data.publicUrl);
          const todayHours = (hours.data ?? []).find((row) => row.venue_id === venue.id && row.weekday === new Date().getDay());
          const opens = todayHours?.opens_at?.slice(0, 5) ?? "10:00";
          const closes = todayHours?.closes_at?.slice(0, 5) ?? "22:00";
          const startHour = Number(opens.slice(0, 2));
          const endHour = Number(closes.slice(0, 2));
          const slots = Array.from({ length: Math.max(0, endHour - startHour) }, (_, index) => {
            const hour = startHour + index;
            const time = `${String(hour % 12 || 12).padStart(2, "0")}:00 ${hour < 12 ? "AM" : "PM"}`;
            return { id: `${venue.slug}-${hour}`, time, available: !todayHours?.is_closed };
          });
          const totalSeats = Math.max(venueStations.length, 1);
          const bookedSeats = Math.min(totalSeats, bookedFor("gamingzone", venue.slug));
          const amenities = (facilities.data ?? []).filter((row) => row.venue_id === venue.id).map((row) => row.facility);
          const gameTitles = (venue.game_titles ?? []).join(", ") || venueStations.map((row) => row.category).join(", ");
          const priceInr = venueStations.length ? Math.min(...venueStations.map((row) => Number(row.hourly_rate_minor) / 100)) : 0;
          const availableSeats = totalSeats - bookedSeats;
          return { id: venue.slug, title: venue.name, slug: venue.slug, description: venue.description, imageUrls: venueImages.length ? venueImages : ["/placeholder.svg"], gameName: gameTitles, sessionDuration: venueStations[0]?.min_duration_minutes ?? 60, priceInr, totalSeats, availableSeats, occupancyStatus: availableSeats === 0 ? "full" : availableSeats <= Math.ceil(totalSeats * 0.25) ? "almost-full" : "available", availableSlots: slots, isFeatured: false, location: [venue.address_line, venue.city].filter(Boolean).join(", "), amenities, rating: 0, reviewCount: 0, createdAt: "" };
        });
        setZones(mapped);
      }
      setTournaments((tournamentRows.data ?? []).map((row) => ({ id: row.slug, title: row.title, slug: row.slug, description: row.description, imageUrl: row.image_url || "/placeholder.svg", gameType: row.game_type, location: row.location, date: row.starts_at.slice(0, 10), time: new Date(row.starts_at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }), prizePoolInr: Number(row.prize_pool_minor) / 100, entryFeeInr: Number(row.entry_fee_minor) / 100, teamSize: row.team_size, totalSlots: row.total_slots, availableSlots: Math.max(0, row.total_slots - bookedFor("tournament", row.slug)), isFeatured: row.featured, rules: row.rules.split("\n").filter(Boolean), createdAt: "" })));
      setEvents((eventRows.data ?? []).map((row) => ({ id: row.slug, title: row.title, slug: row.slug, description: row.description, imageUrl: row.image_url || "/placeholder.svg", location: row.location, date: row.starts_at.slice(0, 10), time: new Date(row.starts_at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }), priceInr: Number(row.price_minor) / 100, category: row.category, totalSeats: row.total_seats, availableSeats: Math.max(0, row.total_seats - bookedFor("event", row.slug)), isFeatured: row.featured, createdAt: "" })));
      setCafes(cafes.data ?? []);
      setCafeItems((menu.data ?? []).filter((item) => cafes.data?.some((cafe) => cafe.id === item.cafe_id)).map((item) => {
          const cafe = cafes.data!.find((row) => row.id === item.cafe_id)!;
          const category = ["snacks", "beverages", "combos", "meals"].includes(item.category) ? item.category as CafeItem["category"] : "snacks";
          const imageUrl = cafe.image_path?.startsWith("http") ? cafe.image_path : cafe.image_path ? supabase!.storage.from("cafe-images").getPublicUrl(cafe.image_path).data.publicUrl : "/placeholder.svg";
          return { id: item.id, title: item.name, slug: `${cafe.slug}-${item.id}`, description: item.description, imageUrl, category, priceInr: Number(item.price_minor) / 100, availability: item.is_available, isFeatured: false, isVeg: false, createdAt: "" };
        }));
    };
    void load();
    const channel = supabase.channel("public-catalog-changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "venues" }, () => { void load(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "gaming_stations" }, () => { void load(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "venue_images" }, () => { void load(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "venue_facilities" }, () => { void load(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "venue_operating_hours" }, () => { void load(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "tournaments" }, () => { void load(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "events" }, () => { void load(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "cafes" }, () => { void load(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "cafe_menu_items" }, () => { void load(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "app_bookings" }, () => { void load(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "app_booking_seats" }, () => { void load(); })
      .subscribe();
    return () => { active = false; void supabase!.removeChannel(channel); };
  }, []);

  return { gamingZones: zones, tournaments, events, cafeItems, cafes, loading };
}
