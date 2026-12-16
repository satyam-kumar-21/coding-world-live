import { NextRequest, NextResponse } from "next/server";
import { AdminError } from "@/lib/admin";
import { processPaypalWebhook } from "@/lib/payment-gateways";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.text();
    await processPaypalWebhook(rawBody, request.headers);
    return NextResponse.json({ received: true });
  } catch (error) {
    if (error instanceof AdminError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    console.error(
      "PayPal webhook processing failed:",
      error instanceof Error ? error.name : "UnknownError",
    );
    return NextResponse.json({ message: "Could not process webhook." }, { status: 503 });
  }
}
