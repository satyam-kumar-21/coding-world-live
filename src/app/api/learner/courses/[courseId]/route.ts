import { NextRequest, NextResponse } from "next/server";
import { AdminError, listLearnerCourses } from "@/lib/admin";
import { authSessionCookie, getSessionUser } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ courseId: string }> },
) {
  try {
    const user = await getSessionUser(
      request.cookies.get(authSessionCookie)?.value,
    );
    if (!user) {
      return NextResponse.json({ message: "Sign in to watch this course." }, { status: 401 });
    }
    const { courseId } = await context.params;
    const courses = await listLearnerCourses(user.email);
    const course = courses.find((item) =>
      item._id === courseId || item.slug === courseId,
    );
    if (!course) throw new AdminError("You do not have access to this course.", 403);
    return NextResponse.json(
      { course },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof AdminError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    console.error(
      "Learner course detail failed:",
      error instanceof Error ? error.name : "UnknownError",
    );
    return NextResponse.json(
      { message: "Could not load the course." },
      { status: 503 },
    );
  }
}
