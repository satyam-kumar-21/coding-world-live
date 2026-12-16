import type { Metadata } from "next";
import { CourseDetailClient } from "@/components/courses/course-store";
import { createPageMetadata } from "@/lib/metadata";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ courseId: string }>;
}): Promise<Metadata> {
  const { courseId } = await params;
  return createPageMetadata({
    title: "Course details | Coding World",
    description: "Explore course details, curriculum, and enrollment options from Coding World.",
    path: `/courses/${encodeURIComponent(courseId)}`,
  });
}

export default async function CoursePage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const { courseId } = await params;
  return <CourseDetailClient courseId={courseId} />;
}
