import type { Metadata } from "next";
import { siteConfig } from "@/lib/site";

type PageMetadata = {
  title: string;
  description: string;
  path: string;
  noIndex?: boolean;
  keywords?: string[];
  image?: string;
  openGraphType?: "website" | "article";
};

export function createPageMetadata({
  title,
  description,
  path,
  noIndex = false,
  keywords,
  image,
  openGraphType = "website",
}: PageMetadata): Metadata {
  const canonical = new URL(path, siteConfig.url).toString();
  const imageUrl = new URL(image ?? "/opengraph-image", siteConfig.url).toString();

  return {
    title: { absolute: title },
    description,
    ...(keywords ? { keywords } : {}),
    robots: {
      index: !noIndex,
      follow: !noIndex,
      googleBot: {
        index: !noIndex,
        follow: !noIndex,
        "max-image-preview": "large",
        "max-snippet": -1,
        "max-video-preview": -1,
      },
    },
    alternates: { canonical },
    openGraph: {
      type: openGraphType,
      url: canonical,
      siteName: siteConfig.name,
      title,
      description,
      images: [{ url: imageUrl, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [imageUrl],
    },
  };
}
