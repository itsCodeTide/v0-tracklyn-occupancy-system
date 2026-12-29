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
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from "class-validator";
import { Type } from "class-transformer";
import {
  APPROVAL_STATUSES,
  STATION_CATEGORIES,
  STATION_STATUSES,
  VENUE_STATUSES,
  VENUE_TYPES,
  isPlatformAdminRole,
  slugify,
} from "@tracklyn/shared";
import { CurrentUser, Public, Roles, type AuthenticatedUser } from "../common/auth.decorators";
import { AuditService } from "../common/audit.service";
import { paginate, PaginationQueryDto } from "../common/pagination.dto";
import { SupabaseService } from "../database/supabase.service";

export class VenueFilterDto extends PaginationQueryDto {
  @IsOptional() @IsString() city?: string;
  @IsOptional() @IsIn(VENUE_TYPES) venueType?: string;
  @IsOptional() @IsString() category?: string;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) minPrice?: number;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) maxPrice?: number;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) @Max(5) minRating?: number;
  @IsOptional() @IsString() availableOnly?: string;
  @IsOptional() @IsString() featuredOnly?: string;
  @IsOptional() @IsString() includeUnpublished?: string;
}

export class CreateVenueDto {
  @IsOptional() @IsUUID() organizationId?: string;
  @IsOptional() @IsIn(VENUE_TYPES) venueType?: string;
  @IsString() @MinLength(2) @MaxLength(160) name!: string;
  @IsOptional() @IsString() @MaxLength(160) slug?: string;
  @IsOptional() @IsString() @MaxLength(10000) description?: string;
  @IsOptional() @IsString() @MaxLength(300) addressLine?: string;
  @IsString() @MinLength(2) @MaxLength(120) city!: string;
  @IsOptional() @IsString() @MaxLength(120) state?: string;
  @IsOptional() @IsString() @MaxLength(24) postalCode?: string;
  @IsOptional() @IsString() timezone?: string;
  @IsOptional() @IsString() contactEmail?: string;
  @IsOptional() @IsString() contactPhone?: string;
  @IsOptional() @IsArray() @IsString({ each: true }) gameTitles?: string[];
  @IsOptional() @IsArray() @IsString({ each: true }) facilities?: string[];
  @IsOptional() @IsString() opensAt?: string;
  @IsOptional() @IsString() closesAt?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) capacity?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) baseHourlyRateMinor?: number;
  @IsOptional() @IsString() coverImageUrl?: string;
  @IsOptional() @IsBoolean() isFeatured?: boolean;
  @IsOptional() @IsIn(VENUE_STATUSES) status?: string;
  // Gamezone/Cafe extensions
  @IsOptional() @IsString() equipmentSummary?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(30) @Max(480) bookingDurationMinutes?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(30) @Max(240) slotIntervalMinutes?: number;
  @IsOptional() pcSpecs?: Record<string, unknown>;
  @IsOptional() consoleAvailability?: Record<string, unknown>;
  @IsOptional() @IsBoolean() foodBeverageEnabled?: boolean;
  @IsOptional() @IsArray() @IsString({ each: true }) services?: string[];
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) reservationLimit?: number;
}

export class UpdateVenueDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(160) name?: string;
  @IsOptional() @IsString() @MaxLength(10000) description?: string;
  @IsOptional() @IsString() @MaxLength(300) addressLine?: string;
  @IsOptional() @IsString() @MaxLength(120) city?: string;
  @IsOptional() @IsString() @MaxLength(120) state?: string;
  @IsOptional() @IsString() @MaxLength(24) postalCode?: string;
  @IsOptional() @IsString() contactEmail?: string;
  @IsOptional() @IsString() contactPhone?: string;
  @IsOptional() @IsArray() @IsString({ each: true }) gameTitles?: string[];
  @IsOptional() @IsArray() @IsString({ each: true }) facilities?: string[];
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) capacity?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) baseHourlyRateMinor?: number;
  @IsOptional() @IsString() coverImageUrl?: string;
  @IsOptional() @IsBoolean() isFeatured?: boolean;
  @IsOptional() @IsIn(VENUE_STATUSES) status?: string;
  @IsOptional() @IsIn(APPROVAL_STATUSES) approvalStatus?: string;
}

