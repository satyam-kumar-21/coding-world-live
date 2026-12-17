import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import {
  CourseDetailClient,
  type CourseDetail,
} from "@/components/courses/course-store";
import { AdminError, getPublishedCourse } from "@/lib/admin";
import { createPageMetadata } from "@/lib/metadata";
import { siteConfig } from "@/lib/site";

const getCourse = cache((courseId: string) => getPublishedCourse(courseId));

function descriptionForSearch(subtitle: string, category: string) {
  const text = `${subtitle} Explore lessons in this ${category.toLowerCase()} course from Coding World.`;
  if (text.length <= 160) return text;
  const shortened = text.slice(0, 157);
  const lastSpace = shortened.lastIndexOf(" ");
  return `${shortened.slice(0, lastSpace > 110 ? lastSpace : 157).trimEnd()}...`;
}

function courseKeywords(course: Awaited<ReturnType<typeof getCourse>>) {
  return [...new Set([
    course.title,
    `${course.category} course`,
    `${course.level} ${course.category}`,
    `${course.category} online course`,
    "online programming course",
    "learn programming online",
    "Coding World",
    ...course.learningOutcomes.slice(0, 3),
  ])];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ courseId: string }>;
}): Promise<Metadata> {
  const { courseId } = await params;
  try {
    const course = await getCourse(courseId);
    return createPageMetadata({
      title: course.title,
      description: descriptionForSearch(course.subtitle, course.category),
      path: `/courses/${encodeURIComponent(course.slug)}`,
      keywords: courseKeywords(course),
      image: course.imageUrl,
    });
  } catch (error) {
    if (error instanceof AdminError && error.status === 404) {
      return createPageMetadata({
        title: "Course not found | Coding World",
        description: "This course is not currently available in the Coding World course catalog.",
        path: `/courses/${encodeURIComponent(courseId)}`,
        noIndex: true,
      });
    }
    throw error;
  }
}

export default async function CoursePage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const { courseId } = await params;
  let course: Awaited<ReturnType<typeof getCourse>>;
  try {
    course = await getCourse(courseId);
  } catch (error) {
    if (error instanceof AdminError && error.status === 404) notFound();
    throw error;
  }

  const initialCourse: CourseDetail = {
    id: course._id,
    slug: course.slug,
    title: course.title,
    subtitle: course.subtitle,
    description: course.description,
    category: course.category,
    level: course.level,
    language: course.language,
    price: course.price,
    priceAmountMinor: course.priceAmountMinor,
    listPriceAmountMinor: course.listPriceAmountMinor,
    discountReason: course.discountReason,
    currency: course.currency,
    imageUrl: course.imageUrl,
    certificateEnabled: course.certificateEnabled,
    learningOutcomes: course.learningOutcomes,
    lectureCount: course.lectures.length,
    requirements: course.requirements,
    modules: course.modules.map(({ id, title }) => ({ id, title })),
    lectures: course.lectures.map((lecture) => ({
      id: lecture.id,
      moduleId: lecture.moduleId ?? "",
      title: lecture.title,
      description: lecture.description ?? "",
      durationSeconds: lecture.durationSeconds,
      thumbnailUrl: lecture.thumbnailUrl,
      resources: lecture.resources.map(({ id, title }) => ({ id, title })),
    })),
  };
  const courseUrl = new URL(
    `/courses/${encodeURIComponent(course.slug)}`,
    siteConfig.url,
  ).toString();
  const courseSchema = {
    "@context": "https://schema.org",
    "@type": "Course",
    name: course.title,
    description: descriptionForSearch(course.subtitle, course.category),
    url: courseUrl,
    inLanguage: course.language,
    educationalLevel: course.level,
    teaches: course.learningOutcomes,
    provider: {
      "@type": "Organization",
      name: siteConfig.name,
      url: siteConfig.url,
    },
    ...(course.imageUrl ? { image: course.imageUrl } : {}),
    ...(typeof course.priceAmountMinor === "number" && course.currency
      ? {
          offers: {
            "@type": "Offer",
            price: (course.priceAmountMinor / 100).toFixed(2),
            priceCurrency: course.currency,
            availability: "https://schema.org/InStock",
            url: courseUrl,
          },
        }
      : {}),
  };
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: siteConfig.url },
      { "@type": "ListItem", position: 2, name: "Courses", item: `${siteConfig.url}/courses` },
      { "@type": "ListItem", position: 3, name: course.title, item: courseUrl },
    ],
  };
  const structuredData = JSON.stringify([courseSchema, breadcrumbSchema]).replace(
    /</g,
    "\\u003c",
  );

  return (
    <>
      <CourseDetailClient courseId={courseId} initialCourse={initialCourse} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: structuredData }}
      />
    </>
  );
}
