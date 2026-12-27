import { Module } from "@nestjs/common";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { APP_GUARD } from "@nestjs/core";
import { AuthController } from "./auth.controller";
import { GamezonesController } from "./gamezones.controller";
import { AdminVenuesController } from "./admin-venues.controller";
import { SupabaseService } from "./supabase.service";

@Module({
  imports: [ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }])],
  controllers: [AuthController, GamezonesController, AdminVenuesController],
  providers: [SupabaseService, { provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
