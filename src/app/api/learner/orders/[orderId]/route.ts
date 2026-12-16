import { NextRequest, NextResponse } from "next/server";
import { AdminError, getOrderForLearner } from "@/lib/admin";
import { authSessionCookie, getSessionUser } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ orderId: string }> },
) {
  try {
    const user = await getSessionUser(
      request.cookies.get(authSessionCookie)?.value,
    );
    if (!user) {
      return NextResponse.json({ message: "Sign in to view your order." }, { status: 401 });
    }
    const { orderId } = await context.params;
    const order = await getOrderForLearner(orderId, user.email);
    if (!order) throw new AdminError("Order was not found.", 404);
    return NextResponse.json(
      {
        order: {
          id: order._id.toHexString(),
          courseTitle: order.courseTitle,
          amount: order.amount,
          currency: order.currency,
          status: order.status,
        },
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof AdminError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    console.error(
      "Learner order request failed:",
      error instanceof Error ? error.name : "UnknownError",
    );
    return NextResponse.json(
      { message: "Could not load this order." },
      { status: 503 },
    );
  }
}
