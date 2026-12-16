import { NextRequest, NextResponse } from "next/server";
import {
  AdminError,
  adminSessionCookie,
  assertSameOrigin,
  isAdminSessionValid,
  listAdminLearners,
  setLearnerStatus,
} from "@/lib/admin";

export const runtime = "nodejs";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function ensureAdmin(request: NextRequest) {
  if (!isAdminSessionValid(request.cookies.get(adminSessionCookie)?.value)) {
    throw new AdminError("Sign in to manage learners.", 401);
  }
}

function errorResponse(error: unknown) {
  if (error instanceof AdminError) {
    return NextResponse.json({ message: error.message }, { status: error.status });
  }
  console.error(
    "Admin learners request failed:",
    error instanceof Error ? error.name : "UnknownError",
  );
  return NextResponse.json({ message: "Could not load learner records." }, { status: 503 });
}

export async function GET(request: NextRequest) {
  try {
    ensureAdmin(request);
    return NextResponse.json(
      { learners: await listAdminLearners() },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    assertSameOrigin(request);
    ensureAdmin(request);
    const body: unknown = await request.json();
    if (
      !isRecord(body) ||
      typeof body.id !== "string" ||
      (body.status !== "active" && body.status !== "suspended")
    ) {
      throw new AdminError("Choose a learner and valid account status.", 400);
    }
    await setLearnerStatus(body.id, body.status);
    return NextResponse.json({ updated: true });
  } catch (error) {
    return errorResponse(error);
  }
}
