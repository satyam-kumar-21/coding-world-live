import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Coding World",
    short_name: "Coding World",
    description: "Learn with clarity. Build with purpose.",
    start_url: "/",
    display: "standalone",
    background_color: "#08090c",
    theme_color: "#08090c",
    icons: [{ src: "/images/favicon.png", sizes: "176x176", type: "image/png", purpose: "any" }],
  };
}
