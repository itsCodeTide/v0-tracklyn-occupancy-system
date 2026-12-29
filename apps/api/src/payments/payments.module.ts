import crypto from "crypto";
import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  Get,
  Headers,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Post,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { IsOptional, IsString, IsUUID } from "class-validator";
import { isPlatformAdminRole } from "@tracklyn/shared";
import { CurrentUser, Public, Roles, type AuthenticatedUser } from "../common/auth.decorators";
import { AuditService } from "../common/audit.service";
import { SupabaseService } from "../database/supabase.service";

class CreatePaymentOrderDto {
  @IsUUID() bookingId!: string;
  @IsOptional() @IsString() idempotencyKey?: string;
}

class VerifyPaymentDto {
  @IsUUID() bookingId!: string;
  @IsString() razorpayOrderId!: string;
  @IsString() razorpayPaymentId!: string;
  @IsString() razorpaySignature!: string;
}

export function verifyRazorpayHmac(
  payload: string,
  signatureHex: string,
  secret: string
): boolean {
  if (!payload || !signatureHex || !secret) return false;
  const expectedHex = crypto.createHmac("sha256", secret).update(payload).digest("hex");
  const expected = Buffer.from(expectedHex, "hex");
  const provided = Buffer.from(signatureHex, "hex");
  return expected.length === provided.length && crypto.timingSafeEqual(expected, provided);
}

@Injectable()
export class PaymentsService {
  constructor(
    private readonly config: ConfigService,
    private readonly supabase: SupabaseService,
    private readonly audit: AuditService
  ) {}

  private get razorpayKeyId() {
    return this.config.get<string>("payments.razorpayKeyId") || "";
  }
  private get razorpayKeySecret() {
    return this.config.get<string>("payments.razorpayKeySecret") || "";
  }
  private get webhookSecret() {
    return (
      this.config.get<string>("payments.razorpayWebhookSecret") ||
      this.razorpayKeySecret
    );
  }
  get isRazorpayConfigured(): boolean {
    return Boolean(this.razorpayKeyId && this.razorpayKeySecret);
  }

