// Shared art + renderer for the Perene PWA app icon.
//
// Mark: the approved signature P (white) on a full-bleed logo-green field,
// rasterized to PNG by next/og via an <img> data URI.

import { ImageResponse } from "next/og";
import { createElement as h } from "react";

import { P_MARK_PNG_BASE64 } from "@/lib/brand-mark";

// Logo green from the brand guidelines; the mark itself is white.
const FOREST = "#073B25";

export const ICON_SIZES = [152, 180, 192, 512];

// The approved signature P, cut from the master logo file (lib/brand-mark.js).
export function renderIcon({ size, maskable = false }) {
  const src = `data:image/png;base64,${P_MARK_PNG_BASE64}`;
  // Same proportions as the app icon; maskable leaves room for Android's crop.
  const px = Math.round(size * (maskable ? 0.5 : 0.66));

  return new ImageResponse(
    h(
      "div",
      {
        style: {
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: FOREST,
        },
      },
      h("img", { src, width: px, height: px, alt: "" })
    ),
    { width: size, height: size }
  );
}
