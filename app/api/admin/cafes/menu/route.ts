import { NextResponse } from "next/server";
import { getAdminContext } from "@/lib/server-auth";
import { writeAdminEvent } from "@/lib/admin-events";

const categories = ["snacks", "beverages", "combos", "meals", "other"] as const;

export async function GET(request: Request) {
  const admin = await getAdminContext(request);
  if ("error" in admin) return NextResponse.json({ error: admin.error }, { status: admin.status });
  const cafeId = new URL(request.url).searchParams.get("cafeId");
  if (!cafeId) return NextResponse.json({ error: "Cafe ID is required." }, { status: 400 });
  const { data, error } = await admin.client.from("cafe_menu_items").select("id,cafe_id,name,description,category,price_minor,is_available").eq("cafe_id", cafeId).order("name");
  if (error) return NextResponse.json({ error: "Could not load cafe menu." }, { status: 503 });
  return NextResponse.json({ items: data });
}

export async function POST(request: Request) {
  const admin = await getAdminContext(request);
  if ("error" in admin) return NextResponse.json({ error: admin.error }, { status: admin.status });
  let body: { cafeId?: string; name?: string; description?: string; category?: string; priceMinor?: number };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400 }); }
  const name = body.name?.trim() ?? "";
  if (!body.cafeId || name.length < 1 || name.length > 160 || (body.description?.length ?? 0) > 2000 || !categories.includes(body.category as typeof categories[number]) || !Number.isSafeInteger(body.priceMinor) || (body.priceMinor ?? -1) < 0 || (body.priceMinor ?? 100000001) > 100000000) return NextResponse.json({ error: "Check menu name, category, and price in paise." }, { status: 400 });
  const { data: item, error } = await admin.client.from("cafe_menu_items").insert({ cafe_id: body.cafeId, name, description: body.description?.trim() || "", category: body.category, price_minor: body.priceMinor }).select("id,cafe_id,name,description,category,price_minor,is_available").single();
  if (error || !item) return NextResponse.json({ error: "Could not add menu item." }, { status: 409 });
  await admin.client.from("audit_logs").insert({ actor_id: admin.userId, action: "cafe.menu_item_created", target_type: "cafe_menu_item", target_id: item.id, metadata: { cafe_id: item.cafe_id } });
  try { await writeAdminEvent(admin.client, admin.userId, "cafe.menu_item_created", item.id, { cafeId: item.cafe_id, name }); }
  catch (eventError) { return NextResponse.json({ error: eventError instanceof Error ? eventError.message : "Menu item saved, but integration event failed." }, { status: 503 }); }
  return NextResponse.json({ item }, { status: 201 });
}

export async function PATCH(request: Request) {
  const admin = await getAdminContext(request);
  if ("error" in admin) return NextResponse.json({ error: admin.error }, { status: admin.status });
  let body: { itemId?: string; name?: string; description?: string; category?: string; priceMinor?: number; isAvailable?: boolean };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400 }); }
  if (!body.itemId || (body.name !== undefined && (body.name.trim().length < 1 || body.name.trim().length > 160)) || (body.category !== undefined && !categories.includes(body.category as typeof categories[number])) || (body.priceMinor !== undefined && (!Number.isSafeInteger(body.priceMinor) || body.priceMinor < 0 || body.priceMinor > 100000000)) || (body.description?.length ?? 0) > 2000) return NextResponse.json({ error: "Menu update is invalid." }, { status: 400 });
  const values = { ...(body.name !== undefined ? { name: body.name.trim() } : {}), ...(body.description !== undefined ? { description: body.description.trim() } : {}), ...(body.category ? { category: body.category } : {}), ...(body.priceMinor !== undefined ? { price_minor: body.priceMinor } : {}), ...(body.isAvailable !== undefined ? { is_available: body.isAvailable } : {}) };
  if (!Object.keys(values).length) return NextResponse.json({ error: "Choose a menu field to update." }, { status: 400 });
  const { data: item, error } = await admin.client.from("cafe_menu_items").update(values).eq("id", body.itemId).select("id,cafe_id,name,description,category,price_minor,is_available").maybeSingle();
  if (error || !item) return NextResponse.json({ error: "Menu item update failed." }, { status: 404 });
  await admin.client.from("audit_logs").insert({ actor_id: admin.userId, action: "cafe.menu_item_updated", target_type: "cafe_menu_item", target_id: item.id, metadata: values });
  try { await writeAdminEvent(admin.client, admin.userId, "cafe.menu_item_updated", item.id, values); }
  catch (eventError) { return NextResponse.json({ error: eventError instanceof Error ? eventError.message : "Menu item updated, but integration event failed." }, { status: 503 }); }
  return NextResponse.json({ item });
}
