import { defineCollection } from "astro:content";
import { file, glob } from "astro/loaders";
import { z } from "astro/zod";
import slugify from "@sindresorhus/slugify";
import { pathToFileURL } from "node:url";
import { parse } from "yaml";

const listLayout = z.enum(["full", "half", "third", "compact"]);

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

// All of this because I can't get the satteri markdown processor to render arbitrary markdown in .astro files on Cloudflare workers
const reviews = defineCollection({
  loader: {
    ...reviewsFile,
    load(context) {
      return reviewsFile.load({
        ...context,
        parseData: async ({ id, data, filePath }) => {
          const rendered = data.body
            ? await context.renderMarkdown(
                data.body as string,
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
  },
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
      layout: listLayout.optional().default("full"),
    }),
});

const fieldValueDisplay = z.object({
  value: z.union([z.string(), z.number(), z.boolean()]),
  label: z.string().optional(),
  description: z.string().optional(),
  layout: listLayout.optional(),
});

const fieldDisplay = z.object({
  label: z.string().optional(),
  values: z.array(fieldValueDisplay).default([]),
});

const sections = defineCollection({
  loader: glob({ base: "./src/content/sections", pattern: "**/*.{md,mdx}" }),
  schema: z.object({
    title: z.string(),
    description: z.string().optional(),
    sourceCollection: z.enum(["blog", "recipes", "reviews"]),
    inline: z.boolean().default(false),
    showPostDate: z.boolean().default(true),
    defaultGroupBy: z.string().default("all"),
    groupBy: z.array(z.string()).default([]),
    filterBy: z.array(z.string()).default([]),
    fieldDisplay: z.record(z.string(), fieldDisplay).default({}),
    layout: listLayout.default("full"),
  }),
});

export const collections = { blog, recipes, reviews, sections };
