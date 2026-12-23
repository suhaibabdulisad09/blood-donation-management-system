import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Version lock: the old Android APK (v1) is a WebView without our marker in
// its user agent. Block it so users must install the latest APK file (v2+,
// UA contains "BloodDonationApp/2"). Normal browsers and the PWA are not
// Android WebViews ("; wv)") and are never blocked.
export function middleware(req: NextRequest) {
  const ua = req.headers.get("user-agent") ?? "";
  const isAndroidWebView = ua.includes("; wv)");
  const isCurrentApp = ua.includes("BloodDonationApp/2");
  if (isAndroidWebView && !isCurrentApp) {
    const url = req.nextUrl.clone();
    url.pathname = "/update-required";
    url.search = "";
    return NextResponse.rewrite(url);
  }
  return NextResponse.next();
}

export const config = {
  // Page requests only: never block API routes (incl. /api/app-version),
  // Next internals, or static files (manifest, service worker, icons).
  matcher: ["/((?!api/|_next/|favicon.ico|manifest.webmanifest|sw.js|icons/).*)"],
};
