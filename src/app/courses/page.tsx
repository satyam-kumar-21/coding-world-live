import { PageEnter } from "@/components/animations/page-enter";
import {
  CourseStore,
  type StoreCourse,
} from "@/components/courses/course-store";
import { AdminError, getPublishedCourses } from "@/lib/admin";
import { createPageMetadata } from "@/lib/metadata";

export const metadata = createPageMetadata({
  title: "Online Coding Courses | Web Development & Programming | Coding World",
  description:
    "Learn programming online with practical web development courses, clear lessons, downloadable resources, and two-year course access from Coding World.",
  path: "/courses",
  keywords: [
    "online coding courses",
    "coding courses for beginners",
    "programming courses online",
    "web development courses",
    "web development course",
    "full-stack development course",
    "MERN stack course",
    "React.js course",
    "Node.js backend course",
    "JavaScript course",
    "Node.js course",
    "backend development course",
    "Coding World Academy",
  ],
});

export const runtime = "nodejs";

export default async function CoursesPage() {
  let initialCourses: StoreCourse[] | undefined;
  try {
    const courses = await getPublishedCourses();
    initialCourses = courses.map((course) => ({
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
      certificateEnabled: course.certificateEnabled,
      imageUrl: course.imageUrl,
      learningOutcomes: course.learningOutcomes,
      lectureCount: course.lectures.length,
    }));
  } catch (error) {
    if (!(error instanceof AdminError)) throw error;
  }

  return (
    <PageEnter>
      <section className="route-hero course-hero">
        <div className="ambient route-glow" aria-hidden="true" />
        <div className="container course-hero-inner">
          <div>
            <span className="eyebrow">CODING WORLD ACADEMY</span>
            <h1>Build real skills. <span className="gradient-text">One lesson at a time.</span></h1>
            <p className="body-copy">Explore practical, self-paced courses designed to make complex technology easier to understand and apply.</p>
          </div>
          <div className="course-signal" aria-hidden="true">
            <div className="signal-ring"><span /><span /></div>
            <div className="signal-label"><span>CODING WORLD</span><strong>LEARN BY BUILDING</strong><small>YOUR NEXT SKILL STARTS HERE</small></div>
          </div>
        </div>
      </section>
      <CourseStore initialCourses={initialCourses} />
    </PageEnter>
  );
}
