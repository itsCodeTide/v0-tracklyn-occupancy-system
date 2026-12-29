import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import {
  IsDateString,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from "class-validator";
import { BOOKING_STATUSES, isPlatformAdminRole } from "@tracklyn/shared";
import { CurrentUser, Roles, type AuthenticatedUser } from "../common/auth.decorators";
import { AuditService } from "../common/audit.service";
import { paginate, PaginationQueryDto } from "../common/pagination.dto";
import { SupabaseService } from "../database/supabase.service";
import { NotificationsModule } from "../notifications/notifications.module";
import { NotificationsService } from "../notifications/notifications.service";

class CreateBookingDto {
  @IsUUID() stationId!: string;
  @IsDateString() startsAt!: string;
  @IsDateString() endsAt!: string;
  @IsString() @Matches(/^[A-Za-z0-9_-]{8,128}$/) idempotencyKey!: string;
}

class CancelBookingDto {
  @IsOptional() @IsString() @MaxLength(500) reason?: string;
}

class AdminUpdateBookingStatusDto {
  @IsIn(BOOKING_STATUSES) status!: string;
  @IsOptional() @IsString() @MaxLength(500) reason?: string;
}

@Injectable()
export class BookingsService {
  constructor(
    private readonly supabase: SupabaseService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService
  ) {}

  async createHold(user: AuthenticatedUser, dto: CreateBookingDto) {
    // Use the user-scoped JWT client so auth.uid() matches inside the
    // PostgreSQL concurrency-safe create_booking_hold RPC (with GiST exclusion constraint!).
    const userClient = this.supabase.createUserScopedClient(user.accessToken);
    const { data, error } = await userClient.rpc("create_booking_hold", {
      p_station: dto.stationId,
      p_start: dto.startsAt,
      p_end: dto.endsAt,
      p_key: dto.idempotencyKey,
    });
    if (error) {
      if (error.code === "23P01" || error.code === "23505") {
        throw new ConflictException(error.message || "Selected slot overlaps an existing booking.");
      }
      throw new BadRequestException(error.message || "Could not create booking hold.");
    }
    const booking = Array.isArray(data) ? data[0] : data;
    await this.notifications.send({
      userId: user.id,
      kind: "BOOKING",
      title: "Booking hold created",
      body: `Hold ${booking?.booking_reference ?? ""} is reserved for 10 minutes pending confirmation.`,
      relatedBookingId: booking?.booking_id,
      dedupeKey: `bkg_hold_${booking?.booking_id}`,
    });
    return { booking };
  }

  async listAll(
    user: AuthenticatedUser,
    query: PaginationQueryDto & { status?: string; venueId?: string }
  ) {
    const db = this.supabase.getServiceClient();
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const from = (page - 1) * limit;
    const to = from + limit - 1;

    let req = db
      .from("bookings")
      .select(
        "*,venues(id,name,slug,city,organization_id),gaming_stations(id,name,station_code,category)",
        { count: "exact" }
      );

    if (!isPlatformAdminRole(user.role)) {
      if (user.organizationIds.length === 0) return paginate([], 0, page, limit);
      const { data: orgVenues } = await db
        .from("venues")
        .select("id")
        .in("organization_id", user.organizationIds);
      const venueIds = (orgVenues ?? []).map((v) => v.id);
      if (venueIds.length === 0) return paginate([], 0, page, limit);
      req = req.in("venue_id", venueIds);
    }

    if (query.status) req = req.eq("status", query.status);
    if (query.venueId) req = req.eq("venue_id", query.venueId);
    if (query.search) {
      const s = query.search.trim().replace(/[%_,]/g, "");
      req = req.or(`reference.ilike.%${s}%,customer_email_snapshot.ilike.%${s}%,customer_name_snapshot.ilike.%${s}%`);
    }

    const { data, error, count } = await req
      .order("created_at", { ascending: false })
      .range(from, to);
    if (error) throw new BadRequestException(error.message);
    return paginate(data ?? [], count ?? 0, page, limit);
  }

  async listMine(user: AuthenticatedUser) {
    const db = this.supabase.getServiceClient();
    const [stationBookings, appBookings, eventRegs, tournamentRegs] = await Promise.all([
      db
        .from("bookings")
        .select("*,venues(id,name,slug,city,address_line,cover_image_url),gaming_stations(id,name,station_code,category)")
        .eq("customer_id", user.id)
        .order("created_at", { ascending: false })
        .limit(100),
      db
        .from("app_bookings")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(100),
      db
        .from("event_registrations")
        .select("*,events(id,title,slug,starts_at,location,poster_url)")
        .eq("customer_id", user.id)
        .order("created_at", { ascending: false })
        .limit(100),
      db
        .from("tournament_participants")
        .select("*,tournaments(id,title,slug,game_type,starts_at,location,image_url)")
        .eq("customer_id", user.id)
        .order("created_at", { ascending: false })
        .limit(100),
    ]);

    return {
      bookings: stationBookings.data ?? [],
      seatBookings: appBookings.data ?? [],
      eventRegistrations: eventRegs.data ?? [],
      tournamentRegistrations: tournamentRegs.data ?? [],
    };
  }

  async getById(user: AuthenticatedUser, id: string) {
    const db = this.supabase.getServiceClient();
    const { data, error } = await db
      .from("bookings")
      .select(
        "*,venues(id,name,slug,city,address_line,organization_id,cover_image_url),gaming_stations(id,name,station_code,category,hardware_specs),booking_status_history(*),payments(*)"
      )
      .eq("id", id)
      .maybeSingle();
    if (error) throw new BadRequestException(error.message);
    if (!data) throw new NotFoundException("Booking not found.");

    const isOwner = data.customer_id === user.id;
    const isAdmin = isPlatformAdminRole(user.role);
    const orgId = (data.venues as { organization_id?: string } | null)?.organization_id;
    const isOrgMember = Boolean(orgId && user.organizationIds.includes(orgId));
    if (!isOwner && !isAdmin && !isOrgMember) {
      throw new ForbiddenException("You do not have access to this booking.");
    }
    return { booking: data };
  }

  async cancel(user: AuthenticatedUser, id: string, dto: CancelBookingDto) {
    const db = this.supabase.getServiceClient();
    const { data: booking } = await db
      .from("bookings")
      .select("*,venues(organization_id)")
      .eq("id", id)
      .maybeSingle();
    if (!booking) throw new NotFoundException("Booking not found.");

    const orgId = (booking.venues as { organization_id?: string } | null)?.organization_id;
    const canCancel =
      booking.customer_id === user.id ||
      isPlatformAdminRole(user.role) ||
      Boolean(orgId && user.organizationIds.includes(orgId));
    if (!canCancel) throw new ForbiddenException("You cannot cancel this booking.");

    if (!["PENDING_PAYMENT", "CONFIRMED"].includes(booking.status)) {
      throw new ConflictException(`Cannot cancel a booking in status ${booking.status}.`);
    }

    const nextPaymentStatus = booking.payment_status === "PAID" ? "REFUND_PENDING" : booking.payment_status;
    const { data: updated, error } = await db
      .from("bookings")
      .update({
        status: "CANCELLED",
        payment_status: nextPaymentStatus,
        hold_expires_at: null,
        cancellation_reason: dto.reason?.trim() || "Cancelled by user",
      })
      .eq("id", id)
      .select("*")
      .single();
    if (error) throw new BadRequestException(error.message);

    await db.from("booking_status_history").insert({
      booking_id: id,
      old_status: booking.status,
      new_status: "CANCELLED",
      changed_by: user.id,
      reason: dto.reason?.trim() || "Cancelled",
    });

    await this.audit.log({
      actorId: user.id,
      organizationId: orgId,
      action: "booking.cancelled",
      targetType: "booking",
      targetId: id,
      metadata: { reason: dto.reason ?? "", previousStatus: booking.status },
    });

    await this.notifications.send({
      userId: booking.customer_id,
      kind: "BOOKING",
      title: "Booking cancelled",
      body: `Booking ${booking.reference} has been cancelled.`,
      relatedBookingId: id,
    });
    return { booking: updated };
  }

  async updateStatus(user: AuthenticatedUser, id: string, dto: AdminUpdateBookingStatusDto) {
    const db = this.supabase.getServiceClient();
    const { data: booking } = await db
      .from("bookings")
      .select("*,venues(organization_id)")
      .eq("id", id)
      .maybeSingle();
    if (!booking) throw new NotFoundException("Booking not found.");

    const orgId = (booking.venues as { organization_id?: string } | null)?.organization_id;
    if (!isPlatformAdminRole(user.role) && !(orgId && user.organizationIds.includes(orgId))) {
      throw new ForbiddenException("Access denied.");
    }

    const { data: updated, error } = await db
      .from("bookings")
      .update({
        status: dto.status,
        hold_expires_at: dto.status === "PENDING_PAYMENT" ? booking.hold_expires_at : null,
      })
      .eq("id", id)
      .select("*")
      .single();
    if (error) throw new BadRequestException(error.message);

    await db.from("booking_status_history").insert({
      booking_id: id,
      old_status: booking.status,
      new_status: dto.status,
      changed_by: user.id,
      reason: dto.reason?.trim() || `Status changed by ${user.role}`,
    });

    await this.audit.log({
      actorId: user.id,
      organizationId: orgId,
      action: "booking.status_updated",
      targetType: "booking",
      targetId: id,
      metadata: { oldStatus: booking.status, newStatus: dto.status, reason: dto.reason ?? "" },
    });

    await this.notifications.send({
      userId: booking.customer_id,
      kind: "BOOKING",
      title: `Booking ${dto.status.toLowerCase().replace("_", " ")}`,
      body: `Your booking ${booking.reference} status is now ${dto.status}.`,
      relatedBookingId: id,
    });
    return { booking: updated };
  }

  async expireStaleHolds() {
    const db = this.supabase.getServiceClient();
    const { data, error } = await db
      .from("bookings")
      .update({ status: "EXPIRED", payment_status: "FAILED", hold_expires_at: null })
      .eq("status", "PENDING_PAYMENT")
      .lte("hold_expires_at", new Date().toISOString())
      .select("id");
    if (error) throw new BadRequestException(error.message);
    return { expiredCount: data?.length ?? 0 };
  }
}

@ApiTags("Bookings")
@ApiBearerAuth()
@Controller("bookings")
class BookingsController {
  constructor(private readonly bookings: BookingsService) {}

  @Post()
  @ApiOperation({ summary: "Create a concurrency-safe booking hold (GiST exclusion protected)" })
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateBookingDto) {
    return this.bookings.createHold(user, dto);
  }

  @Get("my")
  @ApiOperation({ summary: "Get current customer bookings, event registrations, and tournament entries" })
  mine(@CurrentUser() user: AuthenticatedUser) {
    return this.bookings.listMine(user);
  }

  @Get()
  @Roles("SUPER_ADMIN", "PLATFORM_ADMIN", "VENUE_ADMIN", "VENUE_OWNER")
  @ApiOperation({ summary: "List bookings (scoped for VENUE_ADMIN)" })
  listAll(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: PaginationQueryDto & { status?: string; venueId?: string }
  ) {
    return this.bookings.listAll(user, query);
  }

  @Get(":id")
  @ApiOperation({ summary: "Get booking detail and status history" })
  getOne(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    return this.bookings.getById(user, id);
  }

  @Patch(":id/cancel")
  @ApiOperation({ summary: "Cancel an eligible booking" })
  cancel(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string, @Body() dto: CancelBookingDto) {
    return this.bookings.cancel(user, id, dto);
  }

  @Patch(":id/status")
  @Roles("SUPER_ADMIN", "PLATFORM_ADMIN", "VENUE_ADMIN", "VENUE_OWNER")
  @ApiOperation({ summary: "Update booking status (admin/venue admin)" })
  updateStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: AdminUpdateBookingStatusDto
  ) {
    return this.bookings.updateStatus(user, id, dto);
  }

  @Post("expire-holds")
  @Roles("SUPER_ADMIN", "PLATFORM_ADMIN")
  @ApiOperation({ summary: "Expire overdue pending booking holds" })
  expireHolds() {
    return this.bookings.expireStaleHolds();
  }
}

@Module({
  imports: [NotificationsModule],
  controllers: [BookingsController],
  providers: [BookingsService, AuditService],
  exports: [BookingsService],
})
export class BookingsModule {}

