import { Body, Controller, Get, Injectable, Module, NotFoundException, Param, Patch, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { IsIn, IsOptional, IsString } from "class-validator";
import { APP_ROLES, ACCOUNT_STATUSES } from "@tracklyn/shared";
import { CurrentUser, Roles, type AuthenticatedUser } from "../common/auth.decorators";
import { AuditService } from "../common/audit.service";
import { paginate, PaginationQueryDto } from "../common/pagination.dto";
import { SupabaseService } from "../database/supabase.service";

class UpdateUserAdminDto {
  @IsOptional()
  @IsIn(ACCOUNT_STATUSES)
  accountStatus?: string;

  @IsOptional()
  @IsIn(APP_ROLES)
  role?: string;

  @IsOptional()
  @IsString()
  reason?: string;
}

@Injectable()
export class UsersService {
  constructor(
    private readonly supabase: SupabaseService,
    private readonly audit: AuditService
  ) {}

  async list(query: PaginationQueryDto & { role?: string }) {
    const db = this.supabase.getServiceClient();
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const from = (page - 1) * limit;
    const to = from + limit - 1;

    let req = db
      .from("profiles")
      .select(
        "id,email,full_name,phone,city,gamer_tag,membership_tier,role,account_status,created_at,updated_at",
        { count: "exact" }
      );

    if (query.role) req = req.eq("role", query.role);
    if (query.search) {
      const s = query.search.trim().replace(/[%_,]/g, "");
      req = req.or(`email.ilike.%${s}%,full_name.ilike.%${s}%,gamer_tag.ilike.%${s}%`);
    }

    const { data, error, count } = await req
      .order("created_at", { ascending: false })
      .range(from, to);
    if (error) throw new Error(error.message);
    return paginate(data ?? [], count ?? 0, page, limit);
  }

  async updateUser(actor: AuthenticatedUser, userId: string, dto: UpdateUserAdminDto) {
    const db = this.supabase.getServiceClient();
    const updates: Record<string, unknown> = {};
    if (dto.accountStatus) updates.account_status = dto.accountStatus;
    if (dto.role) {
      // Only SUPER_ADMIN can assign or alter admin roles.
      if (actor.role !== "SUPER_ADMIN") {
        throw new Error("Only a SUPER_ADMIN may change user roles.");
      }
      updates.role = dto.role;
    }
    const { data, error } = await db
      .from("profiles")
      .update(updates)
      .eq("id", userId)
      .select("id,email,full_name,role,account_status,updated_at")
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) throw new NotFoundException("User not found.");

    await this.audit.log({
      actorId: actor.id,
      action: "user.updated",
      targetType: "profile",
      targetId: userId,
      metadata: { ...updates, reason: dto.reason ?? "" },
    });
    return { user: data };
  }
}

@ApiTags("Users")
@ApiBearerAuth()
@Controller("users")
class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  @Roles("SUPER_ADMIN", "PLATFORM_ADMIN")
  @ApiOperation({ summary: "List users with pagination and search" })
  list(@Query() query: PaginationQueryDto & { role?: string }) {
    return this.users.list(query);
  }

  @Patch(":id")
  @Roles("SUPER_ADMIN", "PLATFORM_ADMIN")
  @ApiOperation({ summary: "Suspend/activate a user or change role (SUPER_ADMIN for roles)" })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: UpdateUserAdminDto
  ) {
    return this.users.updateUser(user, id, dto);
  }
}

@Module({
  controllers: [UsersController],
  providers: [UsersService, AuditService],
  exports: [UsersService],
})
export class UsersModule {}

