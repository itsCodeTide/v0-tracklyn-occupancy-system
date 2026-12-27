import { Body, Controller, Headers, Post, BadRequestException, ConflictException, ServiceUnavailableException } from "@nestjs/common";
import { IsArray, IsEmail, IsInt, IsOptional, IsString, MaxLength, Min, Max, MinLength } from "class-validator";
import { SupabaseService } from "./supabase.service";

class CreateVenueInput {
  @IsString() @MinLength(2) @MaxLength(160) name!: string;
  @IsOptional() @IsString() @MaxLength(160) slug?: string;
  @IsString() @MaxLength(120) city!: string;
  @IsOptional() @IsString() @MaxLength(300) address = "";
  @IsOptional() @IsEmail() contactEmail?: string;
  @IsOptional() @IsString() @MaxLength(32) contactPhone?: string;
  @IsOptional() @IsString() @MaxLength(2000) gameTitles = "";
  @IsOptional() @IsString() @MaxLength(2000) amenities = "";
  @IsOptional() @IsString() @MaxLength(100) timezone = "Asia/Kolkata";
  @IsString() opensAt!: string;
  @IsString() closesAt!: string;
  @IsOptional() @IsArray() @IsInt({ each: true }) @Min(0, { each: true }) @Max(6, { each: true }) closedWeekdays: number[] = [];
}

@Controller("admin/venues")
export class AdminVenuesController {
  constructor(private readonly supabase: SupabaseService) {}

  @Post()
  async create(@Body() body: CreateVenueInput, @Headers("authorization") authorization?: string) {
    const admin = await this.supabase.requireSuperAdmin(authorization);
    const slug = (body.slug?.trim() || body.name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    if (!slug || slug.length > 160) throw new BadRequestException("The game zone slug is invalid.");
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(body.opensAt) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(body.closesAt) || body.closesAt <= body.opensAt) throw new BadRequestException("Opening and closing times are invalid.");
    try { new Intl.DateTimeFormat("en", { timeZone: body.timezone }).format(); } catch { throw new BadRequestException("Use a valid IANA timezone."); }
    const gameTitles = [...new Set(body.gameTitles.split(",").map((title) => title.trim()).filter(Boolean))].slice(0, 40);
    const amenities = [...new Set(body.amenities.split(",").map((item) => item.trim()).filter(Boolean))].filter((item) => item.length <= 80).slice(0, 40);
    const client = this.supabase.db;
    const { data: organization, error: organizationError } = await client.from("organizations").insert({ name: body.name.trim(), slug: `${slug}-org`, created_by: admin.id }).select("id").single();
    if (organizationError || !organization) throw new ConflictException("Could not create the game zone organization. Check for a duplicate slug.");

    const { data: venue, error } = await client.from("venues").insert({
      organization_id: organization.id, name: body.name.trim(), slug, city: body.city.trim(), address_line: body.address.trim(),
      timezone: body.timezone, contact_email: body.contactEmail?.trim() || null, contact_phone: body.contactPhone?.trim() || null,
      status: "PUBLISHED", approval_status: "APPROVED", game_titles: gameTitles,
    }).select("id,name,slug,city,status,approval_status,created_at").single();
    if (error || !venue) {
      await client.from("organizations").delete().eq("id", organization.id);
      throw new ConflictException("Could not save the game zone. Check its unique slug and venue fields.");
    }

    const closed = new Set(body.closedWeekdays);
    const { error: hoursError } = await client.from("venue_operating_hours").insert(Array.from({ length: 7 }, (_, weekday) => closed.has(weekday) ? { venue_id: venue.id, weekday, is_closed: true, opens_at: null, closes_at: null } : { venue_id: venue.id, weekday, is_closed: false, opens_at: body.opensAt, closes_at: body.closesAt }));
    if (hoursError) {
      await client.from("venues").delete().eq("id", venue.id);
      await client.from("organizations").delete().eq("id", organization.id);
      throw new ServiceUnavailableException("Game zone opening hours could not be saved; the incomplete venue was rolled back.");
    }

    if (amenities.length) {
      const { error: facilityError } = await client.from("venue_facilities").insert(amenities.map((facility) => ({ venue_id: venue.id, facility })));
      if (facilityError) {
        await client.from("venues").delete().eq("id", venue.id);
        await client.from("organizations").delete().eq("id", organization.id);
        throw new ServiceUnavailableException("Game zone amenities could not be saved; the incomplete game zone was rolled back.");
      }
    }
    const { error: memberError } = await client.from("organization_members").insert({ organization_id: organization.id, user_id: admin.id, role: "OWNER", status: "ACTIVE" });
    if (memberError) throw new ServiceUnavailableException("Game zone saved, but its admin membership could not be recorded.");
    await client.from("audit_logs").insert({ actor_id: admin.id, organization_id: organization.id, action: "venue.registered", target_type: "venue", target_id: venue.id, metadata: { slug } });
    return { venue };
  }
}
