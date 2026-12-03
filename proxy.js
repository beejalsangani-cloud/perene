import { NextResponse } from "next/server";

// myperene.com is marketing-only: the product lives in the iOS app.
// The old web-app pages send visitors to the "Get the app" section.
// Kept on purpose: /reset-password (password emails from the app land here),
// /support, /privacy, /terms, /offline, and every /api route (the app's server).
export function proxy(request) {
  const url = new URL("/", request.url);
  url.hash = "get-the-app";
  return NextResponse.redirect(url, 307);
}

export const config = {
  matcher: [
    "/signup/:path*",
    "/login/:path*",
    "/dashboard/:path*",
    "/wardrobe/:path*",
    "/outfits/:path*",
    "/saved/:path*",
    "/quiz/:path*",
    "/welcome/:path*",
  ],
};
