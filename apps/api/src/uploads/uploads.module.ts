import {
  BadRequestException,
  Controller,
  Module,
  Param,
  Post,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from "@nestjs/swagger";
import { CurrentUser, Roles, type AuthenticatedUser } from "../common/auth.decorators";
import { SupabaseService } from "../database/supabase.service";

const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const ALLOWED_BUCKETS = new Set(["venue-images", "cafe-images", "event-posters", "avatars"]);
const MAX_FILE_BYTES = 5 * 1024 * 1024;

@ApiTags("Uploads")
@ApiBearerAuth()
@Controller("uploads")
class UploadsController {
  constructor(private readonly supabase: SupabaseService) {}

  @Post(":bucket")
  @Roles("SUPER_ADMIN", "PLATFORM_ADMIN", "VENUE_ADMIN", "VENUE_OWNER")
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: MAX_FILE_BYTES } }))
  @ApiConsumes("multipart/form-data")
  @ApiOperation({ summary: "Upload validated image (JPG/PNG/WebP up to 5MB) to Supabase Storage" })
  async uploadImage(
    @CurrentUser() user: AuthenticatedUser,
    @Param("bucket") bucket: string,
    @UploadedFile() file?: Express.Multer.File
  ) {
    if (!ALLOWED_BUCKETS.has(bucket)) {
      throw new BadRequestException("Unsupported upload bucket.");
    }
    if (!file) throw new BadRequestException("Image file is required.");
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      throw new BadRequestException("Only JPG, PNG, and WebP images are permitted.");
    }
    if (file.size > MAX_FILE_BYTES) {
      throw new BadRequestException("Image exceeds maximum size of 5 MB.");
    }

    const ext = file.mimetype === "image/png" ? "png" : file.mimetype === "image/webp" ? "webp" : "jpg";
    const path = `${user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

    const db = this.supabase.getServiceClient();
    const { error } = await db.storage.from(bucket).upload(path, file.buffer, {
      contentType: file.mimetype,
      upsert: false,
    });
    if (error) throw new BadRequestException(`Storage upload failed: ${error.message}`);

    const publicUrl = this.supabase.getPublicStorageUrl(bucket, path);
    return { bucket, path, publicUrl };
  }
}

@Module({ controllers: [UploadsController] })
export class UploadsModule {}

