import { Injectable, Logger } from "@nestjs/common";
import { SupabaseService } from "../database/supabase.service";

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly supabase: SupabaseService) {}

  async log(params: {
    actorId: string | null;
    organizationId?: string | null;
    action: string;
    targetType: string;
    targetId?: string | null;
    metadata?: Record<string, unknown>;
  }): Promise<void> {
    try {
      const db = this.supabase.getServiceClient();
      const { error } = await db.from("audit_logs").insert({
        actor_id: params.actorId,
        organization_id: params.organizationId ?? null,
        action: params.action.slice(0, 120),
        target_type: params.targetType.slice(0, 80),
        target_id: params.targetId ?? null,
        metadata: params.metadata ?? {},
      });
      if (error) {
        this.logger.warn(`Audit log write failed (${params.action}): ${error.message}`);
      }
    } catch (err) {
      this.logger.warn(
        `Audit log exception (${params.action}): ${err instanceof Error ? err.message : err}`
      );
    }
  }
}

