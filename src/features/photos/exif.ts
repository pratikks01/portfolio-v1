import exifr from "exifr";

const exifTags = [
  "ImageDescription",
  "DateTimeOriginal",
  "Make",
  "Model",
  "LensModel",
  "FocalLength",
  "FNumber",
  "ExposureTime",
  "ISO",
];

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function positive(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : undefined;
}

export async function getExif(
  buffer: Buffer | undefined,
  filename: string,
): Promise<Record<string, unknown>> {
  if (!buffer) return {};
  // A JPEG APP1 block starts with a marker before the TIFF header.
  const tiff =
    buffer.subarray(0, 6).toString() === "Exif\0\0"
      ? buffer.subarray(6)
      : buffer;
  try {
    return (
      (await exifr.parse(tiff, {
        pick: exifTags,
        gps: false,
        reviveValues: false,
      })) ?? {}
    );
  } catch {
    console.warn(`Could not read EXIF for ${filename}.`);
    return {};
  }
}

function captureDate(value: unknown) {
  const date = text(value).match(/^(\d{4}):(\d{2}):(\d{2})/);
  if (!date) return "";
  const iso = `${date[1]}-${date[2]}-${date[3]}`;
  const parsed = new Date(`${iso}T00:00:00Z`);
  return Number.isFinite(parsed.getTime()) &&
    parsed.toISOString().startsWith(iso)
    ? iso
    : "";
}

export async function readPhotoExif(
  buffer: Buffer | undefined,
  filename: string,
) {
  const exif = await getExif(buffer, filename);
  const date = captureDate(exif.DateTimeOriginal);
  const make = text(exif.Make);
  const model = text(exif.Model);
  const camera = model.toLowerCase().startsWith(make.toLowerCase())
    ? model
    : [make, model].filter(Boolean).join(" ");
  const shutter = positive(exif.ExposureTime);
  const aperture = positive(exif.FNumber);
  const focalLength = positive(exif.FocalLength);
  const iso = positive(exif.ISO);

  return {
    date,
    description: text(exif.ImageDescription),
    details: [
      [
        "Taken",
        date &&
          new Intl.DateTimeFormat("en-IN", {
            dateStyle: "long",
            timeZone: "UTC",
          }).format(new Date(date)),
      ],
      ["Camera", camera],
      ["Lens", text(exif.LensModel)],
      ["Focal length", focalLength ? `${focalLength} mm` : ""],
      ["Aperture", aperture ? `ƒ/${aperture}` : ""],
      [
        "Shutter speed",
        shutter && shutter < 1
          ? `1/${Math.round(1 / shutter)} s`
          : shutter
            ? `${shutter} s`
            : "",
      ],
      ["ISO", iso ? String(iso) : ""],
    ].filter(([, value]) => value),
  };
}
