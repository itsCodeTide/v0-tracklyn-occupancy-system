import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getAdminContext } from "@/lib/server-auth";

const extensions: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export async function POST(request: Request) {
  const admin = await getAdminContext(request);
  if ("error" in admin) return NextResponse.json({ error: admin.error }, { status: admin.status });
  let form: FormData;
  try { form = await request.formData(); } catch { return NextResponse.json({ error: "Choose an image file." }, { status: 400 }); }
  const cafeId = String(form.get("cafeId") ?? "");
  const image = form.get("image");
  if (!cafeId || !(image instanceof File)) return NextResponse.json({ error: "Cafe and image are required." }, { status: 400 });
  const extension = extensions[image.type];
  if (!extension || image.size < 1 || image.size > 5 * 1024 * 1024) return NextResponse.json({ error: "Use a JPG, PNG, or WebP image up to 5 MB." }, { status: 400 });
  const { data: cafe } = await admin.client.from("cafes").select("id,image_path").eq("id", cafeId).maybeSingle();
  if (!cafe) return NextResponse.json({ error: "Cafe was not found." }, { status: 404 });
  const path = `${cafeId}/${randomUUID()}.${extension}`;
  const { error: uploadError } = await admin.client.storage.from("cafe-images").upload(path, image, { contentType: image.type, cacheControl: "3600", upsert: false });
  if (uploadError) return NextResponse.json({ error: "Cafe image upload failed. Apply the cafe media migration." }, { status: 503 });
  const { error: updateError } = await admin.client.from("cafes").update({ image_path: path }).eq("id", cafeId);
  if (updateError) { await admin.client.storage.from("cafe-images").remove([path]); return NextResponse.json({ error: "Could not save the cafe image." }, { status: 503 }); }
  if (cafe.image_path) await admin.client.storage.from("cafe-images").remove([cafe.image_path]);
  return NextResponse.json({ imageUrl: admin.client.storage.from("cafe-images").getPublicUrl(path).data.publicUrl });
}
