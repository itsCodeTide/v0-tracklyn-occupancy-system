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
import { IsEmail, IsIn, IsOptional, IsString, IsUUID, MaxLength, MinLength } from "class-validator";
import { ORGANIZATION_STATUSES, isPlatformAdminRole, slugify } from "@tracklyn/shared";
import { CurrentUser, Roles, type AuthenticatedUser } from "../common/auth.decorators";
import { AuditService } from "../common/audit.service";
import { paginate, PaginationQueryDto } from "../common/pagination.dto";
import { SupabaseService } from "../database/supabase.service";

class CreateBusinessDto {
  @IsString() @MinLength(2) @MaxLength(160) name!: string;
  @IsOptional() @IsString() @MaxLength(160) slug?: string;
  @IsOptional() @IsString() @MaxLength(4000) description?: string;
  @IsOptional() @IsEmail() contactEmail?: string;
  @IsOptional() @IsString() @MaxLength(32) contactPhone?: string;
  @IsOptional() @IsString() @MaxLength(120) city?: string;
  @IsOptional() @IsIn(ORGANIZATION_STATUSES) status?: string;
}

class UpdateBusinessDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(160) name?: string;
  @IsOptional() @IsString() @MaxLength(4000) description?: string;
  @IsOptional() @IsEmail() contactEmail?: string;
  @IsOptional() @IsString() @MaxLength(32) contactPhone?: string;
  @IsOptional() @IsString() @MaxLength(120) city?: string;
  @IsOptional() @IsIn(ORGANIZATION_STATUSES) status?: string;
}

class AssignMemberDto {
  @IsEmail() email!: string;
  @IsIn(["OWNER", "ADMIN", "MANAGER", "STAFF"]) role!: string;
}

@Injectable()
export class OrganizationsService {
  constructor(
    private readonly supabase: SupabaseService,
    private readonly audit: AuditService
  ) {}

  async list(user: AuthenticatedUser, query: PaginationQueryDto & { status?: string }) {
    const db = this.supabase.getServiceClient();
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const from = (page - 1) * limit;
    const to = from + limit - 1;

    let req = db
      .from("organizations")
      .select("*,organization_members(user_id,role,status,profiles(email,full_name))", {
        count: "exact",
      })
      .is("deleted_at", null);

    if (!isPlatformAdminRole(user.role)) {
      if (user.organizationIds.length === 0) return paginate([], 0, page, limit);
      req = req.in("id", user.organizationIds);
    }
    if (query.status) req = req.eq("status", query.status);
    if (query.search) {
      const s = query.search.trim().replace(/[%_,]/g, "");
      req = req.or(`name.ilike.%${s}%,city.ilike.%${s}%,slug.ilike.%${s}%`);
    }

    const { data, error, count } = await req
      .order("created_at", { ascending: false })
      .range(from, to);
    if (error) throw new BadRequestException(error.message);
    return paginate(data ?? [], count ?? 0, page, limit);
  }

  async getById(user: AuthenticatedUser, id: string) {
    if (!isPlatformAdminRole(user.role) && !user.organizationIds.includes(id)) {
      throw new ForbiddenException("You do not have access to this business.");
    }
    const db = this.supabase.getServiceClient();
    const { data, error } = await db
      .from("organizations")
      .select("*,organization_members(user_id,role,status,profiles(id,email,full_name,role)),venues(id,name,slug,venue_type,status,approval_status,city)")
      .eq("id", id)
      .is("deleted_at", null)
      .maybeSingle();
    if (error) throw new BadRequestException(error.message);
    if (!data) throw new NotFoundException("Business not found.");
    return { business: data };
  }

  async create(user: AuthenticatedUser, dto: CreateBusinessDto) {
    const db = this.supabase.getServiceClient();
    const slug = slugify(dto.slug || dto.name);
    if (!slug) throw new BadRequestException("A valid business name or slug is required.");

    const status = isPlatformAdminRole(user.role) ? dto.status || "ACTIVE" : "PENDING";
    const { data, error } = await db
      .from("organizations")
      .insert({
        name: dto.name.trim(),
        slug,
        description: dto.description?.trim() ?? "",
        contact_email: dto.contactEmail?.trim() ?? null,
        contact_phone: dto.contactPhone?.trim() ?? null,
        city: dto.city?.trim() ?? "",
        status,
        created_by: user.id,
        approved_by: status === "ACTIVE" ? user.id : null,
        approved_at: status === "ACTIVE" ? new Date().toISOString() : null,
      })
      .select("*")
      .single();

    if (error) {
      if (error.code === "23505") {
        throw new ConflictException("A business with that slug already exists.");
      }
      throw new BadRequestException(error.message);
    }

    await db.from("organization_members").insert({
      organization_id: data.id,
      user_id: user.id,
      role: "OWNER",
      status: "ACTIVE",
      invited_by: user.id,
    });

    await this.audit.log({
      actorId: user.id,
      organizationId: data.id,
      action: "business.created",
      targetType: "organization",
      targetId: data.id,
      metadata: { name: data.name, status },
    });
    return { business: data };
  }

