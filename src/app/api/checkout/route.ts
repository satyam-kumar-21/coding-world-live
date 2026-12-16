import { NextRequest, NextResponse } from "next/server";
import {
  AdminError,
  assertSameOrigin,
  beginCourseOrder,
} from "@/lib/admin";
import { authSessionCookie, getSessionUser } from "@/lib/auth";
import { createGatewayCheckout } from "@/lib/payment-gateways";
import { getActiveProviderCredentials } from "@/lib/payment-settings";

export const runtime = "nodejs";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    if (!request.headers.get("content-type")?.startsWith("application/json")) {
      throw new AdminError("Request must use JSON.", 415);
    }
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new AdminError("Request body must be valid JSON.", 400);
    }
    if (!isRecord(body) || typeof body.courseId !== "string") {
      throw new AdminError("Choose a course to purchase.", 400);
    }
    const user = await getSessionUser(
      request.cookies.get(authSessionCookie)?.value,
    );
    if (!user) throw new AdminError("Sign in to purchase a course.", 401);

    const activeProvider = await getActiveProviderCredentials();
    const order = await beginCourseOrder(
      user.email,
      body.courseId,
      activeProvider.provider,
    );
    const checkout = await createGatewayCheckout(order, request.nextUrl.origin);
    return NextResponse.json(checkout, {
      status: 201,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (error instanceof AdminError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    console.error(
      "Course checkout initialization failed:",
      error instanceof Error ? error.name : "UnknownError",
    );
    return NextResponse.json(
      { message: "Could not start checkout. Please try again." },
      { status: 503 },
    );
  }
}
