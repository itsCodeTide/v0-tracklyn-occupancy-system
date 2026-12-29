import { Body, Controller, Delete, Get, Module, Param, Patch, Post, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { CurrentUser, Public, Roles, type AuthenticatedUser } from "../common/auth.decorators";
import {
  CreateVenueDto,
  UpdateVenueDto,
  VenueFilterDto,
  VenuesModule,
  VenuesService,
} from "../venues/venues.module";

@ApiTags("Gamezones")
@Controller("gamezones")
class GamezonesController {
  constructor(private readonly venues: VenuesService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: "List published gamezones with search, filters, and sorting" })
  list(@Query() query: VenueFilterDto, @CurrentUser() user?: AuthenticatedUser) {
    return this.venues.list(query, "GAMEZONE", user);
  }

  @Public()
  @Get(":idOrSlug")
  @ApiOperation({ summary: "Get gamezone detail by UUID or slug" })
  getOne(@Param("idOrSlug") idOrSlug: string, @CurrentUser() user?: AuthenticatedUser) {
    return this.venues.getByIdOrSlug(idOrSlug, user);
  }

  @ApiBearerAuth()
  @Post()
  @Roles("SUPER_ADMIN", "PLATFORM_ADMIN", "VENUE_ADMIN", "VENUE_OWNER")
  @ApiOperation({ summary: "Create a new gamezone" })
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateVenueDto) {
    return this.venues.create(user, dto, "GAMEZONE");
  }

  @ApiBearerAuth()
  @Patch(":id")
  @Roles("SUPER_ADMIN", "PLATFORM_ADMIN", "VENUE_ADMIN", "VENUE_OWNER")
  @ApiOperation({ summary: "Update a gamezone" })
  update(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string, @Body() dto: UpdateVenueDto) {
    return this.venues.update(user, id, dto);
  }

  @ApiBearerAuth()
  @Delete(":id")
  @Roles("SUPER_ADMIN", "PLATFORM_ADMIN")
  @ApiOperation({ summary: "Soft-delete a gamezone" })
  remove(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    return this.venues.softDelete(user, id);
  }
}

@Module({
  imports: [VenuesModule],
  controllers: [GamezonesController],
})
export class GamezonesModule {}

