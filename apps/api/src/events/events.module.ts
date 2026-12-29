import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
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
import { Type } from "class-transformer";
import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from "class-validator";
import { EVENT_STATUSES, isPlatformAdminRole, slugify } from "@tracklyn/shared";
import { CurrentUser, Public, Roles, type AuthenticatedUser } from "../common/auth.decorators";
import { AuditService } from "../common/audit.service";
import { paginate, PaginationQueryDto } from "../common/pagination.dto";
import { SupabaseService } from "../database/supabase.service";
import { NotificationsModule } from "../notifications/notifications.module";
import { NotificationsService } from "../notifications/notifications.service";

class CreateEventDto {
  @IsOptional() @IsUUID() organizationId?: string;
  @IsOptional() @IsUUID() venueId?: string;
  @IsString() @MinLength(3) @MaxLength(160) title!: string;
  @IsOptional() @IsString() @MaxLength(160) slug?: string;
  @IsOptional() @IsString() @MaxLength(10000) description?: string;
  @IsString() @MinLength(2) @MaxLength(60) category!: string;
  @IsString() @MinLength(2) @MaxLength(300) location!: string;
  @IsDateString() startsAt!: string;
  @IsOptional() @IsDateString() endsAt?: string;
  @IsOptional() @IsDateString() registrationDeadline?: string;
  @Type(() => Number) @IsInt() @Min(0) ticketPriceMinor!: number;
  @Type(() => Number) @IsInt() @Min(1) @Max(100000) maxAttendees!: number;
  @IsOptional() @IsString() posterUrl?: string;
  @IsOptional() @IsString() @MaxLength(160) organizerName?: string;
  @IsOptional() @IsBoolean() isFeatured?: boolean;
  @IsOptional() @IsIn(EVENT_STATUSES) status?: string;
}

class UpdateEventDto {
  @IsOptional() @IsString() @MinLength(3) @MaxLength(160) title?: string;
  @IsOptional() @IsString() @MaxLength(10000) description?: string;
  @IsOptional() @IsString() category?: string;
  @IsOptional() @IsString() location?: string;
  @IsOptional() @IsDateString() startsAt?: string;
  @IsOptional() @IsDateString() endsAt?: string;
  @IsOptional() @IsDateString() registrationDeadline?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) ticketPriceMinor?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100000) maxAttendees?: number;
  @IsOptional() @IsString() posterUrl?: string;
  @IsOptional() @IsBoolean() isFeatured?: boolean;
  @IsOptional() @IsIn(EVENT_STATUSES) status?: string;
}

class RegisterEventDto {
  @Type(() => Number) @IsInt() @Min(1) @Max(20) quantity!: number;
  @IsOptional() @IsUUID() ticketId?: string;
  @IsString() @Matches(/^[A-Za-z0-9_-]{8,128}$/) idempotencyKey!: string;
}

@Injectable()
export class EventsService {
  constructor(
    private readonly supabase: SupabaseService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService
  ) {}

  async list(
    query: PaginationQueryDto & { category?: string; featuredOnly?: string; includeUnpublished?: string },
    user?: AuthenticatedUser
  ) {
    const db = this.supabase.getServiceClient();
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const from = (page - 1) * limit;
    const to = from + limit - 1;

    const wantAll =
      query.includeUnpublished === "true" &&
      user &&
      (isPlatformAdminRole(user.role) || user.organizationIds.length > 0);

    let req = db.from("events").select("*", { count: "exact" }).is("deleted_at", null);
    if (wantAll) {
      if (!isPlatformAdminRole(user.role)) req = req.in("organization_id", user.organizationIds);
    } else {
      req = req.eq("status", "PUBLISHED");
    }
    if (query.category) req = req.eq("category", query.category);
    if (query.featuredOnly === "true") req = req.eq("is_featured", true);
    if (query.search) {
      const s = query.search.trim().replace(/[%_,]/g, "");
      req = req.or(`title.ilike.%${s}%,location.ilike.%${s}%,category.ilike.%${s}%`);
    }

    const { data, error, count } = await req
      .order("starts_at", { ascending: query.sortOrder === "asc" || !query.sortOrder })
      .range(from, to);
    if (error) throw new BadRequestException(error.message);
    return paginate(data ?? [], count ?? 0, page, limit);
  }

