import { NextRequest, NextResponse } from "next/server";
import {
  AdminError,
  assertSameOrigin,
  markLearnerLectureCompleted,
} from "@/lib/admin";
import { authSessionCookie, getSessionUser } from "@/lib/auth";

export const runtime = "nodejs";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ courseId: string }> },
) {
  try {
    assertSameOrigin(request);
    const user = await getSessionUser(
      request.cookies.get(authSessionCookie)?.value,
    );
    if (!user) {
      throw new AdminError("Sign in to save your course progress.", 401);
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
      typeof body !== "object" ||
      body === null ||
      Array.isArray(body) ||
      !("lectureId" in body) ||
      typeof body.lectureId !== "string" ||
      !body.lectureId.trim() ||
      body.lectureId.length > 120
    ) {
      throw new AdminError("Choose a valid lesson to mark complete.", 400);
    }
    const hasWatchedSeconds = Object.hasOwn(body, "watchedSeconds");
    const hasVideoDurationSeconds = Object.hasOwn(body, "videoDurationSeconds");
    if (hasWatchedSeconds !== hasVideoDurationSeconds) {
      throw new AdminError("Video progress requires both watched time and duration.", 400);
    }
    let watchProgress:
      | { watchedSeconds: number; videoDurationSeconds: number }
      | undefined;
    if (hasWatchedSeconds) {
      if (!("watchedSeconds" in body) || !("videoDurationSeconds" in body)) {
        throw new AdminError("Enter valid watched time for this lesson.", 400);
      }
      const { watchedSeconds, videoDurationSeconds } = body;
      if (
        typeof watchedSeconds !== "number" ||
        !Number.isSafeInteger(watchedSeconds) ||
        watchedSeconds < 0 ||
        watchedSeconds > 86400 ||
        typeof videoDurationSeconds !== "number" ||
        !Number.isSafeInteger(videoDurationSeconds) ||
        videoDurationSeconds < 1 ||
        videoDurationSeconds > 86400
      ) {
        throw new AdminError("Enter valid watched time for this lesson.", 400);
      }
      watchProgress = { watchedSeconds, videoDurationSeconds };
    }
    const { courseId } = await context.params;
    const progress = await markLearnerLectureCompleted(
      user.email,
      courseId,
      body.lectureId,
      watchProgress,
    );
    return NextResponse.json(
      { progress },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof AdminError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    console.error(
      "Learner course progress update failed:",
      error instanceof Error ? error.name : "UnknownError",
    );
    return NextResponse.json(
      { message: "Could not save your course progress." },
      { status: 503 },
    );
  }
}
