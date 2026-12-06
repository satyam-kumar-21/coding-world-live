import { NextRequest, NextResponse } from "next/server";
import {
  AuthError,
  authSessionCookie,
  authSessionLifetimeSeconds,
  beginRegistration,
  endSession,
  getSessionUser,
  requestPasswordResetOtp,
  resendRegistrationOtp,
  resetPassword,
  signIn,
  verifyPasswordResetOtp,
  verifyRegistrationOtp,
} from "@/lib/auth";

export const runtime = "nodejs";

type RequestBody = Record<string, unknown>;

function isRecord(value: unknown): value is RequestBody {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getString(body: RequestBody, key: string): string;
function getString(
  body: RequestBody,
  key: string,
  optional: true,
): string | undefined;
function getString(body: RequestBody, key: string, optional = false) {
  const value = body[key];
  if (optional && value === undefined) return undefined;
  if (typeof value !== "string") {
    throw new AuthError(`Invalid ${key} value.`, 400);
  }
  return value;
}

async function parseBody(request: NextRequest): Promise<RequestBody> {
  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > 16_384) {
    throw new AuthError("Request is too large.", 413);
  }
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    throw new AuthError("Request must use JSON.", 415);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new AuthError("Request body must be valid JSON.", 400);
  }
  if (!isRecord(body)) throw new AuthError("Invalid request body.", 400);
  return body;
}

function assertSameOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (!origin) {
    throw new AuthError("Request origin could not be verified.", 403);
  }

  try {
    if (new URL(origin).origin !== request.nextUrl.origin) {
      throw new AuthError("Cross-origin authentication request rejected.", 403);
    }
  } catch (error) {
    if (error instanceof AuthError) throw error;
    throw new AuthError("Request origin could not be verified.", 403);
  }
}

function jsonResponse(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

function setSessionCookie(response: NextResponse, token: string) {
  response.cookies.set(authSessionCookie, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: authSessionLifetimeSeconds,
  });
}

function handleError(error: unknown) {
  if (error instanceof AuthError) {
    return jsonResponse({ message: error.message }, error.status);
  }
  console.error(
    "Authentication request failed:",
    error instanceof Error ? error.name : "UnknownError",
  );
  return jsonResponse(
    { message: "The authentication service is temporarily unavailable." },
    503,
  );
}

export async function GET(request: NextRequest) {
  try {
    const user = await getSessionUser(
      request.cookies.get(authSessionCookie)?.value,
    );
    return jsonResponse({ user });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const body = await parseBody(request);
    const action = getString(body, "action");

    switch (action) {
      case "register": {
        await beginRegistration(
          {
            name: getString(body, "name"),
            email: getString(body, "email"),
            phone: getString(body, "phone", true),
            password: getString(body, "password"),
          },
          request,
        );
        return jsonResponse({ message: "A verification code has been sent." });
      }
      case "resend-registration": {
        await resendRegistrationOtp(getString(body, "email"), request);
        return jsonResponse({ message: "A new verification code has been sent." });
      }
      case "verify-registration": {
        const result = await verifyRegistrationOtp(
          getString(body, "email"),
          getString(body, "otp"),
          request,
        );
        const response = jsonResponse({ user: result.user });
        setSessionCookie(response, result.sessionToken);
        return response;
      }
      case "sign-in": {
        const result = await signIn(
          getString(body, "email"),
          getString(body, "password"),
          request,
        );
        const response = jsonResponse({ user: result.user });
        setSessionCookie(response, result.sessionToken);
        return response;
      }
      case "request-password-reset": {
        await requestPasswordResetOtp(getString(body, "email"), request);
        return jsonResponse({
          message: "If an account exists, a reset code has been sent.",
        });
      }
      case "verify-password-reset": {
        const resetToken = await verifyPasswordResetOtp(
          getString(body, "email"),
          getString(body, "otp"),
          request,
        );
        return jsonResponse({ resetToken });
      }
      case "reset-password": {
        await resetPassword(
          getString(body, "email"),
          getString(body, "resetToken"),
          getString(body, "password"),
          request,
        );
        return jsonResponse({ message: "Password updated." });
      }
      case "sign-out": {
        await endSession(request.cookies.get(authSessionCookie)?.value);
        const response = jsonResponse({ message: "Signed out." });
        response.cookies.set(authSessionCookie, "", {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "lax",
          path: "/",
          maxAge: 0,
        });
        return response;
      }
      default:
        throw new AuthError("Unknown authentication action.", 400);
    }
  } catch (error) {
    return handleError(error);
  }
}
