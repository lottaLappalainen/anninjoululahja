import type { MetadataRoute } from "next";

/** "Lisää Koti-valikkoon": opens full screen with the jellyfish icon. Icons: `npm run make-icons`. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Reseptit",
    short_name: "Reseptit",
    description: "Omat reseptit, ostoslistat ja kokkausmuistiinpanot.",
    lang: "fi",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#ffd3e8",
    theme_color: "#ffd3e8",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
