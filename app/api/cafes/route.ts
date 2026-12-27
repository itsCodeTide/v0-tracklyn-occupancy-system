import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/server-auth";

export async function GET() {
  try {
    const client = createServiceClient();
    const { data, error } = await client.from("cafes").select("id,name,slug,city,address_line,description,timezone,image_path,created_at,cafe_menu_items(id,name,description,category,price_minor,is_available)")
      .eq("status", "PUBLISHED").eq("verification_status", "VERIFIED").order("created_at", { ascending: false });
    if (error) return NextResponse.json({ error: "Could not load published cafes." }, { status: 503 });
    const cafes = (data ?? []).map((cafe) => ({ ...cafe, imageUrl: cafe.image_path ? client.storage.from("cafe-images").getPublicUrl(cafe.image_path).data.publicUrl : null, cafe_menu_items: (cafe.cafe_menu_items ?? []).filter((item) => item.is_available) }));
    return NextResponse.json({ cafes });
  } catch { return NextResponse.json({ error: "Cafe database is not configured." }, { status: 503 }); }
}
