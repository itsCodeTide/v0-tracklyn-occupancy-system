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
  IsArray,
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
import {
  TOURNAMENT_FORMATS,
  TOURNAMENT_STATUSES,
  isPlatformAdminRole,
  slugify,
} from "@tracklyn/shared";
import { CurrentUser, Public, Roles, type AuthenticatedUser } from "../common/auth.decorators";
import { AuditService } from "../common/audit.service";
import { paginate, PaginationQueryDto } from "../common/pagination.dto";
import { SupabaseService } from "../database/supabase.service";
import { NotificationsModule } from "../notifications/notifications.module";
import { NotificationsService } from "../notifications/notifications.service";

class CreateTournamentDto {
  @IsOptional() @IsUUID() organizationId?: string;
  @IsOptional() @IsUUID() venueId?: string;
  @IsString() @MinLength(3) @MaxLength(160) title!: string;
  @IsOptional() @IsString() @MaxLength(160) slug?: string;
  @IsString() @MinLength(2) @MaxLength(80) gameType!: string;
  @IsOptional() @IsIn(TOURNAMENT_FORMATS) format?: string;
  @IsOptional() @IsString() @MaxLength(5000) description?: string;
  @IsOptional() @IsString() @MaxLength(10000) rules?: string;
  @IsOptional() @IsString() @MaxLength(300) location?: string;
  @IsDateString() startsAt!: string;
  @IsDateString() registrationDeadline!: string;
  @Type(() => Number) @IsInt() @Min(1) @Max(10000) totalSlots!: number;
  @Type(() => Number) @IsInt() @Min(0) entryFeeMinor!: number;
  @Type(() => Number) @IsInt() @Min(0) prizePoolMinor!: number;
  @Type(() => Number) @IsInt() @Min(1) @Max(100) teamSize!: number;
  @IsOptional() @IsString() imageUrl?: string;
  @IsOptional() @IsBoolean() featured?: boolean;
  @IsOptional() @IsIn(TOURNAMENT_STATUSES) status?: string;
  @IsOptional() @IsArray() scheduleJson?: unknown[];
}

class UpdateTournamentDto {
  @IsOptional() @IsString() title?: string;
  @IsOptional() @IsString() gameType?: string;
  @IsOptional() @IsIn(TOURNAMENT_FORMATS) format?: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsString() rules?: string;
  @IsOptional() @IsString() location?: string;
  @IsOptional() @IsDateString() startsAt?: string;
  @IsOptional() @IsDateString() registrationDeadline?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) totalSlots?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) entryFeeMinor?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) prizePoolMinor?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) teamSize?: number;
  @IsOptional() @IsString() imageUrl?: string;
  @IsOptional() @IsBoolean() featured?: boolean;
  @IsOptional() @IsIn(TOURNAMENT_STATUSES) status?: string;
  @IsOptional() @IsArray() scheduleJson?: unknown[];
}

class RegisterTournamentDto {
  @IsString() @MinLength(2) @MaxLength(80) gamerTag!: string;
  @IsOptional() @IsString() @MaxLength(120) teamName?: string;
  @IsOptional() @IsArray() members?: unknown[];
  @IsString() @Matches(/^[A-Za-z0-9_-]{8,128}$/) idempotencyKey!: string;
}

class RecordResultDto {
  @Type(() => Number) @IsInt() @Min(1) placement!: number;
  @IsString() @MinLength(1) @MaxLength(160) displayName!: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) prizeAwardedMinor?: number;
  @IsOptional() @IsString() notes?: string;
}

@Injectable()
export class TournamentsService {
  constructor(
    private readonly supabase: SupabaseService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService
  ) {}

