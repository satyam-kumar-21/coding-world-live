import type { MetadataRoute } from "next";
import { getPublishedCourses } from "@/lib/admin";
import { roadmaps } from "@/lib/roadmaps";
import { siteConfig } from "@/lib/site";

const routes = ["", "/about", "/roadmap", "/notes", "/courses", "/contact", "/privacy", "/terms"];

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const roadmapRoutes = roadmaps.map(({ slug }) => `/roadmap/${slug}`);
  const courses = await getPublishedCourses();
  const staticRoutes = [...routes, ...roadmapRoutes].map((route) => ({
    url: `${siteConfig.url}${route}`,
    changeFrequency: route === "" ? ("weekly" as const) : ("monthly" as const),
    priority: route === "" ? 1 : route.startsWith("/roadmap/") ? 0.8 : 0.7,
  }));
  const courseRoutes = courses.map((course) => ({
    url: `${siteConfig.url}/courses/${encodeURIComponent(course.slug)}`,
    lastModified: course.updatedAt,
    changeFrequency: "weekly" as const,
    priority: 0.8,
    ...(course.imageUrl ? { images: [course.imageUrl] } : {}),
  }));
  return [...staticRoutes, ...courseRoutes];
}
