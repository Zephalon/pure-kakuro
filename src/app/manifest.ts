import type { MetadataRoute } from "next";
import { APP_NAME } from "@/i18n/locale";

// Required so the manifest is written to a file in the static export.
export const dynamic = "force-static";

/** The page colour by day, as in the tokens of globals.css. */
const PAPER = "#f4f5f0";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: APP_NAME,
    short_name: APP_NAME,
    description: "Kakuro without distractions.",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: PAPER,
    theme_color: PAPER,
    // The icon fills its square and keeps its content in the safe zone, so it serves both purposes.
    icons: (["any", "maskable"] as const).flatMap((purpose) =>
      [192, 512].map((size) => ({ src: `/icon-${size}.png`, sizes: `${size}x${size}`, type: "image/png", purpose })),
    ),
  };
}
