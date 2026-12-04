import { NextResponse } from "next/server";

// myperene.com is marketing-only: the product lives in the iOS app.
// The old web-app pages send visitors to the "Get the app" section.
// Kept on purpose: /reset-password (password emails from the app land here),
// /support, /privacy, /terms, /offline, and every /api route (the app's server).
export function proxy(request) {
  // Private stats dashboard: password-protected (STATS_PASSWORD in Vercel).
  if (request.nextUrl.pathname.startsWith("/stats")) return guardStats(request);

  const url = new URL("/", request.url);
  url.hash = "get-the-app";
  return NextResponse.redirect(url, 307);
}

function guardStats(request) {
  const password = process.env.STATS_PASSWORD;
  const header = request.headers.get("authorization") ?? "";
  if (password && header.startsWith("Basic ")) {
    const decoded = atob(header.slice(6));
    const given = decoded.slice(decoded.indexOf(":") + 1);
    if (given === password) return NextResponse.next();
  }
  return new NextResponse("Private", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Perene stats"' },
  });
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
    "/stats/:path*",
  ],
};