export class CreateStationDto {
  @IsString() @MinLength(1) @MaxLength(120) name!: string;
  @IsString() @MinLength(1) @MaxLength(40) stationCode!: string;
  @IsIn(STATION_CATEGORIES) category!: string;
  @IsOptional() @IsString() @MaxLength(2000) description?: string;
  @IsOptional() hardwareSpecs?: Record<string, unknown>;
  @Type(() => Number) @IsInt() @Min(0) hourlyRateMinor!: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(30) @Max(480) minDurationMinutes?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(30) @Max(720) maxDurationMinutes?: number;
  @IsOptional() @IsIn(STATION_STATUSES) status?: string;
}

@Injectable()
export class VenuesService {
  constructor(
    private readonly supabase: SupabaseService,
    private readonly audit: AuditService
  ) {}

  async list(
    query: VenueFilterDto,
    forcedType?: string,
    user?: AuthenticatedUser
  ) {
    const db = this.supabase.getServiceClient();
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const from = (page - 1) * limit;
    const to = from + limit - 1;

    const wantUnpublished =
      query.includeUnpublished === "true" &&
      user &&
      (isPlatformAdminRole(user.role) || user.organizationIds.length > 0);

    let req = db
      .from("venues")
      .select(
        "*,venue_images(id,storage_path,alt_text,sort_order),venue_facilities(facility),gaming_stations(id,status,hourly_rate_minor,category),gamezones(*),gaming_cafes(*)",
        { count: "exact" }
      )
      .is("deleted_at", null);

    if (wantUnpublished) {
      if (!isPlatformAdminRole(user.role)) {
        req = req.in("organization_id", user.organizationIds);
      }
    } else {
      req = req.eq("status", "PUBLISHED").eq("approval_status", "APPROVED");
    }

    const venueType = forcedType || query.venueType;
    if (venueType) req = req.eq("venue_type", venueType);
    if (query.city) req = req.ilike("city", `%${query.city.trim()}%`);
    if (query.featuredOnly === "true") req = req.eq("is_featured", true);
    if (query.minPrice !== undefined) req = req.gte("base_hourly_rate_minor", Math.round(query.minPrice * 100));
    if (query.maxPrice !== undefined) req = req.lte("base_hourly_rate_minor", Math.round(query.maxPrice * 100));
    if (query.minRating !== undefined) req = req.gte("rating_avg", query.minRating);
    if (query.search) {
      const s = query.search.trim().replace(/[%_,]/g, "");
      req = req.or(`name.ilike.%${s}%,city.ilike.%${s}%,address_line.ilike.%${s}%,description.ilike.%${s}%`);
    }

    const ascending = query.sortOrder === "asc";
    switch (query.sortBy) {
      case "price":
        req = req.order("base_hourly_rate_minor", { ascending });
        break;
      case "rating":
        req = req.order("rating_avg", { ascending });
        break;
      case "popularity":
        req = req.order("review_count", { ascending });
        break;
      case "featured":
        req = req.order("is_featured", { ascending: false }).order("rating_avg", { ascending: false });
        break;
      default:
        req = req.order("created_at", { ascending: false });
    }

    const { data, error, count } = await req.range(from, to);
    if (error) throw new BadRequestException(error.message);

    let items = (data ?? []).map((row) => this.normalizeVenue(row));
    if (query.availableOnly === "true") {
      items = items.filter((v) => v.capacity === 0 || v.current_occupancy < v.capacity);
    }
    return paginate(items, count ?? items.length, page, limit);
  }

  async getByIdOrSlug(idOrSlug: string, user?: AuthenticatedUser) {
    const db = this.supabase.getServiceClient();
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(idOrSlug);
    const col = isUuid ? "id" : "slug";

    const { data, error } = await db
      .from("venues")
      .select(
        "*,venue_images(id,storage_path,alt_text,sort_order),venue_facilities(facility),venue_operating_hours(*),gaming_stations(*),pricing_packages(*),gamezones(*),gaming_cafes(*)"
      )
      .eq(col, idOrSlug)
      .is("deleted_at", null)
      .maybeSingle();
    if (error) throw new BadRequestException(error.message);
    if (!data) throw new NotFoundException("Venue not found.");

    const isPubliclyVisible = data.status === "PUBLISHED" && data.approval_status === "APPROVED";
    if (!isPubliclyVisible) {
      const canView =
        user &&
        (isPlatformAdminRole(user.role) || user.organizationIds.includes(data.organization_id));
      if (!canView) throw new NotFoundException("Venue not found.");
    }

    return { venue: this.normalizeVenue(data) };
  }

