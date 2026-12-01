import type { RootContent, Root } from "mdast";
import { defineMdastPlugin } from "satteri";
import type {
  Custom,
  MdastNode,
  MdastVisitorContext,
  PluginFactoryContext,
} from "satteri";

function div(children: (MdastNode | Custom)[], className?: string[]): Custom {
  return {
    type: "section",
    data: {
      hName: "div",
      hProperties: className ? { className } : {},
    },
    children,
  };
}

function isH2(node: MdastNode) {
  return node.type === "heading" && node.depth === 2;
}

function recipeSection(
  children: RootContent[],
  context: MdastVisitorContext,
  heading: string,
) {
  const start = children.findIndex(
    (node) => isH2(node) && context.textContent(node) === heading,
  );
  if (start < 0) return [];
  const end = children.findIndex((node, i) => i > start && isH2(node));
  return children.slice(start + 1, end < 0 ? undefined : end);
}

function extractRecipeContent(
  children: RootContent[],
  context: MdastVisitorContext,
) {
  const ingredients = recipeSection(children, context, "Ingredients").flatMap(
    (node) =>
      node.type === "list"
        ? node.children.map((item) => context.textContent(item).trim())
        : [],
  );
  const directions: {
    name: string;
    steps: { "@type": "HowToStep"; text: string }[];
  }[] = [{ name: "", steps: [] }];

  // H3 headings group direction list items into HowToSections
  for (const node of recipeSection(children, context, "Directions")) {
    if (node.type === "heading" && node.depth === 3) {
      directions.push({ name: context.textContent(node), steps: [] });
    } else if (node.type === "list") {
      directions[directions.length - 1].steps.push(
        ...node.children.map((item) => ({
          "@type": "HowToStep" as const,
          text: context.textContent(item).trim(),
        })),
      );
    }
  }

  return {
    recipeIngredient: ingredients,
    recipeInstructions: directions
      .filter(({ steps }) => steps.length > 0)
      .map(({ name, steps }) =>
        name
          ? [{ "@type": "HowToSection" as const, name, itemListElement: steps }]
          : steps,
      )
      .flat(),
  };
}

export type RecipeContent = ReturnType<typeof extractRecipeContent>;

export function recipesPlugin({ fileURL }: PluginFactoryContext) {
  if (!fileURL?.pathname.includes("/src/content/recipes/")) return false;

  return defineMdastPlugin({
    name: "recipes",
    after(root, context) {
      const children = root.children;
      // Extract from the original Markdown before changing its layout
      if (context.data.astro?.frontmatter) {
        context.data.astro.frontmatter.recipeContent = extractRecipeContent(
          children,
          context,
        );
      }
      sectionIngredientsTwoColumns(children, context, root);
      hideLinksInPrinting(children, context);
    },
  });
}
function hideLinksInPrinting(
  children: RootContent[],
  context: MdastVisitorContext,
) {
  const linksIndex = children.findIndex(
    (node) => isH2(node) && context.textContent(node) === "Links",
  );
  if (linksIndex >= 0) {
    const endIndex = children.findIndex(
      (node, index) => index > linksIndex && isH2(node),
    );
    const flushIndex = endIndex < 0 ? children.length : endIndex;
    for (const node of children.slice(linksIndex, flushIndex)) {
      context.setProperty(node, "data", {
        hProperties: { className: ["print:hidden"] },
      });
    }
  }
}

function sectionIngredientsTwoColumns(
  children: RootContent[],
  context: MdastVisitorContext,
  root: Readonly<Root>,
) {
  const ingredientsHeaderIndex = children.findIndex(
    (x) => isH2(x) && context.textContent(x) === "Ingredients",
  );
  const nextSectionIndex = children.findIndex(
    (x, i) => i > ingredientsHeaderIndex && isH2(x),
  );
  if (
    ingredientsHeaderIndex >= 0 &&
    nextSectionIndex > ingredientsHeaderIndex
  ) {
    const endIndex = children.findIndex(
      (x, i) =>
        i > nextSectionIndex &&
        // Avoid footnotes from getting lumped on the right column.
        (isH2(x) || x.type === "footnoteReference"),
    );
    const flushIndex = endIndex < 0 ? children.length : endIndex;

    context.setField(root, "children", [
      ...children.slice(0, ingredientsHeaderIndex),
      div(
        [
          div(children.slice(ingredientsHeaderIndex, nextSectionIndex)),
          div(children.slice(nextSectionIndex, flushIndex)),
        ],
        [
          "sm:grid",
          context.data.astro?.frontmatter?.singleColumn !== true
            ? context.data.astro?.frontmatter?.thinFirstColumn !== true
              ? "sm:grid-cols-2"
              : "sm:grid-cols-[1fr_2fr]"
            : "sm:grid-cols-1",
          "sm:gap-4",
          "[&_ol,&_ul]:list-none",
          "[&_ol,&_ul]:ps-0",
          "[&_li]:ps-0",
          "[&_h2]:mt-0",
          "print:block",
        ],
      ),
      ...children.slice(flushIndex),
    ]);
  }
}
