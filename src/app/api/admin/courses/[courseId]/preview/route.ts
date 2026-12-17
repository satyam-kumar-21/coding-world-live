import { NextRequest, NextResponse } from "next/server";
import {
  AdminError,
  adminSessionCookie,
  getAdminCoursePreview,
  isAdminSessionValid,
} from "@/lib/admin";

export const runtime = "nodejs";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ courseId: string }> },
) {
  try {
    if (!isAdminSessionValid(request.cookies.get(adminSessionCookie)?.value)) {
      throw new AdminError("Sign in to preview courses.", 401);
    }
    const { courseId } = await context.params;
    const course = await getAdminCoursePreview(courseId);
    return NextResponse.json(
      { course },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof AdminError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    console.error(
      "Admin course preview failed:",
      error instanceof Error ? error.name : "UnknownError",
    );
    return NextResponse.json(
      { message: "Could not load the course preview." },
      { status: 503 },
    );
  }
}
