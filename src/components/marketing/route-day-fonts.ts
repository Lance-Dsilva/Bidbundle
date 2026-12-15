import localFont from "next/font/local";

/** Highway-signage text face for the homepage's route-day world. */
export const overpass = localFont({
  src: [{ path: "../../assets/fonts/overpass/overpass-latin.woff2", weight: "100 900", style: "normal" }],
  variable: "--font-route",
  display: "swap",
});

/** Curb-painted house numbers only. */
export const curbStencil = localFont({
  src: [{ path: "../../assets/fonts/big-shoulders-stencil/big-shoulders-stencil-800-latin.woff2", weight: "800", style: "normal" }],
  variable: "--font-curb",
  display: "swap",
});
