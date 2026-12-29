import { Controller, Get, Injectable, Module, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { Roles } from "../common/auth.decorators";
import { SupabaseService } from "../database/supabase.service";

@Injectable()
export class AnalyticsService {
  constructor(private readonly supabase: SupabaseService) {}

  async getPlatformAnalytics(days = 30) {
    const db = this.supabase.getServiceClient();
    const since = new Date(Date.now() - Math.min(365, Math.max(1, days)) * 86400_000).toISOString();

    const [bookingsRes, paymentsRes, venuesRes, eventsRes, tournamentsRes] = await Promise.all([
      db
        .from("bookings")
        .select("id,venue_id,status,total_amount_minor,created_at,venues(name,venue_type)")
        .gte("created_at", since)
        .order("created_at", { ascending: true })
        .limit(2000),
      db
        .from("payments")
        .select("amount_minor,status,created_at")
        .eq("status", "CAPTURED")
        .gte("created_at", since)
        .limit(2000),
      db
        .from("venues")
        .select("id,name,venue_type,capacity,current_occupancy,rating_avg,review_count")
        .is("deleted_at", null)
        .limit(200),
      db.from("events").select("id,title,registered_count,max_attendees,category").is("deleted_at", null).limit(100),
      db.from("tournaments").select("id,title,game_type,registered_count,total_slots").is("deleted_at", null).limit(100),
    ]);

    const dailyMap = new Map<string, { date: string; bookings: number; revenue: number }>();
    const venueCounts = new Map<string, { venueId: string; name: string; bookings: number; revenue: number }>();

    for (const b of bookingsRes.data ?? []) {
      const date = String(b.created_at).slice(0, 10);
      const bucket = dailyMap.get(date) ?? { date, bookings: 0, revenue: 0 };
      bucket.bookings += 1;
      if (["CONFIRMED", "CHECKED_IN", "COMPLETED"].includes(b.status)) {
        bucket.revenue += Number(b.total_amount_minor || 0) / 100;
      }
      dailyMap.set(date, bucket);

      const vName = (b.venues as { name?: string } | null)?.name || "Venue";
      const vEntry = venueCounts.get(b.venue_id) ?? {
        venueId: b.venue_id,
        name: vName,
        bookings: 0,
        revenue: 0,
      };
      vEntry.bookings += 1;
      if (["CONFIRMED", "CHECKED_IN", "COMPLETED"].includes(b.status)) {
        vEntry.revenue += Number(b.total_amount_minor || 0) / 100;
      }
      venueCounts.set(b.venue_id, vEntry);
    }

    const totalRevenueMinor = (paymentsRes.data ?? []).reduce(
      (sum, p) => sum + Number(p.amount_minor || 0),
      0
    );

    return {
      periodDays: days,
      totalRevenueMinor,
      bookingTrends: Array.from(dailyMap.values()).sort((a, b) => a.date.localeCompare(b.date)),
      popularVenues: Array.from(venueCounts.values())
        .sort((a, b) => b.bookings - a.bookings)
        .slice(0, 10),
      occupancyByVenue: (venuesRes.data ?? []).map((v) => ({
        id: v.id,
        name: v.name,
        venueType: v.venue_type,
        capacity: v.capacity ?? 0,
        occupied: v.current_occupancy ?? 0,
        percentage: v.capacity > 0 ? Math.min(100, Math.round((v.current_occupancy / v.capacity) * 100)) : 0,
      })),
      eventUtilization: eventsRes.data ?? [],
      tournamentUtilization: tournamentsRes.data ?? [],
    };
  }
}

@ApiTags("Analytics")
@ApiBearerAuth()
@Controller("analytics")
class AnalyticsController {
  constructor(private readonly analytics: AnalyticsService) {}

  @Get("platform")
  @Roles("SUPER_ADMIN", "PLATFORM_ADMIN")
  @ApiOperation({ summary: "Get DB-driven booking trends, revenue, and occupancy analytics" })
  platform(@Query("days") days = "30") {
    return this.analytics.getPlatformAnalytics(Number(days) || 30);
  }
}

@Module({
  controllers: [AnalyticsController],
  providers: [AnalyticsService],
  exports: [AnalyticsService],
})
export class AnalyticsModule {}

