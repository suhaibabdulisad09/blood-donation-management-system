export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";

// The Android app checks this on launch. Apps older than minVersion must
// stop and ask the user to install the latest APK file.
export async function GET() {
  return NextResponse.json({ minVersion: 2, latestVersion: 2 });
}
