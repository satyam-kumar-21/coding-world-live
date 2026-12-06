import type { MetadataRoute } from "next";
import { roadmaps } from "@/lib/roadmaps";
import { siteConfig } from "@/lib/site";

const routes = ["", "/about", "/roadmap", "/notes", "/courses", "/contact", "/privacy", "/terms"];

export default function sitemap(): MetadataRoute.Sitemap {
  const roadmapRoutes = roadmaps.map(({ slug }) => `/roadmap/${slug}`);
  return [...routes, ...roadmapRoutes].map((route) => ({
    url: `${siteConfig.url}${route}`,
    changeFrequency: route === "" ? "weekly" : "monthly",
    priority: route === "" ? 1 : route.startsWith("/roadmap/") ? 0.8 : 0.7,
  }));
}
