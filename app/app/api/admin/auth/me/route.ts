import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const session = await getAdminSession(req);
  if (!session) {
    return NextResponse.json(
      { authenticated: false, error: "Unauthorized" },
      { status: 401 },
    );
  }

  return NextResponse.json({
    authenticated: true,
    email: session.email,
  });
}
