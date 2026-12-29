"use client";

import { useEffect, useRef } from "react";
import { supabase } from "./supabase";

export type RealtimeTable =
  | "venues"
  | "events"
  | "tournaments"
  | "bookings"
  | "notifications"
  | "occupancy_snapshots"
  | "event_registrations"
  | "tournament_participants"
  | "app_booking_seats";

export function useSupabaseRealtime(
  tables: RealtimeTable[],
  onChange: () => void,
  channelName?: string
) {
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const tablesKey = tables.join(",");

  useEffect(() => {
    const client = supabase;
    if (!client || !tablesKey) return;

    const list = tablesKey.split(",") as RealtimeTable[];
    const channel = client.channel(
      channelName || `tracklyn-rt-${tablesKey}-${Math.random().toString(36).slice(2, 7)}`
    );

    for (const table of list) {
      channel.on(
        "postgres_changes",
        { event: "*", schema: "public", table },
        () => {
          onChangeRef.current();
        }
      );
    }

    channel.subscribe();
    return () => {
      void client.removeChannel(channel);
    };
  }, [tablesKey, channelName]);
}

