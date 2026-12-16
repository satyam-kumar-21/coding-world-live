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
    "Bunny Stream upload failed:",
    error instanceof Error ? error.name : "UnknownError",
  );
  return NextResponse.json(
    { message: "Video upload failed. Check Bunny Stream configuration and retry." },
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

    const title = new URL(request.url).searchParams.get("title")?.trim();
    if (!title || title.length > 120) {
      throw new AdminError("Enter a valid lecture title.", 400);
    }
    const contentLength = Number(request.headers.get("content-length") ?? "0");
    if (!request.body || !Number.isFinite(contentLength) || contentLength < 1) {
      throw new AdminError("Choose a video file to upload.", 400);
    }
    const contentType = request.headers.get("content-type") ?? "";
    if (!contentType.startsWith("video/")) {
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
    try {
      const uploadInit = {
        method: "PUT",
        headers: {
          AccessKey: apiKey,
          "Content-Type": contentType,
        },
        body: request.body,
        duplex: "half" as const,
        cache: "no-store" as const,
      } satisfies RequestInit & { duplex: "half" };
      const uploadResponse = await fetch(
        `${baseUrl}/videos/${encodeURIComponent(videoId)}`,
        uploadInit,
      );
      if (!uploadResponse.ok) {
        throw new AdminError(
          `Bunny Stream rejected the video upload (${uploadResponse.status}).`,
          502,
        );
      }
    } catch (error) {
      try {
        const cleanupResponse = await fetch(
          `${baseUrl}/videos/${encodeURIComponent(videoId)}`,
          {
            method: "DELETE",
            headers: { AccessKey: apiKey },
            cache: "no-store",
          },
        );
        if (!cleanupResponse.ok) {
          console.error(
            "Bunny Stream could not clean up an incomplete video:",
            cleanupResponse.status,
          );
        }
      } catch (cleanupError) {
        console.error(
          "Bunny Stream cleanup failed:",
          cleanupError instanceof Error ? cleanupError.name : "UnknownError",
        );
      }
      throw error;
    }

    const playbackUrl = `https://iframe.mediadelivery.net/embed/${encodeURIComponent(libraryId)}/${encodeURIComponent(videoId)}`;
    return NextResponse.json(
      { videoId, videoUrl: playbackUrl },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
