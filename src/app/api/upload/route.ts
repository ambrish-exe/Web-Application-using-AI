import { NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth/session";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { uploadImageToStorage } from "@/lib/supabase/storage";

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }

  const session = await getSessionContext();
  if (!session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!session.profile?.is_active) {
    return NextResponse.json(
      { error: "Suspended or inactive accounts cannot upload files." },
      { status: 403 }
    );
  }

  const formData = await request.formData();
  const file = formData.get("file");
  const bucketParam = formData.get("bucket");
  const bucket = bucketParam === "avatars" ? "avatars" : "item-images";

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No image file provided." }, { status: 400 });
  }

  const result = await uploadImageToStorage(supabase, session.user.id, file, bucket);
  if (result.error) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  return NextResponse.json({ url: result.url });
}
