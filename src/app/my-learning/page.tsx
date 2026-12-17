import { LearnerLibrary } from "@/components/courses/learner-experience";
import { createPageMetadata } from "@/lib/metadata";

export const metadata = createPageMetadata({
  title: "My learning | Coding World",
  description: "Access your Coding World course library.",
  path: "/my-learning",
  noIndex: true,
});

export default function MyLearningPage() {
  return <LearnerLibrary />;
}
