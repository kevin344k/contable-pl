import { NextResponse } from "next/server";
import { getVersionInfo } from "@/lib/version";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json(getVersionInfo(), {
    headers: {
      "Cache-Control": "no-store, max-age=0",
    },
  });
}
