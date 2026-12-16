import { NextRequest, NextResponse } from "next/server";
import {
  AdminError,
  adminSessionCookie,
  assertSameOrigin,
  isAdminSessionValid,
  type PaymentProvider,
} from "@/lib/admin";
import {
  getAdminPaymentSettings,
  saveAdminPaymentSettings,
  type PaymentMode,
} from "@/lib/payment-settings";

export const runtime = "nodejs";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requireAdmin(request: NextRequest) {
  if (!isAdminSessionValid(request.cookies.get(adminSessionCookie)?.value)) {
    throw new AdminError("Sign in to manage payment settings.", 401);
  }
}

function errorResponse(error: unknown) {
  if (error instanceof AdminError) {
    return NextResponse.json({ message: error.message }, { status: error.status });
  }
  console.error(
    "Admin payment settings failed:",
    error instanceof Error ? error.name : "UnknownError",
  );
  return NextResponse.json(
    { message: "Could not load or save payment settings." },
    { status: 503 },
  );
}

export async function GET(request: NextRequest) {
  try {
    requireAdmin(request);
    return NextResponse.json(await getAdminPaymentSettings(), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    assertSameOrigin(request);
    requireAdmin(request);
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new AdminError("Request body must be valid JSON.", 400);
    }
    if (
      !isRecord(body) ||
      !["razorpay", "stripe", "paypal"].includes(String(body.provider)) ||
      (body.mode !== "test" && body.mode !== "live") ||
      !isRecord(body.credentials) ||
      Object.values(body.credentials).some((value) => typeof value !== "string")
    ) {
      throw new AdminError("Choose a provider and enter valid credentials.", 400);
    }
    const settings = await saveAdminPaymentSettings({
      provider: body.provider as PaymentProvider,
      mode: body.mode as PaymentMode,
      credentials: body.credentials as Record<string, string>,
    });
    return NextResponse.json(settings, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
