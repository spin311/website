import sharp from "sharp";
import { describe, expect, it } from "vitest";

import { compressImage } from "../../scripts/free-games/compress.mjs";

async function jpeg(width: number, height: number): Promise<Uint8Array> {
  const buffer = await sharp({
    create: {
      width,
      height,
      channels: 3,
      background: { r: 200, g: 40, b: 90 },
    },
  })
    .jpeg({ quality: 95 })
    .toBuffer();
  return new Uint8Array(buffer);
}

describe("compressing a game's picture", () => {
  it("turns a big JPEG into a 460x215 WebP", async () => {
    const image = await compressImage({
      bytes: await jpeg(920, 430),
      extension: "jpg",
    });

    expect(image?.extension).toBe("webp");
    const meta = await sharp(image!.bytes).metadata();
    expect([meta.format, meta.width, meta.height]).toEqual(["webp", 460, 215]);
  });

  it("crops a picture of another shape to the card's shape", async () => {
    const image = await compressImage({
      bytes: await jpeg(1200, 900),
      extension: "jpg",
    });

    const meta = await sharp(image!.bytes).metadata();
    expect([meta.width, meta.height]).toEqual([460, 215]);
  });

  it("never enlarges a small picture", async () => {
    const image = await compressImage({
      bytes: await jpeg(230, 107),
      extension: "jpg",
    });

    const meta = await sharp(image!.bytes).metadata();
    expect(meta.width).toBe(230);
  });

  it("is smaller than the JPEG it replaces", async () => {
    const original = await jpeg(460, 215);
    const image = await compressImage({ bytes: original, extension: "jpg" });

    expect(image!.bytes.length).toBeLessThan(original.length);
  });

  it("gives null for bytes that aren't a picture", async () => {
    expect(
      await compressImage({
        bytes: new Uint8Array([1, 2, 3]),
        extension: "jpg",
      }),
    ).toBeNull();
  });
});
