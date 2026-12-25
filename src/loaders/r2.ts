import type { Loader, LoaderContext } from "astro/loaders";
import { z } from "astro/zod";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { deserialize, serialize } from "node:v8";
import { getPlatformProxy } from "wrangler";
import { parse } from "yaml";

type BucketBinding = {
  [Key in keyof Env]: Env[Key] extends R2Bucket ? Key : never;
}[keyof Env];

interface Options {
  bucket: BucketBinding;
  parallelism?: number;
  filter?: (object: R2Object) => boolean;
  // This lets you collate data between what's extracted from r2 in the map phase and a yaml file
  overrides?: string;
  map: (
    object: R2ObjectBody,
  ) => Record<string, unknown> | Promise<Record<string, unknown>>;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return (
    value !== null &&
    typeof value === "object" &&
    Object.getPrototypeOf(value) === Object.prototype
  );
}

// Apply overrides including nested objects
function deepMerge<T extends Record<string, unknown>>(
  data: T,
  overrides: Record<string, unknown>,
): T {
  return {
    ...data,
    ...Object.fromEntries(
      Object.entries(overrides).map(([key, value]) => [
        key,
        isObject(data[key]) && isObject(value)
          ? deepMerge(data[key], value)
          : value,
      ]),
    ),
  };
}

export function r2Loader({
  bucket: binding,
  parallelism = 8,
  filter,
  overrides: overridesFile,
  map,
}: Options) {
  return {
    name: "r2",
    async load({
      store,
      meta,
      parseData,
      config,
      watcher,
      logger,
    }: LoaderContext) {
      const overridesUrl = overridesFile
        ? new URL(overridesFile, config.root)
        : undefined;
      const overridesPath = overridesUrl && fileURLToPath(overridesUrl);

      async function sync() {
        const entries = overridesUrl
          ? z.array(z.looseObject({ id: z.string() })).parse(
              parse(await readFile(overridesUrl, "utf8"), {
                customTags: ["timestamp"],
                merge: true,
                schema: "core",
              }),
            )
          : [];
        const overrides = new Map(entries.map(({ id, ...data }) => [id, data]));

        // This proxy is needed since Astro can't access the bucket directly from content.config.ts since it's in a node environment
        // so instead we manually set up the connection and dispose of it in the end. Remove this when Astro supports cf integration
        // during content sync
        const platform = await getPlatformProxy<Env>({
          configPath: fileURLToPath(new URL("wrangler.jsonc", config.root)),
          persist: false,
        });
        try {
          const bucket = platform.env[binding];
          const objects: R2Object[] = [];
          let cursor: string | undefined;
          do {
            const page = await bucket.list({ cursor, limit: 1000 });
            [
              filter,
              (object: R2Object) =>
                object.size > 0 || !object.key.endsWith("/"),
            ];
            objects.push(
              ...page.objects
                .filter((x) => x.size > 0 || !x.key.endsWith("/"))
                .filter(filter ?? (() => true)),
            );
            cursor = page.truncated ? page.cursor : undefined;
          } while (cursor);

          // Parallelizing to 8 actually speeds things up a bunch
          for (let i = 0; i < objects.length; i += parallelism) {
            await Promise.all(
              objects.slice(i, i + parallelism).map(async (object) => {
                const etagKey = `r2:etag:${object.key}`;
                const originalKey = `r2:original:${object.key}`;
                const unchanged =
                  store.has(object.key) && meta.get(etagKey) === object.etag;
                // Cached data has already been validated and may not be valid schema input anymore.
                if (unchanged && !overridesUrl) return;

                const cached = unchanged && meta.get(originalKey);
                let mapped: Record<string, unknown>;
                let etag = object.etag;
                if (cached) {
                  mapped = z
                    .record(z.string(), z.unknown())
                    .parse(deserialize(Buffer.from(cached, "base64")));
                } else {
                  const body = await bucket.get(object.key);
                  if (!body) {
                    throw new Error(`Failed to open R2 object ${object.key}`);
                  }
                  mapped = await map(body);
                  etag = body.etag;
                }

                const data = await parseData({
                  id: object.key,
                  data: deepMerge(mapped, overrides.get(object.key) ?? {}),
                  filePath: overrides.has(object.key)
                    ? overridesPath
                    : undefined,
                });
                store.set({ id: object.key, data });
                meta.set(etagKey, etag);
                // Store the original non-overridden data so that if overrides are removed it can be restored. Basically a backup
                if (overridesUrl && !cached) {
                  meta.set(originalKey, serialize(mapped).toString("base64"));
                }
              }),
            );
          }

          // Remove cached data for objects no longer in the bucket
          const keys = new Set(objects.map(({ key }) => key));
          for (const key of store.keys()) {
            if (!keys.has(key)) {
              store.delete(key);
              meta.delete(`r2:etag:${key}`);
              meta.delete(`r2:original:${key}`);
            }
          }
        } finally {
          await platform.dispose();
        }
      }

      if (!watcher) {
        // In production, sync synchronously
        await sync();
      } else {
        // In dev, sync in the background
        let pending = Promise.resolve();
        function syncInBackground() {
          pending = pending.then(sync).then(
            () => logger.info("R2 sync complete"),
            (error: unknown) =>
              logger.error(
                `R2 sync failed: ${error instanceof Error ? (error.stack ?? error.message) : String(error)}`,
              ),
          );
        }

        // Watch for metadata changes
        if (overridesPath) {
          watcher.add(overridesPath);
          watcher.on("change", (changedPath) => {
            if (changedPath === overridesPath) {
              syncInBackground();
            }
          });
        }
        logger.info("Starting R2 sync in background");
        syncInBackground();
      }
    },
  } satisfies Loader;
}
