import type { APIRoute } from "astro";
import { getCollection, type CollectionEntry } from "astro:content";
import { fetchAllPublishedQuizzes } from "@/lib/published-quizzes";
import { exploreCategories, getExploreCategoryUrl, isCategoryIndexable } from "@/lib/explore-categories";
import { LANGUAGES, pathIn, type Language } from "@/lib/say";

type QuizSitemapEntry = {
  slug: string;
  updated_at?: string;
};

type SitemapEntry = { path: string; changefreq: string; priority: number; lastmod?: string };

/** What the site has in one language. */
async function entriesOf(language: Language): Promise<SitemapEntry[]> {
  const quizzes = await fetchAllPublishedQuizzes<QuizSitemapEntry & { tags?: string[]; type?: string; title?: string; description?: string }>("", language);
  // With no quiz in it, the site in another language is only a frame.
  if (language !== "pt" && !quizzes.length) return [];
  const guides = await getCollection("guides", ({ data }: CollectionEntry<"guides">) => data.locale === language);
  const pages: SitemapEntry[] = [
    { path: "/", changefreq: "daily", priority: 1.0 },
    { path: "/explore", changefreq: "daily", priority: 0.9 },
    // A category with too few quizzes is closed to Google, or answers 404 when it has none, so it is not listed either.
    ...exploreCategories.filter((category) => isCategoryIndexable(quizzes, category)).map((category) => ({
      path: getExploreCategoryUrl(category.slug),
      changefreq: "daily",
      priority: 0.8,
    })),
    { path: "/guides", changefreq: "weekly", priority: 0.6 },
    // The trust pages: who runs the site, how to reach them, and the policies.
    // They are indexable, and AdSense's review reads them.
    { path: "/about", changefreq: "monthly", priority: 0.4 },
    { path: "/contact", changefreq: "monthly", priority: 0.3 },
    { path: "/privacy", changefreq: "yearly", priority: 0.2 },
    { path: "/terms", changefreq: "yearly", priority: 0.2 },
    // A quiz has one language and one address, whatever the language of the page around it.
    ...quizzes.map((quiz) => ({
      path: `/quiz/${quiz.slug}`,
      changefreq: "weekly",
      priority: 0.8,
      lastmod: quiz.updated_at?.split("T")[0],
    })),
    // The id of a guide is <locale>/<slug>.
    ...guides.map((guide: CollectionEntry<"guides">) => ({
      path: `/guides/${guide.id.split("/")[1]}`,
      changefreq: "monthly",
      priority: 0.6,
      lastmod: (guide.data.updatedDate || guide.data.publishedDate).toISOString().split("T")[0],
    })),
  ];
  return pages.map((page) => ({ ...page, path: pathIn(language, page.path) }));
}

export const GET: APIRoute = async ({ site }) => {
  const baseUrl = site?.toString().replace(/\/$/, "") || "https://funsona.com";
  const entries = (await Promise.all(LANGUAGES.map(entriesOf))).flat();

  // A repeated <loc> invalidates the sitemap.
  const urls = [...new Map(entries.map((entry) => [entry.path, entry])).values()];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (url) => `  <url>
    <loc>${baseUrl}${url.path}</loc>
    ${url.lastmod ? `<lastmod>${url.lastmod}</lastmod>` : ""}
    <changefreq>${url.changefreq}</changefreq>
    <priority>${url.priority.toFixed(1)}</priority>
  </url>`
  )
  .join("\n")}
</urlset>`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml",
      // Building this now costs one API round-trip per 50 quizzes, so let the
      // edge serve it from cache between crawls instead of re-paginating.
      "Cache-Control": "public, max-age=3600, s-maxage=21600",
    },
  });
};
