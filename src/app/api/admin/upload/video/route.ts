import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  AdminError,
  adminSessionCookie,
  assertSameOrigin,
  isAdminSessionValid,
} from "@/lib/admin";

export const runtime = "nodejs";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function errorResponse(error: unknown) {
  if (error instanceof AdminError) {
    return NextResponse.json(
      { message: error.message },
      { status: error.status, headers: { "Cache-Control": "no-store" } },
    );
  }
  console.error(
    "Bunny Stream upload setup failed:",
    error instanceof Error ? error.name : "UnknownError",
  );
  return NextResponse.json(
    { message: "Video upload could not be prepared. Check Bunny Stream configuration and retry." },
    { status: 502, headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    if (!isAdminSessionValid(request.cookies.get(adminSessionCookie)?.value)) {
      throw new AdminError("Sign in to upload lectures.", 401);
    }

    const libraryId = process.env.BUNNY_STREAM_LIBRARY_ID;
    const apiKey = process.env.BUNNY_STREAM_API_KEY;
    if (!libraryId || !apiKey) {
      throw new AdminError(
        "Bunny Stream is not configured. Set BUNNY_STREAM_LIBRARY_ID and BUNNY_STREAM_API_KEY.",
        503,
      );
    }

    let payload: unknown;
    try {
      payload = await request.json();
    } catch {
      throw new AdminError("The video upload request was invalid.", 400);
    }
    const title =
      isRecord(payload) && typeof payload.title === "string"
        ? payload.title.trim()
        : "";
    const fileType =
      isRecord(payload) && typeof payload.fileType === "string"
        ? payload.fileType
        : "";
    if (!title || title.length > 120) {
      throw new AdminError("Enter a valid lecture title.", 400);
    }
    if (!fileType.startsWith("video/")) {
      throw new AdminError("Upload a supported video file.", 415);
    }

    const baseUrl = `https://video.bunnycdn.com/library/${encodeURIComponent(libraryId)}`;
    const createResponse = await fetch(`${baseUrl}/videos`, {
      method: "POST",
      headers: {
        AccessKey: apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ title }),
      cache: "no-store",
    });
    if (!createResponse.ok) {
      throw new AdminError(
        `Bunny Stream could not create the video (${createResponse.status}).`,
        502,
      );
    }
    const created: unknown = await createResponse.json();
    if (!isRecord(created) || typeof created.guid !== "string" || !created.guid) {
      throw new AdminError("Bunny Stream returned an invalid video response.", 502);
    }

    const videoId = created.guid;
    const expirationTime = Math.floor(Date.now() / 1000) + 24 * 60 * 60;
    const signature = createHash("sha256")
      .update(`${libraryId}${apiKey}${expirationTime}${videoId}`)
      .digest("hex");
    const videoUrl = `https://iframe.mediadelivery.net/embed/${encodeURIComponent(libraryId)}/${encodeURIComponent(videoId)}`;

    return NextResponse.json(
      {
        videoId,
        videoUrl,
        upload: { libraryId, expirationTime, signature },
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    assertSameOrigin(request);
    if (!isAdminSessionValid(request.cookies.get(adminSessionCookie)?.value)) {
      throw new AdminError("Sign in to manage lecture uploads.", 401);
    }

    const libraryId = process.env.BUNNY_STREAM_LIBRARY_ID;
    const apiKey = process.env.BUNNY_STREAM_API_KEY;
    if (!libraryId || !apiKey) {
      throw new AdminError(
        "Bunny Stream is not configured. Set BUNNY_STREAM_LIBRARY_ID and BUNNY_STREAM_API_KEY.",
        503,
      );
    }

    const videoId = new URL(request.url).searchParams.get("videoId") ?? "";
    if (!/^[\da-f-]{36}$/i.test(videoId)) {
      throw new AdminError("Choose a valid video upload to remove.", 400);
    }
    const deleteResponse = await fetch(
      `https://video.bunnycdn.com/library/${encodeURIComponent(libraryId)}/videos/${encodeURIComponent(videoId)}`,
      {
        method: "DELETE",
        headers: { AccessKey: apiKey },
        cache: "no-store",
      },
    );
    if (!deleteResponse.ok && deleteResponse.status !== 404) {
      throw new AdminError(
        `Bunny Stream could not remove the incomplete video (${deleteResponse.status}).`,
        502,
      );
    }
    return NextResponse.json(
      { removed: true },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