  async getByIdOrSlug(idOrSlug: string, user?: AuthenticatedUser) {
    const db = this.supabase.getServiceClient();
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(idOrSlug);
    const { data, error } = await db
      .from("events")
      .select("*,event_tickets(*)")
      .eq(isUuid ? "id" : "slug", idOrSlug)
      .is("deleted_at", null)
      .maybeSingle();
    if (error) throw new BadRequestException(error.message);
    if (!data) throw new NotFoundException("Event not found.");
    if (data.status !== "PUBLISHED") {
      const allowed = user && (isPlatformAdminRole(user.role) || (data.organization_id && user.organizationIds.includes(data.organization_id)));
      if (!allowed) throw new NotFoundException("Event not found.");
    }
    return { event: data };
  }

  async create(user: AuthenticatedUser, dto: CreateEventDto) {
    const db = this.supabase.getServiceClient();
    const slug = slugify(dto.slug || dto.title);
    if (!slug) throw new BadRequestException("Invalid event slug.");

    const isAdmin = isPlatformAdminRole(user.role);
    const status = isAdmin ? dto.status || "PUBLISHED" : "DRAFT";

    const { data, error } = await db
      .from("events")
      .insert({
        organization_id: dto.organizationId ?? (user.organizationIds[0] || null),
        venue_id: dto.venueId ?? null,
        title: dto.title.trim(),
        slug,
        description: dto.description?.trim() ?? "",
        category: dto.category.trim(),
        location: dto.location.trim(),
        starts_at: dto.startsAt,
        ends_at: dto.endsAt ?? null,
        registration_deadline: dto.registrationDeadline ?? null,
        ticket_price_minor: dto.ticketPriceMinor,
        max_attendees: dto.maxAttendees,
        poster_url: dto.posterUrl?.trim() || null,
        organizer_name: dto.organizerName?.trim() || null,
        is_featured: isAdmin ? Boolean(dto.isFeatured) : false,
        status,
        created_by: user.id,
      })
      .select("*")
      .single();

    if (error) {
      if (error.code === "23505") throw new ConflictException("An event with that slug already exists.");
      throw new BadRequestException(error.message);
    }

    await this.audit.log({
      actorId: user.id,
      organizationId: data.organization_id,
      action: "event.created",
      targetType: "event",
      targetId: data.id,
      metadata: { title: data.title, status },
    });
    return { event: data };
  }

  async update(user: AuthenticatedUser, id: string, dto: UpdateEventDto) {
    const db = this.supabase.getServiceClient();
    const { data: existing } = await db
      .from("events")
      .select("id,organization_id")
      .eq("id", id)
      .is("deleted_at", null)
      .maybeSingle();
    if (!existing) throw new NotFoundException("Event not found.");
    if (!isPlatformAdminRole(user.role) && !(existing.organization_id && user.organizationIds.includes(existing.organization_id))) {
      throw new ForbiddenException("You cannot edit this event.");
    }

    const updates: Record<string, unknown> = {};
    if (dto.title !== undefined) updates.title = dto.title.trim();
    if (dto.description !== undefined) updates.description = dto.description.trim();
    if (dto.category !== undefined) updates.category = dto.category.trim();
    if (dto.location !== undefined) updates.location = dto.location.trim();
    if (dto.startsAt !== undefined) updates.starts_at = dto.startsAt;
    if (dto.endsAt !== undefined) updates.ends_at = dto.endsAt;
    if (dto.registrationDeadline !== undefined) updates.registration_deadline = dto.registrationDeadline;
    if (dto.ticketPriceMinor !== undefined) updates.ticket_price_minor = dto.ticketPriceMinor;
    if (dto.maxAttendees !== undefined) updates.max_attendees = dto.maxAttendees;
    if (dto.posterUrl !== undefined) updates.poster_url = dto.posterUrl;
    if (dto.isFeatured !== undefined && isPlatformAdminRole(user.role)) updates.is_featured = dto.isFeatured;
    if (dto.status !== undefined) updates.status = dto.status;

    const { data, error } = await db.from("events").update(updates).eq("id", id).select("*").single();
    if (error) throw new BadRequestException(error.message);

    await this.audit.log({
      actorId: user.id,
      organizationId: existing.organization_id,
      action: "event.updated",
      targetType: "event",
      targetId: id,
      metadata: updates,
    });
    return { event: data };
  }

