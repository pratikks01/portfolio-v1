import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import sharp from "sharp";
import { getPhotoSets } from "../../src/features/photos/gallery.ts";
import { getPhotoFiles } from "../../src/features/photos/files.ts";
import { renderPhoto } from "../../src/features/photos/media.ts";

test("gallery reads captions and dates and serves rotated, metadata-free derivatives", async (context) => {
  const folder = await mkdtemp(join(tmpdir(), "portfolio-photos-"));
  context.after(() => rm(folder, { recursive: true, force: true }));

  const portrait = join(folder, "portrait.JPG");
  const pixels = {
    width: 800,
    height: 600,
    channels: 3,
    background: "#1d263b",
  };
  await sharp({ create: pixels })
    .withMetadata({ orientation: 6 })
    .withExifMerge({
      IFD0: {
        Make: "Example",
        Model: "Example Camera",
        ImageDescription: "Embedded caption",
      },
      IFD2: { DateTimeOriginal: "2026:11:08 14:28:01", LensModel: "Test 35mm" },
      IFD3: { GPSLatitude: "18/1 55/1 0/1", GPSLatitudeRef: "N" },
    })
    .jpeg()
    .toFile(portrait);
  await sharp({ create: pixels }).png().toFile(join(folder, "landscape.png"));

  const original = await sharp(portrait).metadata();
  assert.equal(original.orientation, 6);
  assert.ok(original.exif);

  let [single, landscapeSet] = await getPhotoSets(folder);
  const [photo] = single.photos;
  const [landscape] = landscapeSet.photos;
  assert.equal(single.caption, "Embedded caption");
  assert.equal(photo.date, "2026-11-08");
  assert.deepEqual([photo.width, photo.height], [600, 800]);
  assert.equal(Object.fromEntries(photo.details).Camera, "Example Camera");
  assert.equal(Object.fromEntries(photo.details).Lens, "Test 35mm");
  assert.equal(photo.details.length, 3);
  assert.deepEqual([landscape.width, landscape.height], [800, 600]);
  assert.deepEqual(landscape.details, []);

  await writeFile(portrait + ".txt", "Custom caption\n");
  [single] = await getPhotoSets(folder);
  assert.equal(single.caption, "Custom caption");

  for (const [variant, dimensions] of [
    ["thumbnail", [360, 480]],
    ["full", [600, 800]],
  ]) {
    const derivative = await sharp(
      await renderPhoto(portrait, variant),
    ).metadata();
    assert.equal(derivative.format, "webp");
    assert.deepEqual([derivative.width, derivative.height], dimensions);
    assert.equal(derivative.exif, undefined);
    assert.equal(derivative.xmp, undefined);
    assert.equal(derivative.iptc, undefined);
  }
});

test("photo sets use natural filename order and keep identical filenames distinct", async (context) => {
  const root = await mkdtemp(join(tmpdir(), "portfolio-sets-"));
  context.after(() => rm(root, { recursive: true, force: true }));

  const first = join(root, "coastal-walk");
  const second = join(root, "birds");
  await Promise.all([mkdir(first), mkdir(second), mkdir(join(root, "empty"))]);
  const image = await sharp({
    create: { width: 9, height: 6, channels: 3, background: "#1d263b" },
  })
    .jpeg()
    .toBuffer();
  await Promise.all([
    ...["10.jpg", "02.JPG", "01.jpg"].map((name) =>
      writeFile(join(first, name), image),
    ),
    writeFile(join(first, "caption.txt"), "Along the coast.\n"),
    writeFile(join(second, "01.jpg"), image),
    writeFile(join(root, "01.jpg"), image),
  ]);

  const files = await getPhotoFiles(root);
  assert.equal(new Set(files.map((file) => file.id)).size, 5);
  const sets = await getPhotoSets(root);
  assert.equal(sets.length, 3);
  const coastalWalk = sets.find((set) => set.label === "Coastal walk");
  assert.equal(coastalWalk.caption, "Along the coast.");
  assert.deepEqual(
    coastalWalk.photos.map(
      (photo) => files.find((file) => file.id === photo.id).name,
    ),
    ["01.jpg", "02.JPG", "10.jpg"],
  );

  const metadata = {
    title: "Birdwatching",
    caption: "A morning in the wetlands.\n\n#birdphotography",
    publishedAt: "2026-06-06T09:30:26Z",
  };
  await writeFile(join(second, "post.json"), JSON.stringify(metadata));
  const [imported] = await getPhotoSets(root);
  assert.equal(imported.label, metadata.title);
  assert.equal(imported.caption, metadata.caption);
  assert.equal(imported.publishedAt, metadata.publishedAt);
  assert.equal(imported.photos[0].date, "");
  assert.deepEqual(imported.photos[0].details, []);
});
