import { Controller, Get } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { Public } from "../common/auth.decorators";
import { SupabaseService } from "../database/supabase.service";

@ApiTags("Health")
@Controller()
export class HealthController {
  constructor(private readonly supabase: SupabaseService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: "API root info" })
  root() {
    return {
      service: "tracklyn-api",
      version: "3.0.0",
      status: "running",
      docs: "/api/docs",
      health: "/health",
      frontend: "http://localhost:3000",
    };
  }

  @Public()
  @Get("health")
  @ApiOperation({ summary: "API and database health check" })
  async check() {
    const db = await this.supabase.checkConnection();
    return {
      status: db.connected ? "ok" : "degraded",
      service: "tracklyn-api",
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
      database: db,
    };
  }
}