  async create(user: AuthenticatedUser, dto: CreateVenueDto, forcedType?: string) {
    const db = this.supabase.getServiceClient();
    const slug = slugify(dto.slug || dto.name);
    if (!slug) throw new BadRequestException("A valid venue name or slug is required.");

    let orgId = dto.organizationId;
    if (orgId) {
      if (!isPlatformAdminRole(user.role) && !user.organizationIds.includes(orgId)) {
        throw new ForbiddenException("You cannot create venues under this business.");
      }
    } else {
      if (user.organizationIds.length > 0 && !isPlatformAdminRole(user.role)) {
        orgId = user.organizationIds[0];
      } else {
        // Create an owning business automatically for platform admins if omitted
        const { data: org, error: orgErr } = await db
          .from("organizations")
          .insert({
            name: dto.name.trim(),
            slug: `${slug}-org-${Date.now().toString(36).slice(-4)}`,
            city: dto.city.trim(),
            status: "ACTIVE",
            created_by: user.id,
            approved_by: user.id,
            approved_at: new Date().toISOString(),
          })
          .select("id")
          .single();
        if (orgErr || !org) throw new BadRequestException(orgErr?.message || "Failed to create business.");
        orgId = org.id;
        await db.from("organization_members").insert({
          organization_id: orgId,
          user_id: user.id,
          role: "OWNER",
          status: "ACTIVE",
        });
      }
    }

    const venueType = forcedType || dto.venueType || "GAMEZONE";
    const isAdmin = isPlatformAdminRole(user.role);
    const status = isAdmin ? dto.status || "PUBLISHED" : "PENDING_APPROVAL";
    const approvalStatus = isAdmin && status === "PUBLISHED" ? "APPROVED" : "PENDING";

    const { data: venue, error } = await db
      .from("venues")
      .insert({
        organization_id: orgId,
        venue_type: venueType,
        name: dto.name.trim(),
        slug,
        description: dto.description?.trim() ?? "",
        address_line: dto.addressLine?.trim() ?? "",
        city: dto.city.trim(),
        state: dto.state?.trim() ?? "",
        postal_code: dto.postalCode?.trim() ?? "",
        timezone: dto.timezone?.trim() || "Asia/Kolkata",
        contact_email: dto.contactEmail?.trim() || null,
        contact_phone: dto.contactPhone?.trim() || null,
        game_titles: dto.gameTitles ?? [],
        capacity: dto.capacity ?? 0,
        base_hourly_rate_minor: dto.baseHourlyRateMinor ?? 0,
        cover_image_url: dto.coverImageUrl?.trim() || null,
        is_featured: isAdmin ? Boolean(dto.isFeatured) : false,
        status,
        approval_status: approvalStatus,
      })
      .select("*")
      .single();

    if (error) {
      if (error.code === "23505") {
        throw new ConflictException("A venue with that slug already exists.");
      }
      throw new BadRequestException(error.message);
    }

    // Operating hours default 10:00 - 22:00 if provided or sensible defaults
    const opensAt = dto.opensAt || "10:00";
    const closesAt = dto.closesAt || "22:00";
    await db.from("venue_operating_hours").insert(
      Array.from({ length: 7 }, (_, weekday) => ({
        venue_id: venue.id,
        weekday,
        opens_at: opensAt,
        closes_at: closesAt,
        is_closed: false,
      }))
    );

    if (dto.facilities?.length) {
      await db.from("venue_facilities").insert(
        dto.facilities.map((facility) => ({ venue_id: venue.id, facility: facility.trim() }))
      );
    }

    if (venueType === "GAMEZONE") {
      await db.from("gamezones").upsert({
        venue_id: venue.id,
        max_capacity: dto.capacity ?? 0,
        equipment_summary: dto.equipmentSummary ?? "",
        booking_duration_minutes: dto.bookingDurationMinutes ?? 60,
        slot_interval_minutes: dto.slotIntervalMinutes ?? 60,
        min_price_minor: dto.baseHourlyRateMinor ?? 0,
      });
    } else if (venueType === "GAMING_CAFE") {
      await db.from("gaming_cafes").upsert({
        venue_id: venue.id,
        pc_specs: dto.pcSpecs ?? {},
        console_availability: dto.consoleAvailability ?? {},
        station_count: dto.capacity ?? 0,
        food_beverage_enabled: dto.foodBeverageEnabled ?? true,
        hourly_rate_minor: dto.baseHourlyRateMinor ?? 0,
        services: dto.services ?? [],
        reservation_limit: dto.reservationLimit ?? 20,
      });
    }

    await this.audit.log({
      actorId: user.id,
      organizationId: orgId,
      action: `venue.created.${venueType.toLowerCase()}`,
      targetType: "venue",
      targetId: venue.id,
      metadata: { name: venue.name, status },
    });

    return { venue };
  }

