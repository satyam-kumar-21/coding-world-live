import { NextRequest, NextResponse } from "next/server";
import {
  addCourseModule,
  AdminError,
  adminSessionCookie,
  assertSameOrigin,
  isAdminSessionValid,
} from "@/lib/admin";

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
    if (!isAdminSessionValid(request.cookies.get(adminSessionCookie)?.value)) {
      throw new AdminError("Sign in to manage course modules.", 401);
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
      typeof body.title !== "string" ||
      !body.title.trim() ||
      body.title.length > 120
    ) {
      throw new AdminError("Enter a module name up to 120 characters.", 400);
    }
    const { courseId } = await context.params;
    const courseModule = await addCourseModule(courseId, body.title.trim());
    return NextResponse.json(
      { module: courseModule },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof AdminError) {
      return NextResponse.json(
        { message: error.message },
        { status: error.status, headers: { "Cache-Control": "no-store" } },
      );
    }
    console.error(
      "Admin course module creation failed:",
      error instanceof Error ? error.name : "UnknownError",
    );
    return NextResponse.json(
      { message: "Could not create the course module." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