  async list(
    query: PaginationQueryDto & { gameType?: string; featuredOnly?: string; includeUnpublished?: string },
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

    let req = db.from("tournaments").select("*", { count: "exact" }).is("deleted_at", null);
    if (wantAll) {
      if (!isPlatformAdminRole(user.role)) req = req.in("organization_id", user.organizationIds);
    } else {
      req = req.in("status", ["PUBLISHED", "ONGOING", "COMPLETED"]);
    }
    if (query.gameType) req = req.ilike("game_type", `%${query.gameType.trim()}%`);
    if (query.featuredOnly === "true") req = req.eq("featured", true);
    if (query.search) {
      const s = query.search.trim().replace(/[%_,]/g, "");
      req = req.or(`title.ilike.%${s}%,game_type.ilike.%${s}%,location.ilike.%${s}%`);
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
      .from("tournaments")
      .select("*,tournament_results(*),tournament_teams(id,name,members_json)")
      .eq(isUuid ? "id" : "slug", idOrSlug)
      .is("deleted_at", null)
      .maybeSingle();
    if (error) throw new BadRequestException(error.message);
    if (!data) throw new NotFoundException("Tournament not found.");

    if (!["PUBLISHED", "ONGOING", "COMPLETED"].includes(data.status)) {
      const allowed = user && (isPlatformAdminRole(user.role) || (data.organization_id && user.organizationIds.includes(data.organization_id)));
      if (!allowed) throw new NotFoundException("Tournament not found.");
    }
    return { tournament: data };
  }

  async create(user: AuthenticatedUser, dto: CreateTournamentDto) {
    const db = this.supabase.getServiceClient();
    const slug = slugify(dto.slug || dto.title);
    if (!slug) throw new BadRequestException("Invalid tournament slug.");
    const isAdmin = isPlatformAdminRole(user.role);

    const { data, error } = await db
      .from("tournaments")
      .insert({
        organization_id: dto.organizationId ?? (user.organizationIds[0] || null),
        venue_id: dto.venueId ?? null,
        title: dto.title.trim(),
        slug,
        game_type: dto.gameType.trim(),
        format: dto.format || "SINGLE_ELIMINATION",
        description: dto.description?.trim() ?? "",
        rules: dto.rules?.trim() ?? "",
        location: dto.location?.trim() ?? "",
        starts_at: dto.startsAt,
        registration_deadline: dto.registrationDeadline,
        total_slots: dto.totalSlots,
        entry_fee_minor: dto.entryFeeMinor,
        prize_pool_minor: dto.prizePoolMinor,
        team_size: dto.teamSize,
        image_url: dto.imageUrl?.trim() || null,
        featured: isAdmin ? Boolean(dto.featured) : false,
        status: isAdmin ? dto.status || "PUBLISHED" : "DRAFT",
        schedule_json: dto.scheduleJson ?? [],
        created_by: user.id,
      })
      .select("*")
      .single();

    if (error) {
      if (error.code === "23505") throw new ConflictException("A tournament with that slug already exists.");
      throw new BadRequestException(error.message);
    }

    await this.audit.log({
      actorId: user.id,
      organizationId: data.organization_id,
      action: "tournament.created",
      targetType: "tournament",
      targetId: data.id,
      metadata: { title: data.title },
    });
    return { tournament: data };
  }

  async update(user: AuthenticatedUser, id: string, dto: UpdateTournamentDto) {
    const db = this.supabase.getServiceClient();
    const { data: existing } = await db.from("tournaments").select("id,organization_id").eq("id", id).maybeSingle();
    if (!existing) throw new NotFoundException("Tournament not found.");
    if (!isPlatformAdminRole(user.role) && !(existing.organization_id && user.organizationIds.includes(existing.organization_id))) {
      throw new ForbiddenException("Access denied.");
    }

    const updates: Record<string, unknown> = {};
    if (dto.title !== undefined) updates.title = dto.title.trim();
    if (dto.gameType !== undefined) updates.game_type = dto.gameType.trim();
    if (dto.format !== undefined) updates.format = dto.format;
    if (dto.description !== undefined) updates.description = dto.description.trim();
    if (dto.rules !== undefined) updates.rules = dto.rules.trim();
    if (dto.location !== undefined) updates.location = dto.location.trim();
    if (dto.startsAt !== undefined) updates.starts_at = dto.startsAt;
    if (dto.registrationDeadline !== undefined) updates.registration_deadline = dto.registrationDeadline;
    if (dto.totalSlots !== undefined) updates.total_slots = dto.totalSlots;
    if (dto.entryFeeMinor !== undefined) updates.entry_fee_minor = dto.entryFeeMinor;
    if (dto.prizePoolMinor !== undefined) updates.prize_pool_minor = dto.prizePoolMinor;
    if (dto.teamSize !== undefined) updates.team_size = dto.teamSize;
    if (dto.imageUrl !== undefined) updates.image_url = dto.imageUrl;
    if (dto.featured !== undefined && isPlatformAdminRole(user.role)) updates.featured = dto.featured;
    if (dto.status !== undefined) updates.status = dto.status;
    if (dto.scheduleJson !== undefined) updates.schedule_json = dto.scheduleJson;

    const { data, error } = await db.from("tournaments").update(updates).eq("id", id).select("*").single();
    if (error) throw new BadRequestException(error.message);

    await this.audit.log({
      actorId: user.id,
      organizationId: existing.organization_id,
      action: "tournament.updated",
      targetType: "tournament",
      targetId: id,
      metadata: updates,
    });
    return { tournament: data };
  }

  async register(user: AuthenticatedUser, tournamentId: string, dto: RegisterTournamentDto) {
    const db = this.supabase.getServiceClient();
    const { data, error } = await db.rpc("register_for_tournament_atomic", {
      p_tournament_id: tournamentId,
      p_customer_id: user.id,
      p_gamer_tag: dto.gamerTag.trim(),
      p_idempotency_key: dto.idempotencyKey,
      p_team_name: dto.teamName?.trim() ?? null,
      p_members: dto.members ?? [],
    });
    if (error) {
      if (error.code === "23505") throw new ConflictException(error.message);
      throw new BadRequestException(error.message);
    }
    const row = Array.isArray(data) ? data[0] : data;
    await this.notifications.send({
      userId: user.id,
      kind: "TOURNAMENT",
      title: "Tournament registration confirmed",
      body: `Registration reference ${row?.registration_reference ?? ""} (${row?.status ?? ""}).`,
      dedupeKey: `trn_reg_${row?.participant_id}`,
    });
    return { participant: row };
  }

  async participants(user: AuthenticatedUser, tournamentId: string) {
    const db = this.supabase.getServiceClient();
    const { data: tr } = await db.from("tournaments").select("id,organization_id").eq("id", tournamentId).maybeSingle();
    if (!tr) throw new NotFoundException("Tournament not found.");
    if (!isPlatformAdminRole(user.role) && !(tr.organization_id && user.organizationIds.includes(tr.organization_id))) {
      throw new ForbiddenException("Access denied.");
    }
    const { data, error } = await db
      .from("tournament_participants")
      .select("*,profiles(full_name,email),tournament_teams(name)")
      .eq("tournament_id", tournamentId)
      .order("created_at", { ascending: false });
    if (error) throw new BadRequestException(error.message);
    return { participants: data ?? [] };
  }

  async recordResult(user: AuthenticatedUser, tournamentId: string, dto: RecordResultDto) {
    const db = this.supabase.getServiceClient();
    const { data, error } = await db
      .from("tournament_results")
      .upsert(
        {
          tournament_id: tournamentId,
          placement: dto.placement,
          display_name: dto.displayName.trim(),
          prize_awarded_minor: dto.prizeAwardedMinor ?? 0,
          notes: dto.notes ?? null,
        },
        { onConflict: "tournament_id,placement" }
      )
      .select("*")
      .single();
    if (error) throw new BadRequestException(error.message);
    await this.audit.log({
      actorId: user.id,
      action: "tournament.result_recorded",
      targetType: "tournament",
      targetId: tournamentId,
      metadata: { placement: dto.placement, displayName: dto.displayName },
    });
    return { result: data };
  }

  async remove(user: AuthenticatedUser, id: string) {
    if (!isPlatformAdminRole(user.role)) throw new ForbiddenException("Admin access required.");
    const db = this.supabase.getServiceClient();
    await db.from("tournaments").update({ status: "CANCELLED", deleted_at: new Date().toISOString() }).eq("id", id);
    await this.audit.log({ actorId: user.id, action: "tournament.deleted", targetType: "tournament", targetId: id });
    return { deleted: true, id };
  }
}

@ApiTags("Tournaments")
@Controller("tournaments")
class TournamentsController {
  constructor(private readonly tournaments: TournamentsService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: "List published tournaments" })
  list(
    @Query() query: PaginationQueryDto & { gameType?: string; featuredOnly?: string; includeUnpublished?: string },
    @CurrentUser() user?: AuthenticatedUser
  ) {
    return this.tournaments.list(query, user);
  }

