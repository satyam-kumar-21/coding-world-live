import { NextResponse } from "next/server";
import { AdminError, getPublishedCourses } from "@/lib/admin";

export const runtime = "nodejs";

export async function GET() {
  try {
    const courses = await getPublishedCourses();
    return NextResponse.json(
      {
        courses: courses.map((course) => ({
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
        })),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof AdminError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    console.error(
      "Public course catalog failed:",
      error instanceof Error ? error.name : "UnknownError",
    );
    return NextResponse.json(
      { message: "Course catalog is temporarily unavailable." },
      { status: 503 },
    );
  }
}
