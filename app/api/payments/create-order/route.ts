import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/server-auth";

/**
 * Catalog checkout is intentionally closed until those products have persisted
 * server-priced reservation records. Gaming zone seat checkout uses
 * /api/gamezones/reserve, which creates the database hold before an order.
 */
export async function POST(request: Request) {
  const user = await getAuthenticatedUser(request);
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  return NextResponse.json(
    { error: "This checkout is not connected to a persisted reservation. Open a gaming zone, choose seats and a time, then pay there." },
    { status: 409 }
  );
}
