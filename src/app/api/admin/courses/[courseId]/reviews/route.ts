import { NextRequest, NextResponse } from "next/server";
import {
  AdminError,
  addAdminCourseReview,
  adminSessionCookie,
  assertSameOrigin,
  isAdminSessionValid,
  listAdminCourseReviews,
} from "@/lib/admin";

export const runtime = "nodejs";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requireAdmin(request: NextRequest) {
  if (!isAdminSessionValid(request.cookies.get(adminSessionCookie)?.value)) {
    throw new AdminError("Sign in to manage course reviews.", 401);
  }
}

function errorResponse(error: unknown) {
  if (error instanceof AdminError) {
    return NextResponse.json(
      { message: error.message },
      { status: error.status, headers: { "Cache-Control": "no-store" } },
    );
  }
  console.error(
    "Admin course review request failed:",
    error instanceof Error ? error.name : "UnknownError",
  );
  return NextResponse.json(
    { message: "Course reviews could not be managed." },
    { status: 503, headers: { "Cache-Control": "no-store" } },
  );
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ courseId: string }> },
) {
  try {
    requireAdmin(request);
    const { courseId } = await context.params;
    return NextResponse.json(
      { reviews: await listAdminCourseReviews(courseId) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ courseId: string }> },
) {
  try {
    assertSameOrigin(request);
    requireAdmin(request);
    if (!request.headers.get("content-type")?.startsWith("application/json")) {
      throw new AdminError("Request must use JSON.", 415);
    }
    const contentLength = Number(request.headers.get("content-length") ?? "0");
    if (Number.isFinite(contentLength) && contentLength > 8192) {
      throw new AdminError("Testimonial is too long.", 413);
    }
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new AdminError("Request body must be valid JSON.", 400);
    }
    if (
      !isRecord(body) ||
      typeof body.reviewerName !== "string" ||
      !body.reviewerName.trim() ||
      body.reviewerName.trim().length > 100 ||
      typeof body.rating !== "number" ||
      !Number.isSafeInteger(body.rating) ||
      body.rating < 1 ||
      body.rating > 5 ||
      (body.testimonial !== undefined &&
        (typeof body.testimonial !== "string" ||
          body.testimonial.length > 1500))
    ) {
      throw new AdminError("Enter a name, a rating from 1 to 5, and a testimonial under 1,500 characters.", 400);
    }
    const { courseId } = await context.params;
    const review = await addAdminCourseReview(
      courseId,
      body.reviewerName.trim(),
      body.rating,
      typeof body.testimonial === "string" ? body.testimonial.trim() : "",
    );
    return NextResponse.json(
      { review },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
