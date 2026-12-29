import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  Module,
  NotFoundException,
  Param,
  Post,
  Query,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { Type } from "class-transformer";
import { IsInt, IsOptional, IsString, Min } from "class-validator";
import { computeOccupancyStatus } from "@tracklyn/shared";
import { CurrentUser, Public, Roles, type AuthenticatedUser } from "../common/auth.decorators";
import { SupabaseService } from "../database/supabase.service";

class RecordOccupancyDto {
  @Type(() => Number) @IsInt() @Min(0) occupiedCount!: number;
  @IsOptional() @IsString() sensorDeviceId?: string;
}

@ApiTags("Occupancy")
@Controller("occupancy")
class OccupancyController {
  constructor(
    private readonly supabase: SupabaseService,
    private readonly config: ConfigService
  ) {}

  @Public()
  @Get(":venueId")
  @ApiOperation({ summary: "Get live occupancy report (clearly labels estimated vs observed vs IoT)" })
  async getReport(@Param("venueId") venueId: string) {
    const db = this.supabase.getServiceClient();
    const { data: venue } = await db
      .from("venues")
      .select("id,name,capacity,current_occupancy,occupancy_source,gaming_stations(id,status)")
      .eq("id", venueId)
      .maybeSingle();
    if (!venue) throw new NotFoundException("Venue not found.");

    const nowIso = new Date().toISOString();
    const { count: activeBookingsCount } = await db
      .from("bookings")
      .select("id", { head: true, count: "exact" })
      .eq("venue_id", venueId)
      .in("status", ["CONFIRMED", "CHECKED_IN"])
      .lte("starts_at", nowIso)
      .gte("ends_at", nowIso);

    const stations = (venue.gaming_stations as Array<{ status: string }>) ?? [];
    const capacity = venue.capacity || stations.length || 0;
    const observed = venue.current_occupancy ?? 0;
    const currentOccupancy =
      venue.occupancy_source === "ESTIMATED_FROM_BOOKINGS"
        ? Math.max(observed, activeBookingsCount ?? 0)
        : observed;
    const occupancyPercentage =
      capacity > 0 ? Math.min(100, Math.round((currentOccupancy / capacity) * 100)) : 0;

    return {
      venueId: venue.id,
      venueName: venue.name,
      capacity,
      currentOccupancy,
      availableCapacity: Math.max(0, capacity - currentOccupancy),
      occupancyPercentage,
      occupancyStatus: computeOccupancyStatus(capacity, currentOccupancy),
      source: venue.occupancy_source,
      activeBookingsCount: activeBookingsCount ?? 0,
      totalStations: stations.length,
      availableStations: stations.filter((s) => s.status === "AVAILABLE").length,
      measuredAt: nowIso,
    };
  }

  @Public()
  @Get(":venueId/history")
  @ApiOperation({ summary: "Get historical occupancy snapshots for peak analysis" })
  async history(@Param("venueId") venueId: string, @Query("limit") limit = "48") {
    const db = this.supabase.getServiceClient();
    const safeLimit = Math.min(200, Math.max(1, Number(limit) || 48));
    const { data, error } = await db
      .from("occupancy_snapshots")
      .select("*")
      .eq("venue_id", venueId)
      .order("recorded_at", { ascending: false })
      .limit(safeLimit);
    if (error) throw new BadRequestException(error.message);
    return { snapshots: data ?? [] };
  }

  @ApiBearerAuth()
  @Post(":venueId/check-in")
  @Roles("SUPER_ADMIN", "PLATFORM_ADMIN", "VENUE_ADMIN", "VENUE_OWNER", "VENUE_STAFF")
  @ApiOperation({ summary: "Record observed check-in occupancy count" })
  async recordCheckIn(
    @CurrentUser() user: AuthenticatedUser,
    @Param("venueId") venueId: string,
    @Body() dto: RecordOccupancyDto
  ) {
    return this.persistSnapshot(venueId, dto.occupiedCount, "OBSERVED_CHECKIN", user.id);
  }

  @Public()
  @Post(":venueId/sensor")
  @ApiOperation({ summary: "Future IoT sensor ingestion endpoint (requires x-sensor-api-key header)" })
  async ingestSensor(
    @Param("venueId") venueId: string,
    @Body() dto: RecordOccupancyDto,
    @Headers("x-sensor-api-key") apiKey?: string
  ) {
    const configured = this.config.get<string>("iotSensorApiKey");
    if (!configured || apiKey !== configured) {
      throw new UnauthorizedException("Valid IoT sensor API key is required.");
    }
    return this.persistSnapshot(venueId, dto.occupiedCount, "IOT_SENSOR", null, dto.sensorDeviceId);
  }

  private async persistSnapshot(
    venueId: string,
    occupiedCount: number,
    source: "OBSERVED_CHECKIN" | "IOT_SENSOR",
    recordedBy: string | null,
    sensorDeviceId?: string
  ) {
    const db = this.supabase.getServiceClient();
    const { data: venue } = await db.from("venues").select("id,capacity").eq("id", venueId).maybeSingle();
    if (!venue) throw new NotFoundException("Venue not found.");

    const capacity = venue.capacity || 0;
    const pct = capacity > 0 ? Math.min(100, Number(((occupiedCount / capacity) * 100).toFixed(2))) : 0;

    await db
      .from("venues")
      .update({ current_occupancy: occupiedCount, occupancy_source: source })
      .eq("id", venueId);

    const { data: snapshot, error } = await db
      .from("occupancy_snapshots")
      .insert({
        venue_id: venueId,
        capacity,
        occupied_count: occupiedCount,
        occupancy_percentage: pct,
        source,
        sensor_device_id: sensorDeviceId ?? null,
        recorded_by: recordedBy,
      })
      .select("*")
      .single();
    if (error) throw new BadRequestException(error.message);
    return { snapshot };
  }
}

@Module({ controllers: [OccupancyController] })
export class OccupancyModule {}

