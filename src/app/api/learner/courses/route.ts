import { NextRequest, NextResponse } from "next/server";
import {
  AdminError,
  listLearnerCourseIds,
  listLearnerCourses,
} from "@/lib/admin";
import { authSessionCookie, getSessionUser } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const user = await getSessionUser(
      request.cookies.get(authSessionCookie)?.value,
    );
    if (!user) {
      return NextResponse.json({ message: "Sign in to view your courses." }, { status: 401 });
    }
    if (request.nextUrl.searchParams.get("idsOnly") === "1") {
      const courseIds = await listLearnerCourseIds(user.email);
      return NextResponse.json(
        { courseIds },
        { headers: { "Cache-Control": "no-store" } },
      );
    }

    const courses = await listLearnerCourses(user.email);
    return NextResponse.json(
      { courses },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof AdminError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    console.error(
      "Learner courses request failed:",
      error instanceof Error ? error.name : "UnknownError",
    );
    return NextResponse.json(
      { message: "Could not load your courses." },
      { status: 503 },
    );
  }
}
