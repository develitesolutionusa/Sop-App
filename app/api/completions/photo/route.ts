import { NextResponse } from "next/server";
import { z } from "zod";
import { withUserContext } from "@/lib/db/with-user";
import { PHOTO_MAX_BYTES, sniffPhotoMime } from "@/lib/storage/photo-rules";
import { storeCompletionPhoto } from "@/lib/storage/photos";
import { getCurrentProfile } from "@/server/queries/profile";

// Uploads the photo for a check-off that requires one. The route returns an object key, which
// the client sends with markTaskDone. The key is only accepted if it belongs to the same user.
const taskIdSchema = z.uuid("This task could not be found.");

function fail(status: number, message: string) {
  return NextResponse.json({ ok: false, message }, { status });
}

export async function POST(request: Request) {
  // Browsers send Origin on cross-site POSTs. Reject anything not from this app.
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return fail(403, "This request was blocked. Reload the page and try again.");
  }

  const profile = await getCurrentProfile();
  if (!profile || profile.status !== "active") {
    return fail(401, "Sign in to upload a photo.");
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail(400, "The photo could not be read. Try again.");
  }

  const taskParsed = taskIdSchema.safeParse(form.get("taskId"));
  if (!taskParsed.success)
    return fail(400, taskParsed.error.issues[0]?.message ?? "This task could not be found.");

  const file = form.get("photo");
  if (!(file instanceof File) || file.size === 0) {
    return fail(400, "Choose a photo to upload.");
  }
  if (file.size > PHOTO_MAX_BYTES) {
    return fail(413, "This photo is too large. Choose a photo under 4 MB.");
  }

  // Only tasks that are active and require a photo accept uploads.
  const requiresPhoto = await withUserContext(profile.id, async (client) => {
    const result = await client.query<{ requires_photo: boolean }>(
      "select requires_photo from tasks where id = $1 and archived_at is null",
      [taskParsed.data],
    );
    return result.rows[0]?.requires_photo ?? null;
  });
  if (requiresPhoto === null) return fail(404, "This task could not be found.");
  if (!requiresPhoto) return fail(400, "This task does not need a photo.");

  const bytes = new Uint8Array(await file.arrayBuffer());
  const mime = sniffPhotoMime(bytes);
  if (!mime) {
    return fail(415, "Use a JPEG, PNG or WebP photo.");
  }

  try {
    const photoPath = await storeCompletionPhoto(profile.id, bytes, mime);
    return NextResponse.json({ ok: true, photoPath });
  } catch (error) {
    console.error("photo upload failed", error);
    return fail(500, "The photo could not be saved. Check your connection and try again.");
  }
}