  async createOrder(user: AuthenticatedUser, dto: CreatePaymentOrderDto) {
    if (!this.isRazorpayConfigured) {
      throw new ServiceUnavailableException(
        "Razorpay payment credentials are not configured on this API server. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET."
      );
    }

    const db = this.supabase.getServiceClient();
    const { data: booking } = await db
      .from("bookings")
      .select("id,reference,customer_id,status,payment_status,total_amount_minor,currency,hold_expires_at")
      .eq("id", dto.bookingId)
      .maybeSingle();
    if (!booking) throw new NotFoundException("Booking not found.");
    if (booking.customer_id !== user.id) throw new ForbiddenException("Access denied.");
    if (booking.status !== "PENDING_PAYMENT" || booking.payment_status !== "PENDING") {
      throw new ConflictException("Booking is not awaiting payment.");
    }
    if (booking.hold_expires_at && new Date(booking.hold_expires_at) <= new Date()) {
      throw new ConflictException("Booking hold has expired. Please select your slot again.");
    }

    const auth = Buffer.from(`${this.razorpayKeyId}:${this.razorpayKeySecret}`).toString("base64");
    const response = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${auth}`,
      },
      body: JSON.stringify({
        amount: Number(booking.total_amount_minor),
        currency: booking.currency || "INR",
        receipt: booking.reference,
        notes: { bookingId: booking.id },
      }),
    });

    if (!response.ok) {
      throw new BadRequestException("Unable to create Razorpay payment order.");
    }
    const order = (await response.json()) as { id: string; amount: number; currency: string };

    const { error: rpcError } = await db.rpc("record_razorpay_order", {
      p_booking: booking.id,
      p_order: order.id,
      p_amount: Number(booking.total_amount_minor),
    });
    if (rpcError) throw new BadRequestException(rpcError.message);

    return {
      provider: "razorpay",
      mode: this.config.get<string>("payments.mode") || "test",
      keyId: this.razorpayKeyId,
      order,
    };
  }

  async verifyPayment(user: AuthenticatedUser, dto: VerifyPaymentDto) {
    if (!this.isRazorpayConfigured) {
      throw new ServiceUnavailableException("Razorpay is not configured.");
    }
    const valid = verifyRazorpayHmac(
      `${dto.razorpayOrderId}|${dto.razorpayPaymentId}`,
      dto.razorpaySignature,
      this.razorpayKeySecret
    );
    if (!valid) throw new BadRequestException("Payment signature verification failed.");

    const db = this.supabase.getServiceClient();
    const { data: booking } = await db
      .from("bookings")
      .select("id,customer_id,total_amount_minor,status,payment_status")
      .eq("id", dto.bookingId)
      .maybeSingle();
    if (!booking || booking.customer_id !== user.id) {
      throw new NotFoundException("Booking not found.");
    }

    const sha256 = crypto
      .createHash("sha256")
      .update(JSON.stringify(dto))
      .digest("hex");

    const { data: paymentId, error } = await db.rpc("record_verified_razorpay_payment", {
      p_booking: booking.id,
      p_order: dto.razorpayOrderId,
      p_payment: dto.razorpayPaymentId,
      p_amount: Number(booking.total_amount_minor),
      p_event: `verify_${dto.razorpayPaymentId}`,
      p_sha256: sha256,
    });
    if (error) throw new BadRequestException(error.message);
    return { verified: true, paymentId };
  }

  async handleWebhook(rawBody: string, signature: string | undefined, eventIdHeader: string | undefined) {
    if (!this.webhookSecret) {
      throw new ServiceUnavailableException("Payment webhook secret is not configured.");
    }
    if (!signature || !verifyRazorpayHmac(rawBody, signature, this.webhookSecret)) {
      throw new BadRequestException("Invalid webhook signature.");
    }

    const eventId = eventIdHeader || crypto.createHash("sha256").update(rawBody).digest("hex");
    const payloadSha = crypto.createHash("sha256").update(rawBody).digest("hex");
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(rawBody);
    } catch {
      throw new BadRequestException("Invalid webhook JSON body.");
    }

    const db = this.supabase.getServiceClient();
    const eventType = String(parsed.event || "unknown");

    // Idempotent webhook log
    const { data: existing } = await db
      .from("payment_webhook_events")
      .select("id,processed_at")
      .eq("provider", "RAZORPAY")
      .eq("provider_event_id", eventId)
      .maybeSingle();
    if (existing?.processed_at) {
      return { ok: true, duplicate: true };
    }

    if (eventType === "payment.captured") {
      const entity = ((parsed.payload as Record<string, unknown>)?.payment as Record<string, unknown>)
        ?.entity as Record<string, unknown> | undefined;
      if (entity?.order_id && entity?.id) {
        const orderId = String(entity.order_id);
        const paymentId = String(entity.id);
        const amount = Number(entity.amount || 0);
        const { data: paymentRow } = await db
          .from("payments")
          .select("booking_id")
          .eq("provider_order_id", orderId)
          .maybeSingle();
        if (paymentRow?.booking_id) {
          await db.rpc("record_verified_razorpay_payment", {
            p_booking: paymentRow.booking_id,
            p_order: orderId,
            p_payment: paymentId,
            p_amount: amount,
            p_event: eventId,
            p_sha256: payloadSha,
          });
        }
      }
    }

    return { ok: true };
  }

  async getPayment(user: AuthenticatedUser, id: string) {
    const db = this.supabase.getServiceClient();
    const { data, error } = await db.from("payments").select("*").eq("id", id).maybeSingle();
    if (error || !data) throw new NotFoundException("Payment not found.");
    if (data.customer_id !== user.id && !isPlatformAdminRole(user.role)) {
      throw new ForbiddenException("Access denied.");
    }
    return { payment: data };
  }

  async listAll(user: AuthenticatedUser) {
    const db = this.supabase.getServiceClient();
    if (isPlatformAdminRole(user.role)) {
      const { data } = await db
        .from("payments")
        .select("*,bookings(reference,customer_email_snapshot)")
        .order("created_at", { ascending: false })
        .limit(200);
      return { payments: data ?? [] };
    }
    const { data } = await db
      .from("payments")
      .select("*,bookings(reference)")
      .eq("customer_id", user.id)
      .order("created_at", { ascending: false })
      .limit(100);
    return { payments: data ?? [] };
  }

  async initiateRefund(user: AuthenticatedUser, paymentId: string, reason: string) {
    if (!isPlatformAdminRole(user.role)) {
      throw new ForbiddenException("Only platform admins may initiate refunds.");
    }
    const db = this.supabase.getServiceClient();
    const { data: payment } = await db.from("payments").select("*").eq("id", paymentId).maybeSingle();
    if (!payment) throw new NotFoundException("Payment not found.");
    if (payment.status !== "CAPTURED") {
      throw new ConflictException("Only captured payments can be refunded.");
    }

    const { data: refund, error } = await db
      .from("refunds")
      .insert({
        payment_id: payment.id,
        booking_id: payment.booking_id,
        amount_minor: payment.amount_minor,
        status: "PENDING",
        reason: reason.slice(0, 500),
        created_by: user.id,
      })
      .select("*")
      .single();
    if (error) throw new BadRequestException(error.message);

    await db.from("payments").update({ status: "REFUND_PENDING" }).eq("id", payment.id);
    await db.from("bookings").update({ status: "REFUND_PENDING", payment_status: "REFUND_PENDING" }).eq("id", payment.booking_id);
    await this.audit.log({
      actorId: user.id,
      action: "payment.refund_initiated",
      targetType: "payment",
      targetId: payment.id,
      metadata: { reason, refundId: refund.id },
    });
    return { refund };
  }
}

@ApiTags("Payments")
@Controller("payments")
class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @ApiBearerAuth()
  @Get()
  @ApiOperation({ summary: "List payments (all for platform admins, own for customers)" })
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.payments.listAll(user);
  }

  @ApiBearerAuth()
  @Post("create")
  @ApiOperation({ summary: "Create a Razorpay payment order for a pending booking hold" })
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreatePaymentOrderDto) {
    return this.payments.createOrder(user, dto);
  }

  @ApiBearerAuth()
  @Post("verify")
  @ApiOperation({ summary: "Verify Razorpay payment signature server-side" })
  verify(@CurrentUser() user: AuthenticatedUser, @Body() dto: VerifyPaymentDto) {
    return this.payments.verifyPayment(user, dto);
  }

  @Public()
  @Post("webhook")
  @ApiOperation({ summary: "Handle Razorpay payment webhooks with HMAC verification" })
  webhook(
    @Body() body: unknown,
    @Headers("x-razorpay-signature") signature?: string,
    @Headers("x-razorpay-event-id") eventId?: string
  ) {
    return this.payments.handleWebhook(JSON.stringify(body ?? {}), signature, eventId);
  }

  @ApiBearerAuth()
  @Get(":id")
  @ApiOperation({ summary: "Get payment record by ID" })
  getOne(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    return this.payments.getPayment(user, id);
  }

  @ApiBearerAuth()
  @Post(":id/refund")
  @Roles("SUPER_ADMIN", "PLATFORM_ADMIN")
  @ApiOperation({ summary: "Initiate a refund for a captured payment" })
  refund(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body("reason") reason = "Admin refund"
  ) {
    return this.payments.initiateRefund(user, id, reason);
  }
}

@Module({
  controllers: [PaymentsController],
  providers: [PaymentsService, AuditService],
  exports: [PaymentsService],
})
export class PaymentsModule {}

