import { Controller, Get, Module } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { APP_ROLES, ROLE_DEFAULT_PERMISSIONS } from "@tracklyn/shared";
import { Roles } from "../common/auth.decorators";

@ApiTags("Roles")
@ApiBearerAuth()
@Controller("roles")
class RolesController {
  @Get()
  @Roles("SUPER_ADMIN", "PLATFORM_ADMIN")
  @ApiOperation({ summary: "List available roles and their default permissions" })
  list() {
    return {
      roles: APP_ROLES.map((role) => ({
        key: role,
        permissions: ROLE_DEFAULT_PERMISSIONS[role],
      })),
    };
  }
}

@Module({ controllers: [RolesController] })
export class RolesModule {}

