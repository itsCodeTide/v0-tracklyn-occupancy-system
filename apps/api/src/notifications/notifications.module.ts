import { Body, Controller, Get, Module, Param, Patch, Post } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { IsOptional, IsString, MaxLength, MinLength } from "class-validator";
import { CurrentUser, Roles, type AuthenticatedUser } from "../common/auth.decorators";
import { NotificationsService } from "./notifications.service";

class BroadcastNotificationDto {
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  title!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(2000)
  body!: string;

  @IsOptional()
  @IsString()
  kind?: "SYSTEM" | "EVENT" | "TOURNAMENT" | "BOOKING" | "PAYMENT";
}

@ApiTags("Notifications")
@ApiBearerAuth()
@Controller("notifications")
class NotificationsController {
  constructor(private readonly service: NotificationsService) {}

  @Get()
  @ApiOperation({ summary: "List current user notifications" })
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.service.listForUser(user.id);
  }

  @Patch("read-all")
  @ApiOperation({ summary: "Mark all user notifications as read" })
  markAllRead(@CurrentUser() user: AuthenticatedUser) {
    return this.service.markAllRead(user.id);
  }

  @Patch(":id/read")
  @ApiOperation({ summary: "Mark a notification as read" })
  markRead(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    return this.service.markRead(user.id, id);
  }

  @Post("broadcast")
  @Roles("SUPER_ADMIN", "PLATFORM_ADMIN")
  @ApiOperation({ summary: "Broadcast a system notification to active users" })
  broadcast(@Body() dto: BroadcastNotificationDto) {
    return this.service.broadcast(dto);
  }
}

@Module({
  controllers: [NotificationsController],
  providers: [NotificationsService],
  exports: [NotificationsService],
})
export class NotificationsModule {}