  async register(user: AuthenticatedUser, eventId: string, dto: RegisterEventDto) {
    const db = this.supabase.getServiceClient();
    const { data, error } = await db.rpc("register_for_event_atomic", {
      p_event_id: eventId,
      p_customer_id: user.id,
      p_quantity: dto.quantity,
      p_idempotency_key: dto.idempotencyKey,
      p_ticket_id: dto.ticketId ?? null,
    });
    if (error) {
      if (error.code === "23505") throw new ConflictException(error.message);
      throw new BadRequestException(error.message);
    }
    const row = Array.isArray(data) ? data[0] : data;
    await this.notifications.send({
      userId: user.id,
      kind: "EVENT",
      title: "Event registration received",
      body: `Registration reference ${row?.registration_reference ?? ""} (${row?.status ?? ""}).`,
      dedupeKey: `evt_reg_${row?.registration_id}`,
    });
    return { registration: row };
  }

  async attendees(user: AuthenticatedUser, eventId: string) {
    const db = this.supabase.getServiceClient();
    const { data: ev } = await db.from("events").select("id,organization_id").eq("id", eventId).maybeSingle();
    if (!ev) throw new NotFoundException("Event not found.");
    if (!isPlatformAdminRole(user.role) && !(ev.organization_id && user.organizationIds.includes(ev.organization_id))) {
      throw new ForbiddenException("Access denied.");
    }
    const { data, error } = await db
      .from("event_registrations")
      .select("*")
      .eq("event_id", eventId)
      .order("created_at", { ascending: false });
    if (error) throw new BadRequestException(error.message);
    return { attendees: data ?? [] };
  }

  async remove(user: AuthenticatedUser, id: string) {
    if (!isPlatformAdminRole(user.role)) throw new ForbiddenException("Admin access required.");
    const db = this.supabase.getServiceClient();
    await db.from("events").update({ status: "CANCELLED", deleted_at: new Date().toISOString() }).eq("id", id);
    await this.audit.log({ actorId: user.id, action: "event.deleted", targetType: "event", targetId: id });
    return { deleted: true, id };
  }
}

@ApiTags("Events")
@Controller("events")
class EventsController {
  constructor(private readonly events: EventsService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: "List published events" })
  list(
    @Query() query: PaginationQueryDto & { category?: string; featuredOnly?: string; includeUnpublished?: string },
    @CurrentUser() user?: AuthenticatedUser
  ) {
    return this.events.list(query, user);
  }

  @Public()
  @Get(":idOrSlug")
  @ApiOperation({ summary: "Get event detail by UUID or slug" })
  getOne(@Param("idOrSlug") idOrSlug: string, @CurrentUser() user?: AuthenticatedUser) {
    return this.events.getByIdOrSlug(idOrSlug, user);
  }

  @ApiBearerAuth()
  @Post()
  @Roles("SUPER_ADMIN", "PLATFORM_ADMIN", "VENUE_ADMIN", "VENUE_OWNER")
  @ApiOperation({ summary: "Create an event" })
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateEventDto) {
    return this.events.create(user, dto);
  }

  @ApiBearerAuth()
  @Patch(":id")
  @Roles("SUPER_ADMIN", "PLATFORM_ADMIN", "VENUE_ADMIN", "VENUE_OWNER")
  @ApiOperation({ summary: "Update or publish/cancel an event" })
  update(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string, @Body() dto: UpdateEventDto) {
    return this.events.update(user, id, dto);
  }

  @ApiBearerAuth()
  @Post(":id/register")
  @ApiOperation({ summary: "Atomically register for an event" })
  register(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string, @Body() dto: RegisterEventDto) {
    return this.events.register(user, id, dto);
  }

  @ApiBearerAuth()
  @Get(":id/attendees")
  @Roles("SUPER_ADMIN", "PLATFORM_ADMIN", "VENUE_ADMIN", "VENUE_OWNER")
  @ApiOperation({ summary: "View event attendee registrations" })
  attendees(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    return this.events.attendees(user, id);
  }

  @ApiBearerAuth()
  @Delete(":id")
  @Roles("SUPER_ADMIN", "PLATFORM_ADMIN")
  @ApiOperation({ summary: "Cancel and soft-delete an event" })
  remove(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    return this.events.remove(user, id);
  }
}

@Module({
  imports: [NotificationsModule],
  controllers: [EventsController],
  providers: [EventsService, AuditService],
  exports: [EventsService],
})
export class EventsModule {}

