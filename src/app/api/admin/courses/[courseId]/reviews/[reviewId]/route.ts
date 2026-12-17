import { NextRequest, NextResponse } from "next/server";
import {
  AdminError,
  adminSessionCookie,
  approveCourseReview,
  assertSameOrigin,
  deleteCourseReview,
  isAdminSessionValid,
} from "@/lib/admin";

export const runtime = "nodejs";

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
    "Admin course review update failed:",
    error instanceof Error ? error.name : "UnknownError",
  );
  return NextResponse.json(
    { message: "The course review could not be updated." },
    { status: 503, headers: { "Cache-Control": "no-store" } },
  );
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ courseId: string; reviewId: string }> },
) {
  try {
    assertSameOrigin(request);
    requireAdmin(request);
    const { courseId, reviewId } = await context.params;
    await approveCourseReview(courseId, reviewId);
    return NextResponse.json({ updated: true });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ courseId: string; reviewId: string }> },
) {
  try {
    assertSameOrigin(request);
    requireAdmin(request);
    const { courseId, reviewId } = await context.params;
    await deleteCourseReview(courseId, reviewId);
    return NextResponse.json({ deleted: true });
  } catch (error) {
    return errorResponse(error);
  }
}
