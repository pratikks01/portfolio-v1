import sharp from "sharp";

export const photoVariants = {
  thumbnail: { width: 480, quality: 78 },
  full: { width: 1920, quality: 86 },
};

export type PhotoVariant = keyof typeof photoVariants;

export function photoUrl(id: string, variant: PhotoVariant) {
  return `/photo-media/${id}/${variant}.webp`;
}

export function renderPhoto(path: string, variant: PhotoVariant) {
  const { width, quality } = photoVariants[variant];
  return sharp(path)
    .autoOrient()
    .resize({ width, height: width, fit: "inside", withoutEnlargement: true })
    .webp({ quality })
    .toBuffer();
}
