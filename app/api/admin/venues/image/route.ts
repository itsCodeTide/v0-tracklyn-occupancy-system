import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getAdminContext } from "@/lib/server-auth";

const bucket = "venue-images";
const allowedTypes = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
]);

export async function POST(request: Request) {
  const admin = await getAdminContext(request);
  if ("error" in admin) return NextResponse.json({ error: admin.error }, { status: admin.status });

  let form: FormData;
  try { form = await request.formData(); } catch { return NextResponse.json({ error: "Choose a valid image file." }, { status: 400 }); }
  const venueId = String(form.get("venueId") ?? "");
  const image = form.get("image");
  const altText = String(form.get("altText") ?? "").trim().slice(0, 250);
  if (!venueId || !(image instanceof File)) return NextResponse.json({ error: "Game zone and image are required." }, { status: 400 });
  const extension = allowedTypes.get(image.type);
  if (!extension || image.size === 0 || image.size > 5 * 1024 * 1024) {
    return NextResponse.json({ error: "Use a JPG, PNG, or WebP image up to 5 MB." }, { status: 400 });
  }

  const { data: venue, error: venueError } = await admin.client.from("venues").select("id,name").eq("id", venueId).maybeSingle();
  if (venueError || !venue) return NextResponse.json({ error: "Game zone not found." }, { status: 404 });
  const { data: oldImages } = await admin.client.from("venue_images").select("id,storage_path").eq("venue_id", venueId);
  const path = `${venueId}/${randomUUID()}.${extension}`;
  const { error: uploadError } = await admin.client.storage.from(bucket).upload(path, image, { contentType: image.type, cacheControl: "3600", upsert: false });
  if (uploadError) return NextResponse.json({ error: "Image upload failed. Apply the venue image storage migration." }, { status: 503 });

  const { error: clearError } = await admin.client.from("venue_images").delete().eq("venue_id", venueId);
  if (clearError) {
    await admin.client.storage.from(bucket).remove([path]);
    return NextResponse.json({ error: "Could not update the game zone image record." }, { status: 503 });
  }
  const { error: insertError } = await admin.client.from("venue_images").insert({ venue_id: venueId, storage_path: path, alt_text: altText || `${venue.name} gaming zone`, sort_order: 0 });
  if (insertError) {
    await admin.client.storage.from(bucket).remove([path]);
    return NextResponse.json({ error: "Could not save the game zone image record." }, { status: 503 });
  }
  if (oldImages?.length) await admin.client.storage.from(bucket).remove(oldImages.map((item) => item.storage_path));
  return NextResponse.json({ imageUrl: admin.client.storage.from(bucket).getPublicUrl(path).data.publicUrl });
}
