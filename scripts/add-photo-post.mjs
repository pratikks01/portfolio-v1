import {
  lstat,
  mkdtemp,
  readFile,
  rename,
  rm,
  writeFile,
} from "node:fs/promises";
import { basename, join } from "node:path";
import { parseArgs } from "node:util";
import sharp from "sharp";
import { getExif } from "../src/features/photos/exif.ts";
import { getPostMetadata, photoFolder } from "../src/features/photos/files.ts";
import { photoVariants } from "../src/features/photos/media.ts";

const usage = `npm run photos:add -- <slug> --title "Post title" --caption <caption.txt> [--posted-at <UTC timestamp>] <photo> [<photo> ...]`;

async function preparePhoto(source, destination) {
  const image = sharp(source);
  const metadata = await image.metadata();
  if (
    !["jpeg", "png", "webp", "heif"].includes(metadata.format) ||
    (metadata.format === "heif" && metadata.compression !== "av1") ||
    (metadata.pages ?? 1) > 1
  ) {
    throw new Error(`Use a still JPEG, PNG, WebP, or AVIF image: ${source}`);
  }
  const exif = await getExif(metadata.exif, basename(source));
  const camera = {};
  for (const key of ["Make", "Model"]) {
    if (typeof exif[key] === "string" && exif[key].trim())
      camera[key] = exif[key].trim();
  }
  const settings = {};
  for (const key of ["DateTimeOriginal", "LensModel"]) {
    if (typeof exif[key] === "string" && exif[key].trim())
      settings[key] = exif[key].trim();
  }
  for (const key of ["FocalLength", "FNumber", "ExposureTime", "ISO"]) {
    const value = exif[key];
    if (typeof value === "number" && Number.isFinite(value) && value > 0) {
      settings[key === "ISO" ? "ISOSpeedRatings" : key] = String(value);
    }
  }
  const { width } = photoVariants.full;
  image
    .autoOrient()
    .resize({ width, height: width, fit: "inside", withoutEnlargement: true });
  if (Object.keys(camera).length || Object.keys(settings).length) {
    image.withExif({ IFD0: camera, IFD2: settings });
  }
  await image.webp({ quality: 92 }).toFile(destination);
}

async function addPost() {
  const {
    values,
    positionals: [slug, ...photos],
  } = parseArgs({
    allowPositionals: true,
    options: {
      title: { type: "string" },
      caption: { type: "string" },
      "posted-at": { type: "string" },
      help: { type: "boolean" },
    },
  });
  if (values.help) {
    console.log(usage);
    return;
  }
  if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    throw new Error("Use a folder name such as flamingos-at-seawoods.");
  }
  if (!values.title?.trim() || !values.caption || photos.length === 0) {
    throw new Error(
      "Provide a title, a text file for the caption, and at least one photo.",
    );
  }

  const target = join(photoFolder, slug);
  const existing = await lstat(target).catch((error) => {
    if (error.code !== "ENOENT") throw error;
  });
  if (existing)
    throw new Error(`A post already exists at src/photos/${slug}/.`);

  const caption = (await readFile(values.caption, "utf8")).trim();
  const publishedAt =
    values["posted-at"] ?? new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
  const metadata = { title: values.title.trim(), caption, publishedAt };
  const staged = await mkdtemp(join(photoFolder, ".photo-import-"));
  try {
    const metadataPath = join(staged, "post.json");
    await writeFile(metadataPath, JSON.stringify(metadata, null, 2) + "\n");
    await getPostMetadata(metadataPath);
    for (const [index, path] of photos.entries()) {
      const filename = String(index + 1).padStart(2, "0") + ".webp";
      await preparePhoto(path, join(staged, filename));
    }
    await rename(staged, target);
    console.log(`Added ${photos.length} photo(s) to src/photos/${slug}/.`);
  } finally {
    await rm(staged, { recursive: true, force: true });
  }
}

try {
  await addPost();
} catch (error) {
  console.error(error.message);
  console.error(usage);
  process.exitCode = 1;
}
