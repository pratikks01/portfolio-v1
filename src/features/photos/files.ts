import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";

export const photoFolder = resolve("src/photos");
const extensions = new Set([".jpg", ".jpeg", ".png", ".webp", ".avif"]);
const filenameOrder = new Intl.Collator("en", { numeric: true });

function stableId(name: string) {
  return createHash("sha256").update(name).digest("hex").slice(0, 20);
}

async function scan(folder: string, setName?: string) {
  const directory = setName ? join(folder, setName) : folder;
  const entries = (await readdir(directory, { withFileTypes: true }))
    .filter((entry) => !entry.name.startsWith("."))
    .sort(
      (a, b) =>
        filenameOrder.compare(a.name, b.name) ||
        a.name.localeCompare(b.name, "en"),
    );

  return {
    directories: entries
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name),
    files: entries
      .filter(
        (entry) =>
          entry.isFile() && extensions.has(extname(entry.name).toLowerCase()),
      )
      .map(({ name }) => ({
        name,
        path: join(directory, name),
        id: stableId(setName ? `${setName}/${name}` : name),
      })),
  };
}

export async function getPhotoSources(folder = photoFolder) {
  const root = await scan(folder);
  const singles = root.files.map((file) => ({
    id: file.id,
    name: file.name,
    captionPath: join(folder, `${file.name}.txt`),
    metadataPath: undefined,
    isFolder: false,
    files: [file],
  }));

  const sets = await Promise.all(
    root.directories.map(async (name) => ({
      id: stableId(`${name}/`),
      name,
      captionPath: join(folder, name, "caption.txt"),
      metadataPath: join(folder, name, "post.json"),
      isFolder: true,
      files: (await scan(folder, name)).files,
    })),
  );

  return [...singles, ...sets.filter((set) => set.files.length > 0)];
}

export async function getPhotoFiles(folder = photoFolder) {
  return (await getPhotoSources(folder)).flatMap((set) => set.files);
}

export async function getCaption(path: string) {
  try {
    return (await readFile(path, "utf8")).trim();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    return "";
  }
}

export async function getPostMetadata(path: string) {
  const content = await getCaption(path);
  if (!content) return undefined;
  const metadata: unknown = JSON.parse(content);
  if (
    !metadata ||
    typeof metadata !== "object" ||
    !("title" in metadata) ||
    typeof metadata.title !== "string" ||
    !metadata.title.trim() ||
    !("caption" in metadata) ||
    typeof metadata.caption !== "string" ||
    !("publishedAt" in metadata) ||
    typeof metadata.publishedAt !== "string" ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(metadata.publishedAt) ||
    !Number.isFinite(Date.parse(metadata.publishedAt)) ||
    !new Date(metadata.publishedAt)
      .toISOString()
      .startsWith(metadata.publishedAt.slice(0, 19))
  ) {
    throw new Error(`Invalid photo post metadata: ${path}`);
  }
  return {
    title: metadata.title.trim(),
    caption: metadata.caption.trim(),
    publishedAt: metadata.publishedAt,
  };
}
