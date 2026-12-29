import { Controller, Get, Module } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { PERMISSIONS } from "@tracklyn/shared";
import { Roles } from "../common/auth.decorators";

@ApiTags("Permissions")
@ApiBearerAuth()
@Controller("permissions")
class PermissionsController {
  @Get()
  @Roles("SUPER_ADMIN", "PLATFORM_ADMIN")
  @ApiOperation({ summary: "List all platform permission keys" })
  list() {
    return { permissions: Object.values(PERMISSIONS) };
  }
}

@Module({ controllers: [PermissionsController] })
export class PermissionsModule {}

