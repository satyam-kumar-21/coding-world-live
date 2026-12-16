import { NextRequest, NextResponse } from "next/server";
import {
  AdminError,
  adminSessionCookie,
  assertSameOrigin,
  isAdminSessionValid,
  setCourseStatus,
  updateCourseDetails,
} from "@/lib/admin";
import { readCourseDetails } from "@/lib/admin-course-input";

export const runtime = "nodejs";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function jsonResponse(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ courseId: string }> },
) {
  try {
    assertSameOrigin(request);
    if (!isAdminSessionValid(request.cookies.get(adminSessionCookie)?.value)) {
      throw new AdminError("Sign in to manage courses.", 401);
    }
    if (!request.headers.get("content-type")?.startsWith("application/json")) {
      throw new AdminError("Request must use JSON.", 415);
    }
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new AdminError("Request body must be valid JSON.", 400);
    }
    if (
      !isRecord(body) ||
      (body.status !== "active" && body.status !== "inactive")
    ) {
      throw new AdminError("Choose active or inactive status.", 400);
    }
    const { courseId } = await context.params;
    await setCourseStatus(courseId, body.status);
    return jsonResponse({ updated: true });
  } catch (error) {
    if (error instanceof AdminError) {
      return jsonResponse({ message: error.message }, error.status);
    }
    console.error(
      "Admin course update failed:",
      error instanceof Error ? error.name : "UnknownError",
    );
    return jsonResponse({ message: "Could not update the course." }, 503);
  }
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ courseId: string }> },
) {
  try {
    assertSameOrigin(request);
    if (!isAdminSessionValid(request.cookies.get(adminSessionCookie)?.value)) {
      throw new AdminError("Sign in to manage courses.", 401);
    }
    if (!request.headers.get("content-type")?.startsWith("application/json")) {
      throw new AdminError("Request must use JSON.", 415);
    }
    const lengthHeader = request.headers.get("content-length");
    const length = lengthHeader === null ? null : Number(lengthHeader);
    if (length !== null && (!Number.isSafeInteger(length) || length < 1)) {
      throw new AdminError("Request body must be valid JSON.", 400);
    }
    if (length !== null && length > 32_768) {
      throw new AdminError("Request is too large.", 413);
    }
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new AdminError("Request body must be valid JSON.", 400);
    }
    const { courseId } = await context.params;
    await updateCourseDetails(courseId, readCourseDetails(body));
    return jsonResponse({ updated: true });
  } catch (error) {
    if (error instanceof AdminError) {
      return jsonResponse({ message: error.message }, error.status);
    }
    console.error(
      "Admin course details update failed:",
      error instanceof Error ? error.name : "UnknownError",
    );
    return jsonResponse({ message: "Could not update course details." }, 503);
  }
}
