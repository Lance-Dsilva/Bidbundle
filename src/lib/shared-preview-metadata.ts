import type { Metadata } from "next";

/** A fixed public asset URL avoids exposing unlisted tokens to image fetchers. */
export const sharedPreviewMetadata: Pick<Metadata, "openGraph" | "twitter"> = {
  openGraph: {
    title: "Community services | Bundleen",
    description: "Explore shared services with your neighbors. Resident names and addresses stay private.",
    type: "website",
    images: [{ url: "https://bundleen.com/share-preview.png", width: 1200, height: 630, alt: "Bundleen — Better services. Together." }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Community services | Bundleen",
    description: "Explore shared services with your neighbors.",
    images: ["https://bundleen.com/share-preview.png"],
  },
};
