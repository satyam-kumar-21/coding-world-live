import { toNextJsHandler } from "better-auth/next-js";
import { NextResponse } from "next/server";
import { getAuth } from "@/lib/auth";

export const runtime = "nodejs";

async function handleAuthRequest(request: Request) {
  let auth;
  try {
    auth = getAuth();
  } catch (error) {
    console.error(
      "Authentication configuration error:",
      error instanceof Error ? error.message : "Unknown configuration error.",
    );
    return NextResponse.json(
      { message: "Authentication service is not configured." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  const handlers = toNextJsHandler(auth);
  return request.method === "GET"
    ? handlers.GET(request)
    : handlers.POST(request);
}

export const GET = handleAuthRequest;
export const POST = handleAuthRequest;
