// Browser-side helper that sends a check-off photo to the upload route. Returns the object key
// to pass to markTaskDone. Errors are returned as messages, never thrown.

export type PhotoUploadResult = { ok: true; photoPath: string } | { ok: false; message: string };

export async function uploadCompletionPhoto(
  taskId: string,
  file: File,
): Promise<PhotoUploadResult> {
  const form = new FormData();
  form.append("taskId", taskId);
  form.append("photo", file);

  let response: Response;
  try {
    response = await fetch("/api/completions/photo", { method: "POST", body: form });
  } catch {
    return {
      ok: false,
      message: "No connection. The photo was not saved. Check your network and try again.",
    };
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return { ok: false, message: "The photo could not be saved. Try again." };
  }

  if (response.ok && isSuccess(body)) {
    return { ok: true, photoPath: body.photoPath };
  }
  return {
    ok: false,
    message: isFailure(body) ? body.message : "The photo could not be saved. Try again.",
  };
}

function isSuccess(value: unknown): value is { ok: true; photoPath: string } {
  return (
    typeof value === "object" &&
    value !== null &&
    "ok" in value &&
    value.ok === true &&
    "photoPath" in value &&
    typeof value.photoPath === "string"
  );
}

function isFailure(value: unknown): value is { ok: false; message: string } {
  return (
    typeof value === "object" &&
    value !== null &&
    "ok" in value &&
    value.ok === false &&
    "message" in value &&
    typeof value.message === "string"
  );
}
