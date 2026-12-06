import { NextResponse } from "next/server";

// Allow the GitHub Pages status dashboard to poll /api/health from the browser
const corsHeaders = {
  "Access-Control-Allow-Origin": process.env.DASHBOARD_ORIGIN || "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export async function GET() {
  return NextResponse.json(
    {
      status: "ok",
      version: process.env.APP_VERSION || "dev",
    },
    { status: 200, headers: corsHeaders },
  );
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: corsHeaders });
}
