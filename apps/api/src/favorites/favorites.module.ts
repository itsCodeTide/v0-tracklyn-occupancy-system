import { Body, Controller, Delete, Get, Module, Param, Post } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { IsUUID } from "class-validator";
import { CurrentUser, type AuthenticatedUser } from "../common/auth.decorators";
import { SupabaseService } from "../database/supabase.service";

class ToggleFavoriteDto {
  @IsUUID()
  venueId!: string;
}

@ApiTags("Favorites")
@ApiBearerAuth()
@Controller("favorites")
class FavoritesController {
  constructor(private readonly supabase: SupabaseService) {}

  @Get()
  @ApiOperation({ summary: "List current user favorite venues" })
  async list(@CurrentUser() user: AuthenticatedUser) {
    const db = this.supabase.getServiceClient();
    const { data, error } = await db
      .from("favorites")
      .select(
        "venue_id,created_at,venues(id,name,slug,venue_type,city,address_line,cover_image_url,base_hourly_rate_minor,rating_avg,review_count,capacity,current_occupancy)"
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return { favorites: data ?? [] };
  }

  @Post()
  @ApiOperation({ summary: "Add a venue to favorites" })
  async add(@CurrentUser() user: AuthenticatedUser, @Body() dto: ToggleFavoriteDto) {
    const db = this.supabase.getServiceClient();
    const { error } = await db
      .from("favorites")
      .upsert({ user_id: user.id, venue_id: dto.venueId }, { onConflict: "user_id,venue_id" });
    if (error) throw new Error(error.message);
    return { saved: true, venueId: dto.venueId };
  }

  @Delete(":venueId")
  @ApiOperation({ summary: "Remove a venue from favorites" })
  async remove(@CurrentUser() user: AuthenticatedUser, @Param("venueId") venueId: string) {
    const db = this.supabase.getServiceClient();
    const { error } = await db
      .from("favorites")
      .delete()
      .eq("user_id", user.id)
      .eq("venue_id", venueId);
    if (error) throw new Error(error.message);
    return { saved: false, venueId };
  }
}

@Module({ controllers: [FavoritesController] })
export class FavoritesModule {}

