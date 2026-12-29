import { Controller, Get, Module, NotFoundException, Param, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { computeOccupancyStatus } from "@tracklyn/shared";
import { Public } from "../common/auth.decorators";
import { SupabaseService } from "../database/supabase.service";

@ApiTags("Availability")
@Controller("availability")
class AvailabilityController {
  constructor(private readonly supabase: SupabaseService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: "Check availability across published venues" })
  async list(@Query("city") city?: string, @Query("venueType") venueType?: string) {
    const db = this.supabase.getServiceClient();
    let req = db
      .from("venues")
      .select("id,name,slug,venue_type,city,capacity,current_occupancy,occupancy_source")
      .eq("status", "PUBLISHED")
      .eq("approval_status", "APPROVED")
      .is("deleted_at", null);
    if (city) req = req.ilike("city", `%${city.trim()}%`);
    if (venueType) req = req.eq("venue_type", venueType);

    const { data } = await req.order("name").limit(100);
    return {
      venues: (data ?? []).map((v) => ({
        ...v,
        availableCapacity: Math.max(0, (v.capacity ?? 0) - (v.current_occupancy ?? 0)),
        occupancyPercentage:
          v.capacity > 0 ? Math.min(100, Math.round((v.current_occupancy / v.capacity) * 100)) : 0,
        occupancyStatus: computeOccupancyStatus(v.capacity ?? 0, v.current_occupancy ?? 0),
      })),
    };
  }

  @Public()
  @Get(":venueId")
  @ApiOperation({ summary: "Get station-level availability and conflicting bookings for a date" })
  async venueAvailability(@Param("venueId") venueId: string, @Query("date") date?: string) {
    const db = this.supabase.getServiceClient();
    const { data: venue } = await db
      .from("venues")
      .select("id,name,slug,timezone,capacity,current_occupancy,occupancy_source,venue_operating_hours(*),gaming_stations(*)")
      .eq("id", venueId)
      .eq("status", "PUBLISHED")
      .eq("approval_status", "APPROVED")
      .maybeSingle();
    if (!venue) throw new NotFoundException("Venue not found.");

    const targetDate = date && /^\d{4}-\d{2}-\d{2}$/.test(date)
      ? date
      : new Date().toISOString().slice(0, 10);
    const dayStart = `${targetDate}T00:00:00.000Z`;
    const dayEnd = `${targetDate}T23:59:59.999Z`;

    const { data: activeBookings } = await db
      .from("bookings")
      .select("id,station_id,starts_at,ends_at,status")
      .eq("venue_id", venueId)
      .in("status", ["PENDING_PAYMENT", "CONFIRMED", "CHECKED_IN"])
      .lt("starts_at", dayEnd)
      .gt("ends_at", dayStart);

    return {
      venueId: venue.id,
      venueName: venue.name,
      date: targetDate,
      timezone: venue.timezone,
      operatingHours: venue.venue_operating_hours ?? [],
      stations: venue.gaming_stations ?? [],
      reservedWindows: activeBookings ?? [],
      capacity: venue.capacity ?? 0,
      currentOccupancy: venue.current_occupancy ?? 0,
      occupancySource: venue.occupancy_source,
    };
  }
}

@Module({ controllers: [AvailabilityController] })
export class AvailabilityModule {}

