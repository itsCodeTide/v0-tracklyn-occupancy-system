import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Module,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { Type } from "class-transformer";
import { IsIn, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from "class-validator";
import { isPlatformAdminRole } from "@tracklyn/shared";
import { CurrentUser, Public, Roles, type AuthenticatedUser } from "../common/auth.decorators";
import { SupabaseService } from "../database/supabase.service";

class CreateReviewDto {
  @IsUUID() bookingId!: string;
  @IsUUID() venueId!: string;
  @Type(() => Number) @IsInt() @Min(1) @Max(5) rating!: number;
  @IsString() @MaxLength(5000) body!: string;
}

class ModerateReviewDto {
  @IsIn(["PENDING", "PUBLISHED", "HIDDEN"]) status!: string;
  @IsOptional() @IsString() @MaxLength(5000) ownerResponse?: string;
}

@ApiTags("Reviews")
@Controller("reviews")
class ReviewsController {
  constructor(private readonly supabase: SupabaseService) {}

  @Public()
  @Get(":venueId")
  @ApiOperation({ summary: "List published reviews for a venue" })
  async listByVenue(@Param("venueId") venueId: string) {
    const db = this.supabase.getServiceClient();
    const { data, error } = await db
      .from("reviews")
      .select("id,venue_id,rating,body,owner_response,moderation_status,created_at,profiles(full_name,avatar_path)")
      .eq("venue_id", venueId)
      .eq("moderation_status", "PUBLISHED")
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw new BadRequestException(error.message);
    return { reviews: data ?? [] };
  }

  @ApiBearerAuth()
  @Get()
  @Roles("SUPER_ADMIN", "PLATFORM_ADMIN")
  @ApiOperation({ summary: "List all reviews for moderation" })
  async listAll(@Query("status") status?: string) {
    const db = this.supabase.getServiceClient();
    let req = db
      .from("reviews")
      .select("*,venues(name,slug),profiles(full_name,email)")
      .order("created_at", { ascending: false })
      .limit(100);
    if (status) req = req.eq("moderation_status", status);
    const { data, error } = await req;
    if (error) throw new BadRequestException(error.message);
    return { reviews: data ?? [] };
  }

  @ApiBearerAuth()
  @Post()
  @ApiOperation({ summary: "Submit a review for a completed booking" })
  async create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateReviewDto) {
    const db = this.supabase.getServiceClient();
    const { data: booking } = await db
      .from("bookings")
      .select("id,customer_id,venue_id,status")
      .eq("id", dto.bookingId)
      .maybeSingle();
    if (!booking || booking.customer_id !== user.id || booking.venue_id !== dto.venueId) {
      throw new ForbiddenException("You can only review your own completed booking at this venue.");
    }
    if (booking.status !== "COMPLETED") {
      throw new BadRequestException("Only completed bookings can be reviewed.");
    }
    const { data, error } = await db
      .from("reviews")
      .insert({
        booking_id: dto.bookingId,
        customer_id: user.id,
        venue_id: dto.venueId,
        rating: dto.rating,
        body: dto.body.trim(),
        moderation_status: "PENDING",
      })
      .select("*")
      .single();
    if (error) throw new BadRequestException(error.message);
    return { review: data };
  }

  @ApiBearerAuth()
  @Patch(":id/moderate")
  @Roles("SUPER_ADMIN", "PLATFORM_ADMIN", "VENUE_ADMIN", "VENUE_OWNER")
  @ApiOperation({ summary: "Moderate a review or post owner response" })
  async moderate(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: ModerateReviewDto
  ) {
    const db = this.supabase.getServiceClient();
    const updates: Record<string, unknown> = {};
    if (dto.ownerResponse !== undefined) updates.owner_response = dto.ownerResponse.trim();
    if (isPlatformAdminRole(user.role)) updates.moderation_status = dto.status;

    const { data, error } = await db
      .from("reviews")
      .update(updates)
      .eq("id", id)
      .select("*")
      .maybeSingle();
    if (error) throw new BadRequestException(error.message);
    if (!data) throw new NotFoundException("Review not found.");
    return { review: data };
  }
}

@Module({ controllers: [ReviewsController] })
export class ReviewsModule {}

