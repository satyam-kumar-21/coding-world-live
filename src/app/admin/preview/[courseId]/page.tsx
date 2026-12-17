import type { Metadata } from "next";
import { CoursePlayer } from "@/components/courses/learner-experience";
import { createPageMetadata } from "@/lib/metadata";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ courseId: string }>;
}): Promise<Metadata> {
  const { courseId } = await params;
  return createPageMetadata({
    title: "Student course preview | Coding World",
    description: "Preview a course as a learner.",
    path: `/admin/preview/${encodeURIComponent(courseId)}`,
    noIndex: true,
  });
}

export default async function AdminCoursePreviewPage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const { courseId } = await params;
  return <CoursePlayer adminPreview courseId={courseId} />;
}
