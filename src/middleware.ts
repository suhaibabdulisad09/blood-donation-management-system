import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Version lock: old Android APK (v1) is a WebView without our marker.
// Block only full document navigations from it. Client-side (RSC) requests
// and service-worker fetches may not carry the custom UA marker, so never
// block those — that caused v2 to show the update page on tab clicks.
export function middleware(req: NextRequest) {
  const ua = req.headers.get("user-agent") ?? "";
  const isAndroidWebView = ua.includes("; wv)");
  const m = ua.match(/BloodDonationApp\/(\d+)/);
  const isCurrentApp = !!m && parseInt(m[1], 10) >= 2;
  const isDocument = req.headers.get("sec-fetch-dest") === "document"
    || ((req.headers.get("accept") ?? "").includes("text/html") && !req.headers.get("rsc") && !req.nextUrl.searchParams.has("_rsc"));
  if (isAndroidWebView && !isCurrentApp && isDocument) {
    const url = req.nextUrl.clone();
    url.pathname = "/update-required";
    url.search = "";
    return NextResponse.rewrite(url);
  }
  return NextResponse.next();
}
export const config = {
  matcher: ["/((?!api/|_next/|favicon.ico|manifest.webmanifest|sw.js|icons/).*)"],
};
