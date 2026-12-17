import { NextRequest, NextResponse } from "next/server";
import { AdminError, getPublishedCourse } from "@/lib/admin";

export const runtime = "nodejs";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ courseId: string }> },
) {
  try {
    const { courseId } = await context.params;
    const course = await getPublishedCourse(courseId);
    return NextResponse.json(
      {
        course: {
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
          requirements: course.requirements,
          learningOutcomes: course.learningOutcomes,
          lectureCount: course.lectures.length,
          modules: course.modules,
          lectures: course.lectures.map(({ id, moduleId, title, description, durationSeconds, thumbnailUrl, resources }) => ({
            id,
            moduleId,
            title,
            description,
            durationSeconds,
            thumbnailUrl,
            resources: resources.map(({ id: resourceId, title: resourceTitle }) => ({
              id: resourceId,
              title: resourceTitle,
            })),
          })),
        },
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof AdminError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    console.error(
      "Public course detail failed:",
      error instanceof Error ? error.name : "UnknownError",
    );
    return NextResponse.json(
      { message: "Course details are temporarily unavailable." },
      { status: 503 },
    );
  }
}
