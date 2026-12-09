import rss from "@astrojs/rss";
import { getCollection } from "astro:content";

export async function GET(context) {
  const [blog, reviews] = await Promise.all([
    getCollection("blog", (post) => !post.data.isDraft),
    getCollection("reviews", (review) => !review.data.isDraft),
  ]);
  const items = [
    ...blog.map((post) => ({
      title: post.data.title,
      pubDate: post.data.updatedDate ?? post.data.pubDate,
      description: post.data.description,
      link: post.id,
    })),
    ...reviews.map((review) => ({
      title: review.data.title,
      pubDate: review.data.updatedDate ?? review.data.pubDate,
      description: `My short review of ${review.data.title}`,
      link: new URL(`reviews/#${review.id}`, context.site).href,
    })),
  ].sort((a, b) => {
    const first = firstPost.data.updatedDate ?? firstPost.data.pubDate;
    const second = secondPost.data.updatedDate ?? secondPost.data.pubDate;
    if (first === undefined) return second === undefined ? 0 : 1;
    if (second === undefined) return -1;
    return second.valueOf() - first.valueOf();
  });

  return rss({
    // `<title>` field in output xml
    title: "Errai’s site",
    // `<description>` field in output xml
    description: "Stories from my life.",
    // Pull in your project "site" from the endpoint context
    // https://docs.astro.build/en/reference/api-reference/#site
    site: context.site,
    // Array of `<item>`s in output xml
    // See "Generating items" section for examples using content collections and glob imports
    items,
    // (optional) inject custom xml
    customData: `<language>en-us</language>`,
  });
}
