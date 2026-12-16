import { NextRequest, NextResponse } from "next/server";
import {
  AdminError,
  adminSessionCookie,
  assertSameOrigin,
  isAdminSessionValid,
} from "@/lib/admin";
import { uploadBunnyStorageFile } from "@/lib/bunny-storage";

export const runtime = "nodejs";

const imageExtensions: Record<string, string[]> = {
  "image/jpeg": ["jpg", "jpeg"],
  "image/png": ["png"],
  "image/webp": ["webp"],
};
const maxThumbnailSize = 5 * 1024 * 1024;

async function readThumbnailBody(stream: ReadableStream<Uint8Array>) {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let totalSize = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalSize += value.byteLength;
      if (totalSize > maxThumbnailSize) {
        await reader.cancel();
        throw new AdminError("Thumbnail images must be 5 MB or smaller.", 413);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(totalSize);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

function matchesImageSignature(bytes: Uint8Array, contentType: string) {
  if (contentType === "image/jpeg") {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (contentType === "image/png") {
    return (
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  }
  return (
    contentType === "image/webp" &&
    String.fromCharCode(...bytes.subarray(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.subarray(8, 12)) === "WEBP"
  );
}

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    if (!isAdminSessionValid(request.cookies.get(adminSessionCookie)?.value)) {
      throw new AdminError("Sign in to upload thumbnails.", 401);
    }

    const url = new URL(request.url);
    const scope = url.searchParams.get("scope");
    if (scope !== "course" && scope !== "lecture") {
      throw new AdminError("Choose a course or lecture thumbnail.", 400);
    }
    const originalName = url.searchParams.get("fileName")?.trim() ?? "";
    if (!originalName || originalName.length > 180) {
      throw new AdminError("Choose a valid thumbnail image.", 400);
    }
    const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
    const extension = originalName.match(/\.([a-z0-9]+)$/i)?.[1]?.toLowerCase();
    if (
      !imageExtensions[contentType] ||
      !extension ||
      !imageExtensions[contentType].includes(extension)
    ) {
      throw new AdminError("Use a JPG, PNG, or WebP thumbnail image.", 415);
    }
    if (!request.body) {
      throw new AdminError("Choose a thumbnail image to upload.", 400);
    }
    const contentLengthHeader = request.headers.get("content-length");
    const contentLength = contentLengthHeader === null ? null : Number(contentLengthHeader);
    if (contentLength !== null && (!Number.isSafeInteger(contentLength) || contentLength < 1)) {
      throw new AdminError("Choose a valid thumbnail image.", 400);
    }
    if (contentLength !== null && contentLength > maxThumbnailSize) {
      throw new AdminError("Thumbnail images must be 5 MB or smaller.", 413);
    }
    const imageData = await readThumbnailBody(request.body);
    if (imageData.length === 0) {
      throw new AdminError("Choose a thumbnail image to upload.", 400);
    }
    if (imageData.length > maxThumbnailSize) {
      throw new AdminError("Thumbnail images must be 5 MB or smaller.", 413);
    }
    if (!matchesImageSignature(imageData, contentType)) {
      throw new AdminError("The selected file is not a valid JPG, PNG, or WebP image.", 415);
    }
    const imageBody = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(imageData);
        controller.close();
      },
    });

    const thumbnailUrl = await uploadBunnyStorageFile({
      pathPrefix: `thumbnails/${scope}s`,
      originalName,
      contentType,
      body: imageBody,
    });
    return NextResponse.json(
      { thumbnailUrl },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof AdminError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    console.error(
      "Bunny thumbnail upload failed:",
      error instanceof Error ? error.name : "UnknownError",
    );
    return NextResponse.json(
      { message: "Thumbnail upload failed. Check Bunny Storage configuration and retry." },
      { status: 502 },
    );
  }
}
