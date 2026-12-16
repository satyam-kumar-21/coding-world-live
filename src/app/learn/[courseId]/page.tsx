import { CoursePlayer } from "@/components/courses/learner-experience";
import { createPageMetadata } from "@/lib/metadata";

export const metadata = createPageMetadata({
  title: "Course player | Coding World",
  description: "Continue learning with your Coding World course.",
  path: "/my-learning",
});

export default async function LearnPage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const { courseId } = await params;
  return <CoursePlayer courseId={courseId} />;
}
