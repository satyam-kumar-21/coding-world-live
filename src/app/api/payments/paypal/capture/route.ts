import { NextRequest, NextResponse } from "next/server";
import { AdminError, assertSameOrigin } from "@/lib/admin";
import { authSessionCookie, getSessionUser } from "@/lib/auth";
import { capturePaypalCheckout } from "@/lib/payment-gateways";

export const runtime = "nodejs";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const user = await getSessionUser(
      request.cookies.get(authSessionCookie)?.value,
    );
    if (!user) throw new AdminError("Sign in to finish your purchase.", 401);
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new AdminError("PayPal checkout details are incomplete.", 400);
    }
    if (
      !isRecord(body) ||
      typeof body.orderId !== "string" ||
      typeof body.paypalOrderId !== "string"
    ) {
      throw new AdminError("PayPal checkout details are incomplete.", 400);
    }
    await capturePaypalCheckout(
      body.orderId,
      body.paypalOrderId,
      user.email,
    );
    return NextResponse.json({ paid: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AdminError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    console.error(
      "PayPal capture failed:",
      error instanceof Error ? error.name : "UnknownError",
    );
    return NextResponse.json({ message: "Could not capture the payment." }, { status: 503 });
  }
}
