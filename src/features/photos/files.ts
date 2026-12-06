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
    isFolder: false,
    files: [file],
  }));

  const sets = await Promise.all(
    root.directories.map(async (name) => ({
      id: stableId(`${name}/`),
      name,
      captionPath: join(folder, name, "caption.txt"),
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
