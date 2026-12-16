import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  addCourseLecture,
  AdminError,
  adminSessionCookie,
  assertSameOrigin,
  isAdminSessionValid,
  setLectureStatus,
  deleteCourseLecture,
  updateCourseLecture,
} from "@/lib/admin";

export const runtime = "nodejs";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function jsonResponse(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

function requireAdmin(request: NextRequest) {
  if (!isAdminSessionValid(request.cookies.get(adminSessionCookie)?.value)) {
    throw new AdminError("Sign in to manage lectures.", 401);
  }
}

function readUpdatedResources(value: unknown) {
  if (!Array.isArray(value) || value.length > 30) {
    throw new AdminError("Provide valid lecture resources.", 400);
  }
  return value.map((resource) => {
    if (
      !isRecord(resource) ||
      typeof resource.id !== "string" ||
      !resource.id ||
      resource.id.length > 128 ||
      typeof resource.title !== "string" ||
      !resource.title.trim() ||
      resource.title.length > 180 ||
      typeof resource.fileName !== "string" ||
      !resource.fileName.trim() ||
      resource.fileName.length > 255 ||
      typeof resource.url !== "string" ||
      resource.url.length > 2000
    ) {
      throw new AdminError("Provide valid lecture resources.", 400);
    }
    let url: string;
    try {
      const parsed = new URL(resource.url);
      if (parsed.protocol !== "https:") throw new Error("HTTPS required");
      url = parsed.toString();
    } catch {
      throw new AdminError("Lecture resource URLs must use HTTPS.", 400);
    }
    return {
      id: resource.id,
      title: resource.title.trim(),
      fileName: resource.fileName.trim(),
      url,
    };
  });
}

function readLecture(body: unknown) {
  if (!isRecord(body)) {
    throw new AdminError("Invalid lecture details.", 400);
  }
  const values = body;
  if (
    typeof values.title !== "string" ||
    !values.title.trim() ||
    values.title.length > 120 ||
    (values.description !== undefined &&
      (typeof values.description !== "string" ||
        values.description.length > 2000)) ||
    (values.durationSeconds !== undefined &&
      (typeof values.durationSeconds !== "number" ||
        !Number.isSafeInteger(values.durationSeconds) ||
        values.durationSeconds < 1 ||
        values.durationSeconds > 86400)) ||
    (values.moduleId !== undefined &&
      (typeof values.moduleId !== "string" ||
        !values.moduleId ||
        values.moduleId.length > 128)) ||
    (values.videoId !== undefined &&
      (typeof values.videoId !== "string" || !values.videoId)) ||
    (values.videoUrl !== undefined &&
      (typeof values.videoUrl !== "string" ||
        !values.videoUrl.startsWith("https://"))) ||
    (values.videoId === undefined) !== (values.videoUrl === undefined) ||
    (values.thumbnailUrl !== undefined &&
      (typeof values.thumbnailUrl !== "string" ||
        !values.thumbnailUrl.startsWith("https://"))) ||
    (values.resources !== undefined &&
      (!Array.isArray(values.resources) ||
        values.resources.length > 30 ||
        values.resources.some(
      (item) =>
        typeof item !== "object" ||
        item === null ||
        typeof item.id !== "string" ||
        typeof item.title !== "string" ||
        typeof item.fileName !== "string" ||
        typeof item.url !== "string" ||
        !item.url.startsWith("https://"),
        )))
  ) {
    throw new AdminError("Enter a valid lecture title and optional details.", 400);
  }
  const resources = Array.isArray(values.resources) ? values.resources.map((item) => {
    const resource = item as Record<string, unknown>;
    if (
      typeof resource.id !== "string" ||
      typeof resource.title !== "string" ||
      typeof resource.fileName !== "string" ||
      typeof resource.url !== "string"
    ) {
      throw new AdminError("Enter valid lecture resources.", 400);
    }
    return {
      id: resource.id,
      title: resource.title,
      fileName: resource.fileName,
      url: resource.url,
    };
  }) : [];
  return {
    id: randomUUID(),
    ...(typeof values.moduleId === "string" ? { moduleId: values.moduleId } : {}),
    title: values.title.trim(),
    ...(typeof values.description === "string" && values.description.trim()
      ? { description: values.description.trim() }
      : {}),
    ...(typeof values.durationSeconds === "number"
      ? { durationSeconds: values.durationSeconds }
      : {}),
    ...(typeof values.videoId === "string" ? { videoId: values.videoId } : {}),
    ...(typeof values.videoUrl === "string" ? { videoUrl: values.videoUrl } : {}),
    ...(typeof values.thumbnailUrl === "string"
      ? { thumbnailUrl: values.thumbnailUrl }
      : {}),
    resources,
    status: "inactive" as const,
  };
}

function readLectureUpdate(body: unknown) {
  if (!isRecord(body)) {
    throw new AdminError("Invalid lecture details.", 400);
  }
  if (
    typeof body.title !== "string" ||
    !body.title.trim() ||
    body.title.length > 120 ||
    (body.description !== undefined &&
      (typeof body.description !== "string" ||
        body.description.length > 2000))
  ) {
    throw new AdminError("Enter a valid lecture title.", 400);
  }

  const hasVideoId = Object.hasOwn(body, "videoId");
  const hasVideoUrl = Object.hasOwn(body, "videoUrl");
  if (hasVideoId !== hasVideoUrl) {
    throw new AdminError("Provide both a replacement video ID and URL.", 400);
  }
  let videoId: string | undefined;
  let videoUrl: string | undefined;
  if (hasVideoId) {
    if (
      typeof body.videoId !== "string" ||
      !body.videoId ||
      body.videoId.length > 200 ||
      typeof body.videoUrl !== "string" ||
      body.videoUrl.length > 2000
    ) {
      throw new AdminError("Enter valid replacement video details.", 400);
    }
    try {
      const parsed = new URL(body.videoUrl);
      if (parsed.protocol !== "https:") throw new Error("HTTPS required");
      videoId = body.videoId;
      videoUrl = parsed.toString();
    } catch {
      throw new AdminError("The replacement video URL must use HTTPS.", 400);
    }
  }

  let thumbnailUrl: string | null | undefined;
  if (Object.hasOwn(body, "thumbnailUrl")) {
    if (typeof body.thumbnailUrl !== "string" || body.thumbnailUrl.length > 2000) {
      throw new AdminError("Enter a valid lecture thumbnail URL.", 400);
    }
    if (body.thumbnailUrl === "") {
      thumbnailUrl = null;
    } else {
      try {
        const parsed = new URL(body.thumbnailUrl);
        if (parsed.protocol !== "https:") throw new Error("HTTPS required");
        thumbnailUrl = parsed.toString();
      } catch {
        throw new AdminError("Lecture thumbnail URL must use HTTPS.", 400);
      }
    }
  }
  let resources: { id: string; title: string; fileName: string; url: string }[] | undefined;
  if (Object.hasOwn(body, "resources")) {
    resources = readUpdatedResources(body.resources);
  }
  let durationSeconds: number | undefined;
  if (Object.hasOwn(body, "durationSeconds")) {
    if (
      typeof body.durationSeconds !== "number" ||
      !Number.isSafeInteger(body.durationSeconds) ||
      body.durationSeconds < 1 ||
      body.durationSeconds > 86400
    ) {
      throw new AdminError("Enter a valid lecture duration.", 400);
    }
    durationSeconds = body.durationSeconds;
  }
  return {
    title: body.title.trim(),
    ...(typeof body.description === "string"
      ? { description: body.description.trim() }
      : {}),
    ...(videoId && videoUrl ? { videoId, videoUrl } : {}),
    ...(thumbnailUrl !== undefined ? { thumbnailUrl } : {}),
    ...(resources !== undefined ? { resources } : {}),
    ...(durationSeconds !== undefined ? { durationSeconds } : {}),
  };
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ courseId: string }> },
) {
  try {
    assertSameOrigin(request);
    requireAdmin(request);
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new AdminError("Request body must be valid JSON.", 400);
    }
    const lecture = readLecture(body);
    const { courseId } = await context.params;
    await addCourseLecture(courseId, lecture);
    return jsonResponse({ lecture }, 201);
  } catch (error) {
    if (error instanceof AdminError) {
      return jsonResponse({ message: error.message }, error.status);
    }
    console.error(
      "Admin lecture creation failed:",
      error instanceof Error ? error.name : "UnknownError",
    );
    return jsonResponse({ message: "Could not save the lecture." }, 503);
  }
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ courseId: string }> },
) {
  try {
    assertSameOrigin(request);
    requireAdmin(request);
    if (!request.headers.get("content-type")?.startsWith("application/json")) {
      throw new AdminError("Request must use JSON.", 415);
    }
    const lengthHeader = request.headers.get("content-length");
    const length = lengthHeader === null ? null : Number(lengthHeader);
    if (length !== null && (!Number.isSafeInteger(length) || length < 1)) {
      throw new AdminError("Request body must be valid JSON.", 400);
    }
    if (length !== null && length > 65_536) {
      throw new AdminError("Request is too large.", 413);
    }
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new AdminError("Request body must be valid JSON.", 400);
    }
    if (
      !isRecord(body) ||
      typeof body.lectureId !== "string" ||
      !body.lectureId ||
      body.lectureId.length > 128
    ) {
      throw new AdminError("Choose a lecture to update.", 400);
    }
    const details = readLectureUpdate(body);
    const { courseId } = await context.params;
    await updateCourseLecture(courseId, body.lectureId, details);
    return jsonResponse({ updated: true });
  } catch (error) {
    if (error instanceof AdminError) {
      return jsonResponse({ message: error.message }, error.status);
    }
    console.error(
      "Admin lecture details update failed:",
      error instanceof Error ? error.name : "UnknownError",
    );
    return jsonResponse({ message: "Could not update lecture details." }, 503);
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ courseId: string }> },
) {
  try {
    assertSameOrigin(request);
    requireAdmin(request);
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new AdminError("Request body must be valid JSON.", 400);
    }
    if (
      !isRecord(body) ||
      typeof body.lectureId !== "string" ||
      (body.status !== "active" && body.status !== "inactive")
    ) {
      throw new AdminError("Choose a lecture and active or inactive status.", 400);
    }
    const { courseId } = await context.params;
    await setLectureStatus(courseId, body.lectureId, body.status);
    return jsonResponse({ updated: true });
  } catch (error) {
    if (error instanceof AdminError) {
      return jsonResponse({ message: error.message }, error.status);
    }
    console.error(
      "Admin lecture update failed:",
      error instanceof Error ? error.name : "UnknownError",
    );
    return jsonResponse({ message: "Could not update the lecture." }, 503);
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ courseId: string }> },
) {
  try {
    assertSameOrigin(request);
    requireAdmin(request);
    const lectureId = new URL(request.url).searchParams.get("lectureId")?.trim();
    if (!lectureId || lectureId.length > 128) {
      throw new AdminError("Choose a valid lecture to delete.", 400);
    }
    const { courseId } = await context.params;
    await deleteCourseLecture(courseId, lectureId);
    return jsonResponse({ deleted: true });
  } catch (error) {
    if (error instanceof AdminError) {
      return jsonResponse({ message: error.message }, error.status);
    }
    console.error(
      "Admin lecture deletion failed:",
      error instanceof Error ? error.name : "UnknownError",
    );
    return jsonResponse({ message: "Could not delete the lecture." }, 503);
  }
}
