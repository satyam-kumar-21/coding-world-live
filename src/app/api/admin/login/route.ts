import { NextRequest, NextResponse } from "next/server";
import {
  AdminError,
  adminSessionCookie,
  adminSessionLifetimeSeconds,
  assertSameOrigin,
  createAdminSession,
  isAdminSessionValid,
  verifyAdminCredentials,
} from "@/lib/admin";

export const runtime = "nodejs";

function jsonResponse(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function handleError(error: unknown) {
  if (error instanceof AdminError) {
    return jsonResponse({ message: error.message }, error.status);
  }
  console.error(
    "Admin login failed:",
    error instanceof Error ? error.name : "UnknownError",
  );
  return jsonResponse({ message: "Admin login is temporarily unavailable." }, 503);
}

export async function GET(request: NextRequest) {
  return jsonResponse({
    authenticated: isAdminSessionValid(
      request.cookies.get(adminSessionCookie)?.value,
    ),
  });
}

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const length = Number(request.headers.get("content-length") ?? "0");
    if (Number.isFinite(length) && length > 4096) {
      throw new AdminError("Request is too large.", 413);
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
      typeof body.email !== "string" ||
      typeof body.password !== "string"
    ) {
      throw new AdminError("Enter your admin email and password.", 400);
    }

    if (!verifyAdminCredentials(body.email, body.password)) {
      return jsonResponse({ message: "Email or password is incorrect." }, 401);
    }

    const response = jsonResponse({ authenticated: true });
    response.cookies.set(adminSessionCookie, createAdminSession(), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      maxAge: adminSessionLifetimeSeconds,
    });
    return response;
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const response = jsonResponse({ authenticated: false });
    response.cookies.set(adminSessionCookie, "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      maxAge: 0,
    });
    return response;
  } catch (error) {
    return handleError(error);
  }
}
