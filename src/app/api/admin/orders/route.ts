import { NextRequest, NextResponse } from "next/server";
import {
  AdminError,
  adminSessionCookie,
  isAdminSessionValid,
  listAdminOrders,
} from "@/lib/admin";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  if (!isAdminSessionValid(request.cookies.get(adminSessionCookie)?.value)) {
    return NextResponse.json({ message: "Sign in to view orders." }, { status: 401 });
  }
  try {
    return NextResponse.json(
      { orders: await listAdminOrders() },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof AdminError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    console.error(
      "Admin orders request failed:",
      error instanceof Error ? error.name : "UnknownError",
    );
    return NextResponse.json({ message: "Could not load orders." }, { status: 503 });
  }
}
