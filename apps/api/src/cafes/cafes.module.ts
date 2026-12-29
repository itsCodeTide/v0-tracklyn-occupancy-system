import { Body, Controller, Delete, Get, Module, Param, Patch, Post, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { CurrentUser, Public, Roles, type AuthenticatedUser } from "../common/auth.decorators";
import { SupabaseService } from "../database/supabase.service";
import {
  CreateVenueDto,
  UpdateVenueDto,
  VenueFilterDto,
  VenuesModule,
  VenuesService,
} from "../venues/venues.module";

@ApiTags("Gaming Cafes")
@Controller("cafes")
class CafesController {
  constructor(
    private readonly venues: VenuesService,
    private readonly supabase: SupabaseService
  ) {}

  @Public()
  @Get()
  @ApiOperation({ summary: "List published gaming cafes" })
  list(@Query() query: VenueFilterDto, @CurrentUser() user?: AuthenticatedUser) {
    return this.venues.list(query, "GAMING_CAFE", user);
  }

  @Public()
  @Get("menu/verified")
  @ApiOperation({ summary: "List verified cafe menu items from legacy cafes table" })
  async listVerifiedMenus() {
    const db = this.supabase.getServiceClient();
    const { data, error } = await db
      .from("cafe_menu_items")
      .select("id,cafe_id,name,description,category,price_minor,is_available,cafes!inner(id,name,slug,city,status,verification_status,image_path)")
      .eq("is_available", true)
      .eq("cafes.status", "PUBLISHED")
      .eq("cafes.verification_status", "VERIFIED")
      .order("name");
    if (error) return { items: [] };
    return { items: data ?? [] };
  }

  @Public()
  @Get(":idOrSlug")
  @ApiOperation({ summary: "Get gaming cafe detail by UUID or slug" })
  getOne(@Param("idOrSlug") idOrSlug: string, @CurrentUser() user?: AuthenticatedUser) {
    return this.venues.getByIdOrSlug(idOrSlug, user);
  }

  @ApiBearerAuth()
  @Post()
  @Roles("SUPER_ADMIN", "PLATFORM_ADMIN", "VENUE_ADMIN", "VENUE_OWNER")
  @ApiOperation({ summary: "Create a new gaming cafe" })
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateVenueDto) {
    return this.venues.create(user, dto, "GAMING_CAFE");
  }

  @ApiBearerAuth()
  @Patch(":id")
  @Roles("SUPER_ADMIN", "PLATFORM_ADMIN", "VENUE_ADMIN", "VENUE_OWNER")
  @ApiOperation({ summary: "Update a gaming cafe" })
  update(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string, @Body() dto: UpdateVenueDto) {
    return this.venues.update(user, id, dto);
  }

  @ApiBearerAuth()
  @Delete(":id")
  @Roles("SUPER_ADMIN", "PLATFORM_ADMIN")
  @ApiOperation({ summary: "Soft-delete a gaming cafe" })
  remove(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    return this.venues.softDelete(user, id);
  }
}

@Module({
  imports: [VenuesModule],
  controllers: [CafesController],
})
export class CafesModule {}

