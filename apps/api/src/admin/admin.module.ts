import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Module,
  Patch,
  Query,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { IsString } from "class-validator";
import { CurrentUser, Roles, type AuthenticatedUser } from "../common/auth.decorators";
import { AuditService } from "../common/audit.service";
import { SupabaseService } from "../database/supabase.service";
import { AnalyticsModule, AnalyticsService } from "../analytics/analytics.module";

class UpdateSettingDto {
  @IsString() key!: string;
  value!: unknown;
}

@ApiTags("Admin")
@ApiBearerAuth()
@Controller("admin")
class AdminController {
  constructor(
    private readonly supabase: SupabaseService,
    private readonly analytics: AnalyticsService,
    private readonly audit: AuditService
  ) {}

  @Get("dashboard")
  @Roles("SUPER_ADMIN", "PLATFORM_ADMIN", "VENUE_ADMIN", "VENUE_OWNER")
  @ApiOperation({ summary: "Get real database-driven admin overview statistics" })
  async dashboard() {
    const db = this.supabase.getServiceClient();
    const [
      customersRes,
      orgsRes,
      gamezonesRes,
      cafesRes,
      eventsRes,
      tournamentsRes,
      bookingsRes,
      confirmedRes,
      cancelledRes,
      paymentsRes,
      recentBookingsRes,
      recentPaymentsRes,
      venuesOccupancyRes,
    ] = await Promise.all([
      db.from("profiles").select("id", { head: true, count: "exact" }).eq("role", "CUSTOMER"),
      db.from("organizations").select("id", { head: true, count: "exact" }).is("deleted_at", null),
      db.from("venues").select("id", { head: true, count: "exact" }).eq("venue_type", "GAMEZONE").is("deleted_at", null),
      db.from("venues").select("id", { head: true, count: "exact" }).eq("venue_type", "GAMING_CAFE").is("deleted_at", null),
      db.from("events").select("id", { head: true, count: "exact" }).is("deleted_at", null),
      db.from("tournaments").select("id", { head: true, count: "exact" }).is("deleted_at", null),
      db.from("bookings").select("id", { head: true, count: "exact" }),
      db.from("bookings").select("id", { head: true, count: "exact" }).in("status", ["CONFIRMED", "CHECKED_IN", "COMPLETED"]),
      db.from("bookings").select("id", { head: true, count: "exact" }).eq("status", "CANCELLED"),
      db.from("payments").select("amount_minor", { count: "exact" }).eq("status", "CAPTURED").limit(2000),
      db
        .from("bookings")
        .select("id,reference,customer_name_snapshot,customer_email_snapshot,status,payment_status,total_amount_minor,starts_at,created_at,venues(name)")
        .order("created_at", { ascending: false })
        .limit(10),
      db
        .from("payments")
        .select("id,booking_id,provider,provider_payment_id,amount_minor,status,captured_at,created_at")
        .order("created_at", { ascending: false })
        .limit(10),
      db
        .from("venues")
        .select("capacity,current_occupancy")
        .is("deleted_at", null)
        .limit(500),
    ]);

    const totalRevenueMinor = (paymentsRes.data ?? []).reduce(
      (sum, p) => sum + Number(p.amount_minor || 0),
      0
    );
    const totalCapacity = (venuesOccupancyRes.data ?? []).reduce(
      (sum, v) => sum + Number(v.capacity || 0),
      0
    );
    const currentOccupancy = (venuesOccupancyRes.data ?? []).reduce(
      (sum, v) => sum + Number(v.current_occupancy || 0),
      0
    );

    const analytics = await this.analytics.getPlatformAnalytics(30);

    return {
      stats: {
        totalCustomers: customersRes.count ?? 0,
        totalBusinesses: orgsRes.count ?? 0,
        totalGamezones: gamezonesRes.count ?? 0,
        totalCafes: cafesRes.count ?? 0,
        totalEvents: eventsRes.count ?? 0,
        totalTournaments: tournamentsRes.count ?? 0,
        totalBookings: bookingsRes.count ?? 0,
        confirmedBookings: confirmedRes.count ?? 0,
        cancelledBookings: cancelledRes.count ?? 0,
        totalRevenueMinor,
        capturedPaymentsCount: paymentsRes.count ?? 0,
        occupancySummary: {
          totalCapacity,
          currentOccupancy,
          averagePercentage:
            totalCapacity > 0 ? Math.min(100, Math.round((currentOccupancy / totalCapacity) * 100)) : 0,
        },
      },
      recentBookings: recentBookingsRes.data ?? [],
      recentPayments: recentPaymentsRes.data ?? [],
      bookingTrends: analytics.bookingTrends,
      popularVenues: analytics.popularVenues,
      occupancyByVenue: analytics.occupancyByVenue,
    };
  }

  @Get("users")
  @Roles("SUPER_ADMIN", "PLATFORM_ADMIN")
  @ApiOperation({ summary: "List all user accounts (customers and admins)" })
  async users(@Query("role") role?: string) {
    const db = this.supabase.getServiceClient();
    let req = db
      .from("profiles")
      .select("id,email,full_name,phone,city,role,account_status,created_at")
      .order("created_at", { ascending: false })
      .limit(200);
    if (role) req = req.eq("role", role);
    const { data, error } = await req;
    if (error) throw new BadRequestException(error.message);
    return { users: data ?? [] };
  }

  @Get("analytics")
  @Roles("SUPER_ADMIN", "PLATFORM_ADMIN")
  @ApiOperation({ summary: "Detailed platform analytics" })
  analyticsReport(@Query("days") days = "30") {
    return this.analytics.getPlatformAnalytics(Number(days) || 30);
  }

  @Get("audit-logs")
  @Roles("SUPER_ADMIN", "PLATFORM_ADMIN")
  @ApiOperation({ summary: "Recent platform audit logs" })
  async auditLogs() {
    const db = this.supabase.getServiceClient();
    const { data, error } = await db
      .from("audit_logs")
      .select("*,profiles(email,full_name)")
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw new BadRequestException(error.message);
    return { logs: data ?? [] };
  }

  @Get("settings")
  @Roles("SUPER_ADMIN", "PLATFORM_ADMIN")
  @ApiOperation({ summary: "Get platform configuration settings" })
  async getSettings() {
    const db = this.supabase.getServiceClient();
    const { data, error } = await db.from("platform_settings").select("*").order("key");
    if (error) throw new BadRequestException(error.message);
    return { settings: data ?? [] };
  }

  @Patch("settings")
  @Roles("SUPER_ADMIN")
  @ApiOperation({ summary: "Update a platform configuration setting (SUPER_ADMIN only)" })
  async updateSetting(@CurrentUser() user: AuthenticatedUser, @Body() dto: UpdateSettingDto) {
    if (user.role !== "SUPER_ADMIN") {
      throw new ForbiddenException("Only SUPER_ADMIN may update platform settings.");
    }
    const db = this.supabase.getServiceClient();
    const { data, error } = await db
      .from("platform_settings")
      .upsert(
        {
          key: dto.key,
          value: dto.value,
          updated_by: user.id,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "key" }
      )
      .select("*")
      .single();
    if (error) throw new BadRequestException(error.message);
    await this.audit.log({
      actorId: user.id,
      action: "platform.setting_updated",
      targetType: "platform_setting",
      targetId: dto.key,
      metadata: { value: dto.value },
    });
    return { setting: data };
  }
}

@Module({
  imports: [AnalyticsModule],
  controllers: [AdminController],
  providers: [AuditService],
})
export class AdminModule {}

