import type { APIRoute, GetStaticPaths } from "astro";
import { getPhotoFiles } from "../../../features/photos/files";
import {
  photoVariants,
  renderPhoto,
  type PhotoVariant,
} from "../../../features/photos/media";

export const getStaticPaths: GetStaticPaths = async () =>
  (await getPhotoFiles()).flatMap(({ id, path }) =>
    Object.keys(photoVariants).map((variant) => ({
      params: { id, variant },
      props: { path, variant },
    })),
  );

export const GET: APIRoute<{ path: string; variant: PhotoVariant }> = async ({
  props,
}) =>
  new Response(new Uint8Array(await renderPhoto(props.path, props.variant)), {
    headers: { "Content-Type": "image/webp" },
  });
