import type { Metadata, Viewport } from "next";
import { SiteChrome } from "@/components/layout/site-chrome";
import { siteConfig } from "@/lib/site";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: {
    default: "Coding World | Learn Web Development, Programming & AI",
    template: "%s | Coding World",
  },
  description:
    "Explore developer roadmaps, programming resources, web development, and AI learning with Coding World.",
  applicationName: siteConfig.name,
  authors: [{ name: siteConfig.name, url: siteConfig.url }],
  creator: siteConfig.name,
  publisher: siteConfig.name,
  keywords: [
    "learn web development",
    "programming education",
    "developer roadmaps",
    "full-stack development",
    "backend development",
    "JavaScript learning",
    "app development",
    "generative AI",
    "Coding World",
  ],
  openGraph: {
    type: "website",
    siteName: siteConfig.name,
    title: "Learn Web Development, Programming & AI | Coding World",
    description:
      "Build practical technology skills with developer roadmaps, programming courses, and learning resources from Coding World.",
    url: siteConfig.url,
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "Coding World — learn web development, programming, and AI" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Learn Web Development, Programming & AI | Coding World",
    description:
      "Build practical technology skills with developer roadmaps, programming courses, and learning resources from Coding World.",
    images: ["/opengraph-image"],
  },
  icons: { icon: "/images/favicon.png" },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#08090c",
  colorScheme: "dark",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: siteConfig.name,
      url: siteConfig.url,
      logo: `${siteConfig.url}/images/logo.webp`,
      founder: { "@type": "Person", name: siteConfig.founder },
      sameAs: siteConfig.socialLinks.map(({ href }) => href),
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: siteConfig.name,
      url: siteConfig.url,
    },
  ];

  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#main-content">
          Skip to content
        </a>
        <SiteChrome>{children}</SiteChrome>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
      </body>
    </html>
  );
}
