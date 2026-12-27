import { Controller, Get, NotFoundException, Param, Post, Body, Headers, BadRequestException, Query, UnauthorizedException } from "@nestjs/common";
import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from "class-validator";
import { SupabaseService } from "./supabase.service";

class RatingInput {
  @IsInt() @Min(1) @Max(5) rating!: number;
  @IsOptional() @IsString() @MaxLength(2000) review = "";
}

@Controller("gamezones")
export class GamezonesController {
  constructor(private readonly supabase: SupabaseService) {}

  @Get()
  async list() {
    const { data, error } = await this.supabase.db.from("venues")
      .select("id,name,slug,description,address_line,city,state,created_at,game_titles,venue_images(storage_path,alt_text,sort_order),venue_facilities(facility),venue_ratings(rating),gaming_stations(id,status,hourly_rate_minor)")
      .eq("status", "PUBLISHED").eq("approval_status", "APPROVED").order("created_at", { ascending: false });
    if (error) throw error;
    const client = this.supabase.db;
    return { gameZones: (data ?? []).map((venue) => {
      const stations = venue.gaming_stations ?? [];
      const active = stations.filter((station) => station.status === "AVAILABLE");
      const images = [...(venue.venue_images ?? [])].sort((a, b) => a.sort_order - b.sort_order);
      const ratings = venue.venue_ratings ?? [];
      return { id: venue.id, title: venue.name, slug: venue.slug, description: venue.description, location: [venue.city, venue.address_line].filter(Boolean).join(", "), imageUrls: images[0] ? [client.storage.from("venue-images").getPublicUrl(images[0].storage_path).data.publicUrl] : [], gameName: (venue.game_titles ?? []).join(", ") || "Gaming zone", games: venue.game_titles ?? [], amenities: (venue.venue_facilities ?? []).map((item) => item.facility), totalSeats: stations.length, availableSeats: active.length, priceInr: active.length ? Math.ceil(Math.min(...active.map((station) => Number(station.hourly_rate_minor))) / 100) : 0, rating: ratings.length ? ratings.reduce((sum, item) => sum + Number(item.rating), 0) / ratings.length : 0, reviewCount: ratings.length, isFeatured: false, occupancyStatus: active.length ? "available" : "full", createdAt: venue.created_at };
    }) };
  }

  @Get("availability")
  async availability(@Query("venueId") venueId?: string, @Query("startsAt") startsAt?: string, @Query("endsAt") endsAt?: string) {
    const start = new Date(startsAt ?? "");
    const end = new Date(endsAt ?? "");
    if (!venueId || Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) throw new BadRequestException("Valid game zone and date/time range are required.");
    const client = this.supabase.db;
    const { data: venue } = await client.from("venues").select("id").eq("id", venueId).eq("status", "PUBLISHED").eq("approval_status", "APPROVED").maybeSingle();
    if (!venue) throw new NotFoundException("Game zone was not found.");
    const [{ data: stations, error }, { data: bookings, error: bookingError }] = await Promise.all([
      client.from("gaming_stations").select("id,name,station_code,category,description,hardware_specs,hourly_rate_minor,min_duration_minutes,max_duration_minutes,status").eq("venue_id", venueId).eq("status", "AVAILABLE").order("station_code"),
      client.from("bookings").select("station_id").eq("venue_id", venueId).in("status", ["PENDING_PAYMENT", "CONFIRMED", "CHECKED_IN"]).or(`status.neq.PENDING_PAYMENT,hold_expires_at.gt.${new Date().toISOString()}`).lt("starts_at", end.toISOString()).gt("ends_at", start.toISOString()),
    ]);
    if (error || bookingError) throw new BadRequestException("Could not check seat availability.");
    const occupied = new Set((bookings ?? []).map((booking) => booking.station_id));
    return { stations: (stations ?? []).map((station) => ({ ...station, available: !occupied.has(station.id) })) };
  }

  @Get(":slug")
  async get(@Param("slug") slug: string) {
    const { data, error } = await this.supabase.db.from("venues").select("*,venue_images(storage_path,alt_text,sort_order),venue_facilities(facility),gaming_stations(id,name,station_code,category,description,hardware_specs,hourly_rate_minor,min_duration_minutes,max_duration_minutes,status),venue_ratings(id,customer_name,rating,review,created_at),venue_operating_hours(weekday,opens_at,closes_at,is_closed)").eq("slug", slug).eq("status", "PUBLISHED").eq("approval_status", "APPROVED").maybeSingle();
    if (error) throw error;
    if (!data) throw new NotFoundException("Published game zone not found.");
    const images = [...(data.venue_images ?? [])].sort((a, b) => a.sort_order - b.sort_order);
    const reviews = [...(data.venue_ratings ?? [])].sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at));
    return { gameZone: { ...data, amenities: (data.venue_facilities ?? []).map((item) => item.facility), rating: reviews.length ? reviews.reduce((sum, item) => sum + Number(item.rating), 0) / reviews.length : null, reviewCount: reviews.length, imageUrl: images[0] ? this.supabase.db.storage.from("venue-images").getPublicUrl(images[0].storage_path).data.publicUrl : null, reviews } };
  }

  @Post(":slug/ratings")
  async rate(@Param("slug") slug: string, @Body() body: RatingInput, @Headers("authorization") authorization?: string) {
    if (typeof body.review !== "string") throw new BadRequestException("Review must be text.");
    const user = await this.supabase.authenticate(authorization);
    if (!user.email) throw new UnauthorizedException("A verified email address is required to rate a game zone.");
    const { data: venue } = await this.supabase.db.from("venues").select("id").eq("slug", slug).eq("status", "PUBLISHED").eq("approval_status", "APPROVED").maybeSingle();
    if (!venue) throw new NotFoundException("Published game zone not found.");
    const { data, error } = await this.supabase.db.from("venue_ratings").upsert({ venue_id: venue.id, user_id: user.id, customer_email: user.email, customer_name: String(user.user_metadata.full_name || "").slice(0, 120), rating: body.rating, review: body.review.trim() }, { onConflict: "venue_id,user_id" }).select("id,rating,review,created_at,updated_at").single();
    if (error) throw error;
    return { rating: data };
  }
}
