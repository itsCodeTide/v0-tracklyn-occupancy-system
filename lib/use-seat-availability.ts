"use client";

import { useEffect, useState } from "react";
import type { BookingItemType } from "./types";
import { supabase } from "./supabase";

export function useSeatAvailability(itemType: BookingItemType, itemId: string, bookingDate: string, bookingTime: string) {
  const [seatIds, setSeatIds] = useState<string[]>([]);

  useEffect(() => {
    const client = supabase;
    if (!client || !itemId || !bookingDate || !bookingTime) { setSeatIds([]); return; }
    let active = true;

    const refresh = async () => {
      const { data, error } = await client.from("app_active_booking_seats")
        .select("seat_id")
        .eq("item_type", itemType)
        .eq("item_id", itemId)
        .eq("booking_date", bookingDate)
        .eq("booking_time", bookingTime);
      if (!active) return;
      if (error) {
        console.error("Seat availability refresh failed", error.message);
        return;
      }
      setSeatIds((data ?? []).map((row) => row.seat_id));
    };

    void refresh();
    const channel = client.channel(`seat-availability:${itemType}:${itemId}:${bookingDate}:${bookingTime}`)
      .on("postgres_changes", {
        event: "*", schema: "public", table: "app_booking_seats", filter: `item_type=eq.${itemType}`,
      }, () => { void refresh(); })
      .subscribe();
    const expiryRefresh = window.setInterval(() => { void refresh(); }, 10000);

    return () => { active = false; window.clearInterval(expiryRefresh); void client.removeChannel(channel); };
  }, [bookingDate, bookingTime, itemId, itemType]);

  return seatIds;
}