  async update(user: AuthenticatedUser, id: string, dto: UpdateBusinessDto) {
    if (!isPlatformAdminRole(user.role) && !user.organizationIds.includes(id)) {
      throw new ForbiddenException("You do not have access to this business.");
    }
    const db = this.supabase.getServiceClient();
    const updates: Record<string, unknown> = {};
    if (dto.name !== undefined) updates.name = dto.name.trim();
    if (dto.description !== undefined) updates.description = dto.description.trim();
    if (dto.contactEmail !== undefined) updates.contact_email = dto.contactEmail.trim();
    if (dto.contactPhone !== undefined) updates.contact_phone = dto.contactPhone.trim();
    if (dto.city !== undefined) updates.city = dto.city.trim();
    if (dto.status !== undefined) {
      if (!isPlatformAdminRole(user.role)) {
        throw new ForbiddenException("Only platform admins may change business status.");
      }
      updates.status = dto.status;
      if (dto.status === "ACTIVE") {
        updates.approved_by = user.id;
        updates.approved_at = new Date().toISOString();
      }
    }

    const { data, error } = await db
      .from("organizations")
      .update(updates)
      .eq("id", id)
      .is("deleted_at", null)
      .select("*")
      .maybeSingle();
    if (error) throw new BadRequestException(error.message);
    if (!data) throw new NotFoundException("Business not found.");

    await this.audit.log({
      actorId: user.id,
      organizationId: id,
      action: "business.updated",
      targetType: "organization",
      targetId: id,
      metadata: updates,
    });
    return { business: data };
  }

  async assignMember(user: AuthenticatedUser, organizationId: string, dto: AssignMemberDto) {
    if (!isPlatformAdminRole(user.role)) {
      throw new ForbiddenException("Only platform admins can assign venue administrators.");
    }
    const db = this.supabase.getServiceClient();
    const { data: profile } = await db
      .from("profiles")
      .select("id,email,role")
      .ilike("email", dto.email.trim())
      .maybeSingle();
    if (!profile) throw new NotFoundException("No user account found with that email.");

    const { error } = await db.from("organization_members").upsert(
      {
        organization_id: organizationId,
        user_id: profile.id,
        role: dto.role,
        status: "ACTIVE",
        invited_by: user.id,
      },
      { onConflict: "organization_id,user_id" }
    );
    if (error) throw new BadRequestException(error.message);

    // Promote CUSTOMER to VENUE_ADMIN securely when assigned to manage a business.
    if (profile.role === "CUSTOMER" && ["OWNER", "ADMIN", "MANAGER"].includes(dto.role)) {
      await db.from("profiles").update({ role: "VENUE_ADMIN" }).eq("id", profile.id);
    }

    await this.audit.log({
      actorId: user.id,
      organizationId,
      action: "business.member_assigned",
      targetType: "organization_member",
      targetId: profile.id,
      metadata: { email: profile.email, role: dto.role },
    });
    return { assigned: true, userId: profile.id, role: dto.role };
  }

  async softDelete(user: AuthenticatedUser, id: string) {
    if (user.role !== "SUPER_ADMIN") {
      throw new ForbiddenException("Only a SUPER_ADMIN may delete businesses.");
    }
    const db = this.supabase.getServiceClient();
    const { data, error } = await db
      .from("organizations")
      .update({ status: "ARCHIVED", deleted_at: new Date().toISOString() })
      .eq("id", id)
      .select("id,name,status")
      .maybeSingle();
    if (error) throw new BadRequestException(error.message);
    if (!data) throw new NotFoundException("Business not found.");

    await this.audit.log({
      actorId: user.id,
      organizationId: id,
      action: "business.deleted",
      targetType: "organization",
      targetId: id,
    });
    return { deleted: true, id };
  }
}

@ApiTags("Businesses")
@ApiBearerAuth()
@Controller("businesses")
class OrganizationsController {
  constructor(private readonly orgs: OrganizationsService) {}

  @Get()
  @Roles("SUPER_ADMIN", "PLATFORM_ADMIN", "VENUE_ADMIN", "VENUE_OWNER")
  @ApiOperation({ summary: "List businesses (scoped for VENUE_ADMIN)" })
  list(@CurrentUser() user: AuthenticatedUser, @Query() query: PaginationQueryDto & { status?: string }) {
    return this.orgs.list(user, query);
  }

  @Get(":id")
  @Roles("SUPER_ADMIN", "PLATFORM_ADMIN", "VENUE_ADMIN", "VENUE_OWNER")
  @ApiOperation({ summary: "Get business details and members" })
  getOne(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    return this.orgs.getById(user, id);
  }

  @Post()
  @Roles("SUPER_ADMIN", "PLATFORM_ADMIN")
  @ApiOperation({ summary: "Register a new business" })
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateBusinessDto) {
    return this.orgs.create(user, dto);
  }

  @Patch(":id")
  @Roles("SUPER_ADMIN", "PLATFORM_ADMIN", "VENUE_ADMIN", "VENUE_OWNER")
  @ApiOperation({ summary: "Update business details, approve, reject, or suspend" })
  update(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string, @Body() dto: UpdateBusinessDto) {
    return this.orgs.update(user, id, dto);
  }

  @Post(":id/members")
  @Roles("SUPER_ADMIN", "PLATFORM_ADMIN")
  @ApiOperation({ summary: "Assign a venue administrator to a business" })
  assignMember(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string, @Body() dto: AssignMemberDto) {
    return this.orgs.assignMember(user, id, dto);
  }

  @Delete(":id")
  @Roles("SUPER_ADMIN")
  @ApiOperation({ summary: "Soft-delete (archive) a business" })
  remove(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    return this.orgs.softDelete(user, id);
  }
}

@Module({
  controllers: [OrganizationsController],
  providers: [OrganizationsService, AuditService],
  exports: [OrganizationsService],
})
export class OrganizationsModule {}

