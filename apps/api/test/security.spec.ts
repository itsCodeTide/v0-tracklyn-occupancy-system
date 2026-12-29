import crypto from "crypto";
import { verifyRazorpayHmac } from "../src/payments/payments.module";
import { computeOccupancyStatus, slugify, isAdminRole, isPlatformAdminRole } from "@tracklyn/shared";
import { RolesGuard } from "../src/common/roles.guard";
import { ForbiddenException, type ExecutionContext } from "@nestjs/common";
import { Reflector } from "@nestjs/core";

describe("Payment signature verification", () => {
  it("accepts a valid timing-safe HMAC-SHA256 signature", () => {
    const secret = "test_secret_key_123";
    const payload = "order_ABC|pay_XYZ";
    const sig = crypto.createHmac("sha256", secret).update(payload).digest("hex");
    expect(verifyRazorpayHmac(payload, sig, secret)).toBe(true);
  });

  it("rejects tampered payloads or wrong secrets", () => {
    const sig = crypto.createHmac("sha256", "real_secret").update("order_1|pay_1").digest("hex");
    expect(verifyRazorpayHmac("order_1|pay_2", sig, "real_secret")).toBe(false);
    expect(verifyRazorpayHmac("order_1|pay_1", sig, "wrong_secret")).toBe(false);
    expect(verifyRazorpayHmac("order_1|pay_1", "nothex", "real_secret")).toBe(false);
  });
});

describe("Shared helpers & RBAC", () => {
  it("computes occupancy status accurately", () => {
    expect(computeOccupancyStatus(20, 5)).toBe("available");
    expect(computeOccupancyStatus(20, 14)).toBe("almost-full");
    expect(computeOccupancyStatus(20, 20)).toBe("full");
    expect(computeOccupancyStatus(0, 0)).toBe("available");
  });

  it("slugifies venue names cleanly", () => {
    expect(slugify("Cyber Arena Pro — Adajan!")).toBe("cyber-arena-pro-adajan");
  });

  it("classifies admin roles correctly", () => {
    expect(isAdminRole("SUPER_ADMIN")).toBe(true);
    expect(isAdminRole("PLATFORM_ADMIN")).toBe(true);
    expect(isAdminRole("VENUE_ADMIN")).toBe(true);
    expect(isAdminRole("CUSTOMER")).toBe(false);
    expect(isPlatformAdminRole("VENUE_ADMIN")).toBe(false);
    expect(isPlatformAdminRole("PLATFORM_ADMIN")).toBe(true);
  });
});

describe("RolesGuard", () => {
  const makeCtx = (role?: string): ExecutionContext =>
    ({
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => ({ user: role ? { role } : undefined }),
      }),
    }) as unknown as ExecutionContext;

  it("allows SUPER_ADMIN on any role-protected route", () => {
    const reflector = { getAllAndOverride: () => ["PLATFORM_ADMIN"] } as unknown as Reflector;
    const guard = new RolesGuard(reflector);
    expect(guard.canActivate(makeCtx("SUPER_ADMIN"))).toBe(true);
  });

  it("blocks CUSTOMER from admin routes", () => {
    const reflector = { getAllAndOverride: () => ["SUPER_ADMIN", "PLATFORM_ADMIN"] } as unknown as Reflector;
    const guard = new RolesGuard(reflector);
    expect(() => guard.canActivate(makeCtx("CUSTOMER"))).toThrow(ForbiddenException);
  });

  it("blocks unauthenticated requests from role-protected routes", () => {
    const reflector = { getAllAndOverride: () => ["VENUE_ADMIN"] } as unknown as Reflector;
    const guard = new RolesGuard(reflector);
    expect(() => guard.canActivate(makeCtx(undefined))).toThrow(ForbiddenException);
  });
});

