import "server-only";

import { randomUUID } from "node:crypto";
import { AdminError } from "@/lib/admin";

type UploadBunnyStorageFile = {
  pathPrefix: string;
  originalName: string;
  contentType: string;
  body: ReadableStream<Uint8Array>;
};

function getStorageConfig() {
  const zone = process.env.BUNNY_STORAGE_ZONE;
  const storageKey = process.env.BUNNY_STORAGE_API_KEY;
  const storageHost = process.env.BUNNY_STORAGE_HOST;
  const cdnUrl = process.env.BUNNY_STORAGE_CDN_URL;
  if (!zone || !storageKey || !storageHost || !cdnUrl) {
    throw new AdminError(
      "Bunny Storage is not configured. Set its zone, API key, host, and CDN URL.",
      503,
    );
  }
  if (!/^[a-z0-9.-]+$/i.test(storageHost)) {
    throw new AdminError("BUNNY_STORAGE_HOST must be a hostname.", 503);
  }
  let publicBase: URL;
  try {
    publicBase = new URL(cdnUrl);
  } catch {
    throw new AdminError("BUNNY_STORAGE_CDN_URL must be a valid HTTPS URL.", 503);
  }
  if (publicBase.protocol !== "https:") {
    throw new AdminError("BUNNY_STORAGE_CDN_URL must use HTTPS.", 503);
  }
  return { zone, storageKey, storageHost, publicBase };
}

function safeExtension(name: string) {
  const extension = name.match(/\.([a-z0-9]{1,10})$/i)?.[1];
  return extension ? `.${extension.toLowerCase()}` : "";
}

export async function uploadBunnyStorageFile({
  pathPrefix,
  originalName,
  contentType,
  body,
}: UploadBunnyStorageFile) {
  const { zone, storageKey, storageHost, publicBase } = getStorageConfig();
  const objectName = `${pathPrefix}/${randomUUID()}${safeExtension(originalName)}`;
  const storageUrl = `https://${storageHost}/${encodeURIComponent(zone)}/${objectName
    .split("/")
    .map(encodeURIComponent)
    .join("/")}`;
  const uploadInit = {
    method: "PUT",
    headers: {
      AccessKey: storageKey,
      "Content-Type": contentType,
    },
    body,
    duplex: "half" as const,
    cache: "no-store" as const,
  } satisfies RequestInit & { duplex: "half" };
  const response = await fetch(storageUrl, uploadInit);
  if (!response.ok) {
    if (response.status === 401) {
      throw new AdminError(
        "Bunny Storage rejected the upload (401). Check that BUNNY_STORAGE_API_KEY is the Storage Zone password, BUNNY_STORAGE_ZONE is the zone name, and BUNNY_STORAGE_HOST matches the zone's region.",
        502,
      );
    }
    throw new AdminError(
      `Bunny Storage rejected the upload (${response.status}).`,
      502,
    );
  }
  return `${publicBase.toString().replace(/\/+$/, "")}/${objectName
    .split("/")
    .map(encodeURIComponent)
    .join("/")}`;
}
