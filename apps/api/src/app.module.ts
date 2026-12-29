import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { APP_GUARD } from "@nestjs/core";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import configuration from "./config/configuration";
import { DatabaseModule } from "./database/database.module";
import { AuthGuard } from "./common/auth.guard";
import { PermissionsGuard, RolesGuard } from "./common/roles.guard";
import { HealthModule } from "./health/health.module";
import { AuthModule } from "./auth/auth.module";
import { RolesModule } from "./roles/roles.module";
import { PermissionsModule } from "./permissions/permissions.module";
import { UsersModule } from "./users/users.module";
import { AdminModule } from "./admin/admin.module";
import { OrganizationsModule } from "./organizations/organizations.module";
import { VenuesModule } from "./venues/venues.module";
import { GamezonesModule } from "./gamezones/gamezones.module";
import { CafesModule } from "./cafes/cafes.module";
import { EventsModule } from "./events/events.module";
import { TournamentsModule } from "./tournaments/tournaments.module";
import { BookingsModule } from "./bookings/bookings.module";
import { AvailabilityModule } from "./availability/availability.module";
import { PaymentsModule } from "./payments/payments.module";
import { ReviewsModule } from "./reviews/reviews.module";
import { NotificationsModule } from "./notifications/notifications.module";
import { FavoritesModule } from "./favorites/favorites.module";
import { OccupancyModule } from "./occupancy/occupancy.module";
import { UploadsModule } from "./uploads/uploads.module";
import { AnalyticsModule } from "./analytics/analytics.module";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      envFilePath: [".env.local", ".env", "../../.env.local"],
    }),
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => [
        {
          ttl: config.get<number>("throttle.ttlMs") ?? 60000,
          limit: config.get<number>("throttle.limit") ?? 120,
        },
      ],
    }),
    DatabaseModule,
    HealthModule,
    AuthModule,
    RolesModule,
    PermissionsModule,
    UsersModule,
    AdminModule,
    OrganizationsModule,
    VenuesModule,
    GamezonesModule,
    CafesModule,
    EventsModule,
    TournamentsModule,
    BookingsModule,
    AvailabilityModule,
    PaymentsModule,
    ReviewsModule,
    NotificationsModule,
    FavoritesModule,
    OccupancyModule,
    UploadsModule,
    AnalyticsModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
  ],
})
export class AppModule {}

