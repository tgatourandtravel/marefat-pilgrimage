import type { MetadataRoute } from "next";
import { BLOG_POSTS } from "./blog/data";
import { getSiteUrl } from "@/lib/site";
import { getListedTours } from "@/lib/tours/repository";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = getSiteUrl();
  const now = new Date();

  const staticPaths = [
    "/",
    "/tours",
    "/about",
    "/faq",
    "/blog",
    "/contact",
    "/consultation",
    "/booking",
    "/privacy",
    "/terms",
    "/refund-policy",
    "/cookie-policy",
    "/legal-notice",
    "/insurance-disclaimer",
    "/transparency",
  ];

  const entries: MetadataRoute.Sitemap = staticPaths.map((path) => ({
    url: `${base}${path}`,
    lastModified: now,
    changeFrequency: path === "/" ? "weekly" : "monthly",
    priority: path === "/" ? 1 : path === "/tours" ? 0.9 : 0.7,
  }));

  // Active tours only — expired and archived tours are excluded.
  const tours = await getListedTours();
  for (const tour of tours) {
    entries.push({
      url: `${base}/tours/${tour.slug}`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    });
  }

  for (const post of BLOG_POSTS) {
    entries.push({
      url: `${base}/blog/${post.slug}`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.65,
    });
  }

  return entries;
}
