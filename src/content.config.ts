import { defineCollection } from "astro:content";
import { file, glob, type Loader, type LoaderContext } from "astro/loaders";
import { z } from "astro/zod";
import slugify from "@sindresorhus/slugify";
import { pathToFileURL } from "node:url";
import { parse } from "yaml";

import { getPhotoData } from "./loaders/photoData";
import { r2Loader } from "./loaders/r2";

const blog = defineCollection({
  loader: glob({ base: "./src/content/blog", pattern: "**/*.{md,mdx}" }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      description: z.string(),
      pubDate: z.coerce.date(),
      updatedDate: z.coerce.date().optional(),
      image: z.optional(image()),
      isDraft: z.boolean().optional(),
    }),
});

const recipes = defineCollection({
  loader: glob({ base: "./src/content/recipes", pattern: "**/*.{md,mdx}" }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      description: z.string().optional(),
      dishType: z.string().nullish(),
      course: z.string().nullish(),
      cuisine: z.string().nullish(),
      pubDate: z.coerce.date(),
      updatedDate: z.coerce.date().optional(),
      image: z.optional(image()),
      isDraft: z.boolean().optional(),
      singleColumn: z.boolean().optional(),
      thinFirstColumn: z.boolean().optional(),
      // Opt out of automatic Recipe JSON-LD for nonstandard or incomplete recipes
      structuredData: z.boolean().optional(),
    }),
});

// All of this because I can't get the satteri markdown processor to render arbitrary markdown in .astro files on Cloudflare workers
function withMarkdownBody<T extends Loader>(loader: T) {
  return {
    ...loader,
    load(context: LoaderContext) {
      return loader.load({
        ...context,
        parseData: async ({ id, data, filePath }) => {
          const rendered =
            typeof data.body === "string" && data.body
              ? await context.renderMarkdown(
                  data.body,
                  filePath ? { fileURL: pathToFileURL(filePath) } : undefined,
                )
              : { html: undefined };
          return context.parseData({
            id,
            data: { ...data, bodyHtml: rendered.html },
            filePath,
          });
        },
      });
    },
  };
}

const photos = defineCollection({
  loader: withMarkdownBody(
    // metadata has auxiliary information about photos that is used to hydrate this collection at build time
    r2Loader({
      bucket: "ERRAITF_BUCKET",
      overrides: "./src/content/photos.yaml",
      map: getPhotoData,
      filter: (x: R2Object) =>
        ["Atlanta/", "Favorites/", "Italy/", "Japan/", "Photos/"].some(
          (prefix) => x?.key?.startsWith(prefix),
        ),
    }),
  ),
  schema: z.object({
    uploaded: z.date(),
    width: z.number().positive(),
    height: z.number().positive(),
    exif: z.object({
      takenAt: z.date().optional(),
      cameraMake: z.string().optional(),
      cameraModel: z.string().optional(),
      lens: z.string().optional(),
      focal: z.string().optional(),
      aperture: z.string().optional(),
      shutter: z.string().optional(),
      iso: z.string().optional(),
    }),
    title: z.string().optional(),
    body: z.string().optional(),
    bodyHtml: z.string().optional(),
  }),
});

const reviewsFile = file("./src/content/reviews.yaml", {
  parser: (text) =>
    z
      .array(z.object({ title: z.string() }).loose())
      .parse(
        // same as Astro's default parser settings
        parse(text, { customTags: ["timestamp"], merge: true, schema: "core" }),
      )
      .map((review) => ({
        ...review,
        // automatically generate slugs for reviews from the titles
        id: review.id ?? slugify(review.title, { decamelize: false }),
      })),
});

const reviews = defineCollection({
  loader: withMarkdownBody(reviewsFile),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      body: z.string().optional(),
      bodyHtml: z.string().optional(),
      rating: z.union([z.boolean(), z.number().min(0.5).max(5)]).optional(),
      status: z
        .enum(["completed", "abandoned", "in-progress", "backlog"])
        .default("completed"),
      favorite: z.boolean().optional(),
      pubDate: z.coerce.date().optional(),
      updatedDate: z.coerce.date().optional(),
      image: z.optional(image()),
      link: z.string().optional(),
      type: z.string().nullish(),
      isDraft: z.boolean().optional(),
    }),
});

export const collections = { blog, recipes, photos, reviews };
