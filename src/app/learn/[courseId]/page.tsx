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
    title: "Course player | Coding World",
    description:
      "Continue your enrolled course lessons in the Coding World learner workspace.",
    path: `/learn/${encodeURIComponent(courseId)}`,
    noIndex: true,
  });
}

export default async function LearnPage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const { courseId } = await params;
  return <CoursePlayer courseId={courseId} />;
}
