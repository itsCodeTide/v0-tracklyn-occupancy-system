import { Injectable, Logger } from "@nestjs/common";
import type { NotificationKind } from "@tracklyn/shared";
import { SupabaseService } from "../database/supabase.service";

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(private readonly supabase: SupabaseService) {}

  async listForUser(userId: string) {
    const db = this.supabase.getServiceClient();
    const { data, error } = await db
      .from("notifications")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw new Error(error.message);
    return { notifications: data ?? [] };
  }

  async markRead(userId: string, notificationId: string) {
    const db = this.supabase.getServiceClient();
    const { data, error } = await db
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("id", notificationId)
      .eq("user_id", userId)
      .select("*")
      .maybeSingle();
    if (error) throw new Error(error.message);
    return { notification: data };
  }

  async markAllRead(userId: string) {
    const db = this.supabase.getServiceClient();
    await db
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("user_id", userId)
      .is("read_at", null);
    return { success: true };
  }

  async send(params: {
    userId: string;
    kind: NotificationKind;
    title: string;
    body: string;
    relatedBookingId?: string;
    dedupeKey?: string;
  }) {
    try {
      const db = this.supabase.getServiceClient();
      const { error } = await db.from("notifications").upsert(
        {
          user_id: params.userId,
          kind: params.kind,
          title: params.title.slice(0, 160),
          body: params.body.slice(0, 2000),
          related_booking_id: params.relatedBookingId ?? null,
          dedupe_key: params.dedupeKey ?? null,
        },
        { onConflict: "user_id,dedupe_key", ignoreDuplicates: true }
      );
      if (error) {
        this.logger.warn(`Failed to send notification: ${error.message}`);
      }
    } catch (err) {
      this.logger.warn(`Notification exception: ${err instanceof Error ? err.message : err}`);
    }
  }

  async broadcast(params: { title: string; body: string; kind?: NotificationKind }) {
    const db = this.supabase.getServiceClient();
    const { data: users } = await db
      .from("profiles")
      .select("id")
      .eq("account_status", "ACTIVE")
      .limit(500);
    if (!users?.length) return { sent: 0 };

    const rows = users.map((u) => ({
      user_id: u.id,
      kind: params.kind || "SYSTEM",
      title: params.title.slice(0, 160),
      body: params.body.slice(0, 2000),
    }));
    const { error } = await db.from("notifications").insert(rows);
    if (error) throw new Error(error.message);
    return { sent: rows.length };
  }
}

