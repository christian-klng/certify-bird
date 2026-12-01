import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { composeShareImage, SHARE_IMAGE } from "./preview";

async function page(width: number, height: number) {
  return sharp({ create: { width, height, channels: 4, background: "#c0392b" } }).png().toBuffer();
}

/** Farbe eines Pixels im fertigen Bild. */
async function pixel(jpeg: Uint8Array, x: number, y: number) {
  const { data, info } = await sharp(Buffer.from(jpeg)).raw().toBuffer({ resolveWithObject: true });
  const i = (y * info.width + x) * info.channels;
  return [data[i], data[i + 1], data[i + 2]];
}

describe("composeShareImage", () => {
  it("liefert immer 1200 × 627 als JPEG", async () => {
    for (const [w, h] of [[1263, 893], [893, 1263], [300, 200]]) {
      const meta = await sharp(Buffer.from(await composeShareImage(await page(w, h)))).metadata();
      expect(meta).toMatchObject({ format: "jpeg", ...SHARE_IMAGE });
    }
  });

  it("setzt die Seite mittig mit Rand, ohne sie abzuschneiden", async () => {
    const jpeg = await composeShareImage(await page(1263, 893));
    const [r] = await pixel(jpeg, 600, 313);
    expect(r).toBeGreaterThan(150); // Mitte: das Zertifikat
    const corner = await pixel(jpeg, 5, 5);
    expect(corner[2]).toBeGreaterThan(corner[0]); // Ecke: bläuliche Fläche
  });
});