  async update(user: AuthenticatedUser, id: string, dto: UpdateVenueDto) {
    const db = this.supabase.getServiceClient();
    const { data: existing } = await db
      .from("venues")
      .select("id,organization_id,venue_type")
      .eq("id", id)
      .is("deleted_at", null)
      .maybeSingle();
    if (!existing) throw new NotFoundException("Venue not found.");

    const isAdmin = isPlatformAdminRole(user.role);
    if (!isAdmin && !user.organizationIds.includes(existing.organization_id)) {
      throw new ForbiddenException("You do not have permission to edit this venue.");
    }

    const updates: Record<string, unknown> = {};
    if (dto.name !== undefined) updates.name = dto.name.trim();
    if (dto.description !== undefined) updates.description = dto.description.trim();
    if (dto.addressLine !== undefined) updates.address_line = dto.addressLine.trim();
    if (dto.city !== undefined) updates.city = dto.city.trim();
    if (dto.state !== undefined) updates.state = dto.state.trim();
    if (dto.postalCode !== undefined) updates.postal_code = dto.postalCode.trim();
    if (dto.contactEmail !== undefined) updates.contact_email = dto.contactEmail.trim();
    if (dto.contactPhone !== undefined) updates.contact_phone = dto.contactPhone.trim();
    if (dto.gameTitles !== undefined) updates.game_titles = dto.gameTitles;
    if (dto.capacity !== undefined) updates.capacity = dto.capacity;
    if (dto.baseHourlyRateMinor !== undefined) updates.base_hourly_rate_minor = dto.baseHourlyRateMinor;
    if (dto.coverImageUrl !== undefined) updates.cover_image_url = dto.coverImageUrl;
    if (dto.isFeatured !== undefined && isAdmin) updates.is_featured = dto.isFeatured;
    if (dto.status !== undefined) {
      if (!isAdmin && dto.status === "SUSPENDED") {
        throw new ForbiddenException("Only platform admins can suspend venues.");
      }
      updates.status = dto.status;
    }
    if (dto.approvalStatus !== undefined && isAdmin) {
      updates.approval_status = dto.approvalStatus;
      if (dto.approvalStatus === "APPROVED" && !dto.status) updates.status = "PUBLISHED";
    }

    const { data, error } = await db
      .from("venues")
      .update(updates)
      .eq("id", id)
      .select("*")
      .single();
    if (error) throw new BadRequestException(error.message);

    if (dto.facilities !== undefined) {
      await db.from("venue_facilities").delete().eq("venue_id", id);
      if (dto.facilities.length) {
        await db.from("venue_facilities").insert(
          dto.facilities.map((facility) => ({ venue_id: id, facility: facility.trim() }))
        );
      }
    }

    await this.audit.log({
      actorId: user.id,
      organizationId: existing.organization_id,
      action: "venue.updated",
      targetType: "venue",
      targetId: id,
      metadata: updates,
    });

    return { venue: data };
  }

  async addStation(user: AuthenticatedUser, venueId: string, dto: CreateStationDto) {
    const db = this.supabase.getServiceClient();
    const { data: venue } = await db
      .from("venues")
      .select("id,organization_id,capacity")
      .eq("id", venueId)
      .is("deleted_at", null)
      .maybeSingle();
    if (!venue) throw new NotFoundException("Venue not found.");

    if (!isPlatformAdminRole(user.role) && !user.organizationIds.includes(venue.organization_id)) {
      throw new ForbiddenException("You do not have permission to manage stations for this venue.");
    }

    const { data: station, error } = await db
      .from("gaming_stations")
      .insert({
        venue_id: venueId,
        name: dto.name.trim(),
        station_code: dto.stationCode.trim().toUpperCase(),
        category: dto.category,
        description: dto.description?.trim() ?? "",
        hardware_specs: dto.hardwareSpecs ?? {},
        hourly_rate_minor: dto.hourlyRateMinor,
        min_duration_minutes: dto.minDurationMinutes ?? 60,
        max_duration_minutes: dto.maxDurationMinutes ?? 480,
        status: dto.status ?? "AVAILABLE",
      })
      .select("*")
      .single();
    if (error) {
      if (error.code === "23505") throw new ConflictException("Station code already exists at this venue.");
      throw new BadRequestException(error.message);
    }

    // Keep capacity aligned with station count when station count exceeds declared capacity.
    const { count } = await db
      .from("gaming_stations")
      .select("id", { head: true, count: "exact" })
      .eq("venue_id", venueId)
      .neq("status", "DISABLED");
    if ((count ?? 0) > (venue.capacity ?? 0)) {
      await db.from("venues").update({ capacity: count }).eq("id", venueId);
    }

    return { station };
  }

