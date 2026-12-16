import { NextRequest, NextResponse } from "next/server";
import {
  AdminError,
  adminSessionCookie,
  getAdminOverview,
  isAdminSessionValid,
} from "@/lib/admin";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  if (!isAdminSessionValid(request.cookies.get(adminSessionCookie)?.value)) {
    return NextResponse.json({ message: "Sign in to view the dashboard." }, { status: 401 });
  }
  try {
    return NextResponse.json(await getAdminOverview(), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (error instanceof AdminError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    console.error(
      "Admin overview failed:",
      error instanceof Error ? error.name : "UnknownError",
    );
    return NextResponse.json(
      { message: "Could not load dashboard data." },
      { status: 503 },
    );
  }
}
