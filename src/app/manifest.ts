import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "My Miracle Pay",
    short_name: "Miracle Pay",
    description: "Reloads and bill payments in Sri Lanka",
    start_url: "/",
    display: "standalone",
    background_color: "#f3f6fb",
    theme_color: "#001749",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
