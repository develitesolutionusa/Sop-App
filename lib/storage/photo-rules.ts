// Pure rules for check-off photos. No I/O here, so these are unit tested directly.
// The browser's Content-Type is never trusted: the real type is read from the file's first bytes.

export const PHOTO_MAX_BYTES = 4 * 1024 * 1024; // 4 MB. Keeps uploads under serverless body limits.

export type PhotoMime = "image/jpeg" | "image/png" | "image/webp";

const EXTENSIONS: Record<PhotoMime, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

// Returns the image type if the bytes start with a known JPEG, PNG or WebP signature.
export function sniffPhotoMime(bytes: Uint8Array): PhotoMime | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  const pngSignature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.length >= 8 && pngSignature.every((byte, i) => bytes[i] === byte)) {
    return "image/png";
  }
  // WebP: "RIFF" .... "WEBP"
  const isRiff = bytes.length >= 12 && String.fromCharCode(...bytes.subarray(0, 4)) === "RIFF";
  if (isRiff && String.fromCharCode(...bytes.subarray(8, 12)) === "WEBP") {
    return "image/webp";
  }
  return null;
}

// Object key layout: completions/<profileId>/<uuid>.<ext>. The profile id is the first segment
// after the prefix, so ownership can be checked without a database lookup.
export function buildPhotoKey(profileId: string, uuid: string, mime: PhotoMime): string {
  return `completions/${profileId}/${uuid}.${EXTENSIONS[mime]}`;
}

const KEY_PATTERN = /^completions\/([A-Za-z0-9_-]+)\/[0-9a-f-]{36}\.(jpg|png|webp)$/;

// True only for a key that this profile's upload would have produced.
export function isPhotoKeyOwnedBy(key: string, profileId: string): boolean {
  const match = KEY_PATTERN.exec(key);
  return match !== null && match[1] === profileId;
}

export const PHOTO_ACCEPTED_TYPES: readonly PhotoMime[] = ["image/jpeg", "image/png", "image/webp"];

// Checks a picked file before upload so the user gets a clear message right away.
// The server repeats these checks, using the file's bytes rather than its declared type.
export function describePhotoProblem(file: { size: number; type: string }): string | null {
  if (file.size === 0) return "This photo is empty. Choose another photo.";
  if (file.size > PHOTO_MAX_BYTES) return "This photo is too large. Choose a photo under 4 MB.";
  if (!(PHOTO_ACCEPTED_TYPES as readonly string[]).includes(file.type)) {
    return "Use a JPEG, PNG or WebP photo.";
  }
  return null;
}
