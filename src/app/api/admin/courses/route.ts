import { NextRequest, NextResponse } from "next/server";
import {
  AdminError,
  adminSessionCookie,
  assertSameOrigin,
  createCourse,
  isAdminSessionValid,
  listAdminCourses,
} from "@/lib/admin";
import { readCourseDetails } from "@/lib/admin-course-input";

export const runtime = "nodejs";

function jsonResponse(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

function requireAdmin(request: NextRequest) {
  if (
    !isAdminSessionValid(request.cookies.get(adminSessionCookie)?.value)
  ) {
    throw new AdminError("Sign in to manage courses.", 401);
  }
}

function handleError(error: unknown) {
  if (error instanceof AdminError) {
    return jsonResponse({ message: error.message }, error.status);
  }
  console.error(
    "Admin course request failed:",
    error instanceof Error ? error.name : "UnknownError",
  );
  return jsonResponse({ message: "Could not load or save courses." }, 503);
}

export async function GET(request: NextRequest) {
  try {
    requireAdmin(request);
    return jsonResponse({ courses: await listAdminCourses() });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    requireAdmin(request);
    const length = Number(request.headers.get("content-length") ?? "0");
    if (Number.isFinite(length) && length > 32_768) {
      throw new AdminError("Request is too large.", 413);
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
    const course = await createCourse(readCourseDetails(body));
    return jsonResponse({ course }, 201);
  } catch (error) {
    return handleError(error);
  }
}