  async softDelete(user: AuthenticatedUser, id: string) {
    if (!isPlatformAdminRole(user.role)) {
      throw new ForbiddenException("Only platform admins may delete venues.");
    }
    const db = this.supabase.getServiceClient();
    const { data, error } = await db
      .from("venues")
      .update({ status: "ARCHIVED", deleted_at: new Date().toISOString() })
      .eq("id", id)
      .select("id,organization_id")
      .maybeSingle();
    if (error) throw new BadRequestException(error.message);
    if (!data) throw new NotFoundException("Venue not found.");

    await this.audit.log({
      actorId: user.id,
      organizationId: data.organization_id,
      action: "venue.deleted",
      targetType: "venue",
      targetId: id,
    });
    return { deleted: true, id };
  }

  private normalizeVenue(row: Record<string, unknown>) {
    const images = (row.venue_images as Array<{ storage_path: string }> | undefined) ?? [];
    const facilities = (row.venue_facilities as Array<{ facility: string }> | undefined) ?? [];
    const stations = (row.gaming_stations as Array<{ status: string; hourly_rate_minor: number }> | undefined) ?? [];
    const availableStations = stations.filter((s) => s.status === "AVAILABLE").length;
    const minStationPrice = stations.length
      ? Math.min(...stations.map((s) => Number(s.hourly_rate_minor)))
      : Number(row.base_hourly_rate_minor || 0);

    let coverUrl = (row.cover_image_url as string | null) ?? null;
    if (!coverUrl && images.length > 0) {
      const path = images[0].storage_path;
      coverUrl = path.startsWith("http")
        ? path
        : this.supabase.getPublicStorageUrl("venue-images", path);
    }

    return {
      ...row,
      capacity: Number(row.capacity ?? 0),
      current_occupancy: Number(row.current_occupancy ?? 0),
      cover_image_url: coverUrl,
      facilities: facilities.map((f) => f.facility),
      station_count: stations.length,
      available_station_count: availableStations,
      effective_hourly_rate_minor: Number(row.base_hourly_rate_minor || 0) || minStationPrice,
    };
  }
}

@ApiTags("Venues")
@Controller("venues")
class VenuesController {
  constructor(private readonly venues: VenuesService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: "List published venues with filters" })
  list(@Query() query: VenueFilterDto, @CurrentUser() user?: AuthenticatedUser) {
    return this.venues.list(query, undefined, user);
  }

  @Public()
  @Get(":idOrSlug")
  @ApiOperation({ summary: "Get venue detail by UUID or slug" })
  getOne(@Param("idOrSlug") idOrSlug: string, @CurrentUser() user?: AuthenticatedUser) {
    return this.venues.getByIdOrSlug(idOrSlug, user);
  }

  @ApiBearerAuth()
  @Post()
  @Roles("SUPER_ADMIN", "PLATFORM_ADMIN", "VENUE_ADMIN", "VENUE_OWNER")
  @ApiOperation({ summary: "Create a venue" })
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateVenueDto) {
    return this.venues.create(user, dto);
  }

  @ApiBearerAuth()
  @Patch(":id")
  @Roles("SUPER_ADMIN", "PLATFORM_ADMIN", "VENUE_ADMIN", "VENUE_OWNER")
  @ApiOperation({ summary: "Update a venue" })
  update(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string, @Body() dto: UpdateVenueDto) {
    return this.venues.update(user, id, dto);
  }

  @ApiBearerAuth()
  @Post(":id/stations")
  @Roles("SUPER_ADMIN", "PLATFORM_ADMIN", "VENUE_ADMIN", "VENUE_OWNER")
  @ApiOperation({ summary: "Add a gaming station to a venue" })
  addStation(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string, @Body() dto: CreateStationDto) {
    return this.venues.addStation(user, id, dto);
  }

  @ApiBearerAuth()
  @Delete(":id")
  @Roles("SUPER_ADMIN", "PLATFORM_ADMIN")
  @ApiOperation({ summary: "Soft-delete a venue" })
  remove(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    return this.venues.softDelete(user, id);
  }
}

@Module({
  controllers: [VenuesController],
  providers: [VenuesService, AuditService],
  exports: [VenuesService],
})
export class VenuesModule {}
