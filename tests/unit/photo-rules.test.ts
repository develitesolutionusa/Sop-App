import { describe, expect, it } from "vitest";
import {
  PHOTO_MAX_BYTES,
  buildPhotoKey,
  describePhotoProblem,
  isPhotoKeyOwnedBy,
  sniffPhotoMime,
} from "@/lib/storage/photo-rules";

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10]);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
const WEBP = new Uint8Array([
  ...new TextEncoder().encode("RIFF"),
  0,
  0,
  0,
  0,
  ...new TextEncoder().encode("WEBPVP8 "),
]);
const UUID = "3f2b8c1e-9a7d-4e5f-8b6c-1a2b3c4d5e6f";
const PROFILE = "user_abc123";

describe("sniffPhotoMime", () => {
  it("detects JPEG, PNG and WebP from their first bytes", () => {
    expect(sniffPhotoMime(JPEG)).toBe("image/jpeg");
    expect(sniffPhotoMime(PNG)).toBe("image/png");
    expect(sniffPhotoMime(WEBP)).toBe("image/webp");
  });

  it("rejects files whose bytes are not an image, even if named as one", () => {
    expect(sniffPhotoMime(new TextEncoder().encode("<html><script>alert(1)</script>"))).toBeNull();
    expect(sniffPhotoMime(new Uint8Array([]))).toBeNull();
    expect(sniffPhotoMime(new Uint8Array([0xff, 0xd8]))).toBeNull();
  });

  it("rejects RIFF files that are not WebP", () => {
    const wav = new Uint8Array([
      ...new TextEncoder().encode("RIFF"),
      0,
      0,
      0,
      0,
      ...new TextEncoder().encode("WAVE"),
    ]);
    expect(sniffPhotoMime(wav)).toBeNull();
  });
});

describe("describePhotoProblem", () => {
  it("accepts a normal JPEG under the size limit", () => {
    expect(describePhotoProblem({ size: 1000, type: "image/jpeg" })).toBeNull();
  });

  it("rejects empty, oversized and non-image files with a clear message", () => {
    expect(describePhotoProblem({ size: 0, type: "image/jpeg" })).toMatch(/empty/);
    expect(describePhotoProblem({ size: PHOTO_MAX_BYTES + 1, type: "image/jpeg" })).toMatch(/4 MB/);
    expect(describePhotoProblem({ size: 10, type: "application/pdf" })).toMatch(
      /JPEG, PNG or WebP/,
    );
  });

  it("accepts exactly the size limit", () => {
    expect(describePhotoProblem({ size: PHOTO_MAX_BYTES, type: "image/png" })).toBeNull();
  });
});

describe("photo keys", () => {
  it("builds a key under the user's own prefix", () => {
    expect(buildPhotoKey(PROFILE, UUID, "image/webp")).toBe(`completions/${PROFILE}/${UUID}.webp`);
  });

  it("accepts a key only for the profile that produced it", () => {
    const key = buildPhotoKey(PROFILE, UUID, "image/jpeg");
    expect(isPhotoKeyOwnedBy(key, PROFILE)).toBe(true);
    expect(isPhotoKeyOwnedBy(key, "someone_else")).toBe(false);
  });

  it("rejects keys that try to escape the prefix or use other paths", () => {
    expect(isPhotoKeyOwnedBy(`completions/${PROFILE}/../${UUID}.jpg`, PROFILE)).toBe(false);
    expect(isPhotoKeyOwnedBy(`completions/${PROFILE}/${UUID}.exe`, PROFILE)).toBe(false);
    expect(isPhotoKeyOwnedBy(`other/${PROFILE}/${UUID}.jpg`, PROFILE)).toBe(false);
    expect(isPhotoKeyOwnedBy("", PROFILE)).toBe(false);
  });
});
