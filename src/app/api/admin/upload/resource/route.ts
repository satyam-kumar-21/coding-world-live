import { NextRequest, NextResponse } from "next/server";
import {
  AdminError,
  adminSessionCookie,
  assertSameOrigin,
  createResourceId,
  isAdminSessionValid,
} from "@/lib/admin";
import { uploadBunnyStorageFile } from "@/lib/bunny-storage";

export const runtime = "nodejs";

function errorResponse(error: unknown) {
  if (error instanceof AdminError) {
    return NextResponse.json(
      { message: error.message },
      { status: error.status, headers: { "Cache-Control": "no-store" } },
    );
  }
  console.error(
    "Bunny Storage upload failed:",
    error instanceof Error ? error.name : "UnknownError",
  );
  return NextResponse.json(
    { message: "Resource upload failed. Check Bunny Storage configuration and retry." },
    { status: 502, headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    if (!isAdminSessionValid(request.cookies.get(adminSessionCookie)?.value)) {
      throw new AdminError("Sign in to upload course resources.", 401);
    }

    const url = new URL(request.url);
    const courseId = url.searchParams.get("courseId") ?? "";
    if (!/^[\da-f]{24}$/i.test(courseId)) {
      throw new AdminError("Choose a valid course before uploading resources.", 400);
    }
    const originalName = url.searchParams.get("fileName")?.trim();
    if (!originalName || originalName.length > 180) {
      throw new AdminError("Choose a valid resource file.", 400);
    }
    const contentLength = Number(request.headers.get("content-length") ?? "0");
    if (!request.body || !Number.isFinite(contentLength) || contentLength < 1) {
      throw new AdminError("Choose a resource file to upload.", 400);
    }
    if (contentLength > 25 * 1024 * 1024) {
      throw new AdminError("Resource files must be 25 MB or smaller.", 413);
    }

    const publicUrl = await uploadBunnyStorageFile({
      pathPrefix: courseId,
      originalName,
      contentType:
        request.headers.get("content-type") ?? "application/octet-stream",
      body: request.body,
    });
    return NextResponse.json(
      {
        resource: {
          id: createResourceId(),
          title: originalName.replace(/\.[^.]+$/, ""),
          fileName: originalName,
          url: publicUrl,
        },
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
