import { LearnerProfile } from "@/components/auth/learner-profile";
import { createPageMetadata } from "@/lib/metadata";

export const metadata = createPageMetadata({
  title: "Your profile | Coding World",
  description: "Manage your Coding World learner profile and course library.",
  path: "/profile",
  noIndex: true,
});

export default function ProfilePage() {
  return <LearnerProfile />;
}