  @Public()
  @Get(":idOrSlug")
  @ApiOperation({ summary: "Get tournament detail, teams, and results" })
  getOne(@Param("idOrSlug") idOrSlug: string, @CurrentUser() user?: AuthenticatedUser) {
    return this.tournaments.getByIdOrSlug(idOrSlug, user);
  }

  @ApiBearerAuth()
  @Post()
  @Roles("SUPER_ADMIN", "PLATFORM_ADMIN", "VENUE_ADMIN", "VENUE_OWNER")
  @ApiOperation({ summary: "Create a tournament" })
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateTournamentDto) {
    return this.tournaments.create(user, dto);
  }

  @ApiBearerAuth()
  @Patch(":id")
  @Roles("SUPER_ADMIN", "PLATFORM_ADMIN", "VENUE_ADMIN", "VENUE_OWNER")
  @ApiOperation({ summary: "Update a tournament" })
  update(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string, @Body() dto: UpdateTournamentDto) {
    return this.tournaments.update(user, id, dto);
  }

  @ApiBearerAuth()
  @Post(":id/register")
  @ApiOperation({ summary: "Atomically register for a tournament (individual or team)" })
  register(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string, @Body() dto: RegisterTournamentDto) {
    return this.tournaments.register(user, id, dto);
  }

  @ApiBearerAuth()
  @Get(":id/participants")
  @Roles("SUPER_ADMIN", "PLATFORM_ADMIN", "VENUE_ADMIN", "VENUE_OWNER")
  @ApiOperation({ summary: "List tournament participants" })
  participants(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    return this.tournaments.participants(user, id);
  }

  @ApiBearerAuth()
  @Post(":id/results")
  @Roles("SUPER_ADMIN", "PLATFORM_ADMIN", "VENUE_ADMIN", "VENUE_OWNER")
  @ApiOperation({ summary: "Record tournament placement and winner" })
  result(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string, @Body() dto: RecordResultDto) {
    return this.tournaments.recordResult(user, id, dto);
  }

  @ApiBearerAuth()
  @Delete(":id")
  @Roles("SUPER_ADMIN", "PLATFORM_ADMIN")
  @ApiOperation({ summary: "Cancel and soft-delete a tournament" })
  remove(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    return this.tournaments.remove(user, id);
  }
}

@Module({
  imports: [NotificationsModule],
  controllers: [TournamentsController],
  providers: [TournamentsService, AuditService],
  exports: [TournamentsService],
})
export class TournamentsModule {}

