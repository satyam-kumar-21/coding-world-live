import { NextRequest, NextResponse } from "next/server";
import {
  AdminError,
  getPublishedCourseReviews,
} from "@/lib/admin";
import { authSessionCookie, getSessionUser } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ courseId: string }> },
) {
  try {
    const token = request.cookies.get(authSessionCookie)?.value;
    const user = token ? await getSessionUser(token) : null;
    const { courseId } = await context.params;
    const result = await getPublishedCourseReviews(courseId, user?.email);
    return NextResponse.json(result, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (error instanceof AdminError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    console.error(
      "Published course reviews could not be loaded:",
      error instanceof Error ? error.name : "UnknownError",
    );
    return NextResponse.json(
      { message: "Course reviews could not be loaded." },
      { status: 503 },
    );
  }
}
