import { NextRequest, NextResponse } from "next/server";
import {
  AdminError,
  assertSameOrigin,
  getOrderForLearner,
  setOrderFailed,
} from "@/lib/admin";
import { authSessionCookie, getSessionUser } from "@/lib/auth";

export const runtime = "nodejs";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const user = await getSessionUser(request.cookies.get(authSessionCookie)?.value);
    if (!user) throw new AdminError("Sign in to update this checkout.", 401);
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new AdminError("Checkout details are incomplete.", 400);
    }
    if (!isRecord(body) || typeof body.orderId !== "string") {
      throw new AdminError("Checkout details are incomplete.", 400);
    }
    const order = await getOrderForLearner(body.orderId, user.email);
    if (!order) throw new AdminError("Order was not found.", 404);
    if (order.status === "pending") await setOrderFailed(body.orderId);
    return NextResponse.json({ status: order.status === "pending" ? "failed" : order.status });
  } catch (error) {
    if (error instanceof AdminError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    console.error(
      "Checkout cancellation failed:",
      error instanceof Error ? error.name : "UnknownError",
    );
    return NextResponse.json({ message: "Could not update checkout status." }, { status: 503 });
  }
}
