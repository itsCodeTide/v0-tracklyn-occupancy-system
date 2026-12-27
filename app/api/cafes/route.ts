import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return NextResponse.json({ cafes: [] });
  const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await client.from("cafes")
    .select("id,name,slug,city,address_line,description,timezone,image_path,cafe_menu_items(id,name,description,category,price_minor,is_available)")
    .eq("status", "PUBLISHED").eq("verification_status", "VERIFIED").order("name");
  if (error) return NextResponse.json({ error: "Could not load verified cafes." }, { status: 503 });
  const cafes = (data ?? []).map((cafe) => ({ ...cafe, imageUrl: cafe.image_path ? client.storage.from("cafe-images").getPublicUrl(cafe.image_path).data.publicUrl : null }));
  return NextResponse.json({ cafes });
}
