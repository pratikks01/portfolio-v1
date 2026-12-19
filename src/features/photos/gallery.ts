import { basename, extname } from "node:path";
import sharp from "sharp";
import { readPhotoExif } from "./exif.ts";
import {
  getCaption,
  getPhotoSources,
  getPostMetadata,
  photoFolder,
} from "./files.ts";

function photoLabel(name: string) {
  const label = name.replace(/[-_]+/g, " ").trim();
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export async function getPhotoSets(folder = photoFolder) {
  const sets = [];
  for (const source of await getPhotoSources(folder)) {
    const metadata = source.metadataPath
      ? await getPostMetadata(source.metadataPath)
      : undefined;
    const stem = source.isFolder
      ? source.name
      : basename(source.name, extname(source.name));
    const label = metadata?.title ?? (photoLabel(stem) || "Untitled");
    const photos = [];

    for (const [index, file] of source.files.entries()) {
      const {
        autoOrient: { width, height },
        exif,
      } = await sharp(file.path).metadata();
      const { date, description, details } = await readPhotoExif(
        exif,
        file.name,
      );
      photos.push({
        id: file.id,
        width,
        height,
        date,
        description,
        label:
          description ||
          (source.isFolder ? `${label}, photo ${index + 1}` : label),
        details,
      });
    }

    const caption =
      metadata?.caption ??
      ((await getCaption(source.captionPath)) ||
        (source.isFolder ? "" : photos[0].description));
    const date =
      metadata?.publishedAt ??
      photos.reduce(
        (latest, photo) => (photo.date > latest ? photo.date : latest),
        "",
      );
    sets.push({
      id: source.id,
      label,
      caption,
      date,
      publishedAt: metadata?.publishedAt,
      photos,
    });
  }

  return sets.sort(
    (a, b) =>
      b.date.localeCompare(a.date) || a.label.localeCompare(b.label, "en"),
  );
}

export type PhotoSet = Awaited<ReturnType<typeof getPhotoSets>>[number];
