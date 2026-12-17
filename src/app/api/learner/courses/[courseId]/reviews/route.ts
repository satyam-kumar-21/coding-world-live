import { NextRequest, NextResponse } from "next/server";
import {
  AdminError,
  assertSameOrigin,
  submitLearnerCourseReview,
} from "@/lib/admin";
import { authSessionCookie, getSessionUser } from "@/lib/auth";

export const runtime = "nodejs";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ courseId: string }> },
) {
  try {
    assertSameOrigin(request);
    const user = await getSessionUser(
      request.cookies.get(authSessionCookie)?.value,
    );
    if (!user) throw new AdminError("Sign in to review this course.", 401);
    if (!request.headers.get("content-type")?.startsWith("application/json")) {
      throw new AdminError("Request must use JSON.", 415);
    }
    const contentLength = Number(request.headers.get("content-length") ?? "0");
    if (Number.isFinite(contentLength) && contentLength > 8192) {
      throw new AdminError("Review is too long.", 413);
    }
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new AdminError("Request body must be valid JSON.", 400);
    }
    if (
      !isRecord(body) ||
      typeof body.rating !== "number" ||
      !Number.isSafeInteger(body.rating) ||
      body.rating < 1 ||
      body.rating > 5 ||
      (body.testimonial !== undefined &&
        (typeof body.testimonial !== "string" ||
          body.testimonial.length > 1500))
    ) {
      throw new AdminError("Provide a rating from 1 to 5 and a review under 1,500 characters.", 400);
    }
    const { courseId } = await context.params;
    const review = await submitLearnerCourseReview(
      user.email,
      courseId,
      body.rating,
      typeof body.testimonial === "string" ? body.testimonial.trim() : "",
    );
    return NextResponse.json(
      { review },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof AdminError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    console.error(
      "Learner course review could not be submitted:",
      error instanceof Error ? error.name : "UnknownError",
    );
    return NextResponse.json(
      { message: "Your review could not be submitted." },
      { status: 503 },
    );
  }
}
