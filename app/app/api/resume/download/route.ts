import { NextRequest, NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";
import { connectDB } from "@/lib/db";
import { Resume, Event } from "@/models";
import { downloadFromGridFS } from "@/lib/gridfs";
import { isFeatureEnabled } from "@/lib/data";

export const dynamic = "force-dynamic";

const PDF_FILENAME = "Krithish_Suvarna_Resume.pdf";

export async function GET(req: NextRequest) {
  const enabled = await isFeatureEnabled("resumeDownload");
  if (!enabled) {
    return new NextResponse("Resume download is currently disabled.", {
      status: 404,
    });
  }

  // Record download analytics event
  try {
    await connectDB();
    await Event.create({ type: "resume_download" });
  } catch {}

  try {
    const conn = await connectDB();
    if (conn) {
      // Look for active uploaded resume in MongoDB GridFS
      const activeDoc = await Resume.findOne({ active: true }).lean();
      if (activeDoc?.fileId) {
        const file = await downloadFromGridFS(activeDoc.fileId, "resumes");
        if (file) {
          const readable = new ReadableStream({
            start(controller) {
              file.stream.on("data", (chunk) => controller.enqueue(chunk));
              file.stream.on("end", () => controller.close());
              file.stream.on("error", (err) => controller.error(err));
            },
            cancel() {
              file.stream.destroy();
            },
          });

          return new NextResponse(readable, {
            headers: {
              "Content-Type": "application/pdf",
              "Content-Length": String(file.length),
              "Content-Disposition": `attachment; filename="${PDF_FILENAME}"`,
              "Cache-Control": "no-cache, must-revalidate",
            },
          });
        }
      }
    }
  } catch (err) {
    console.error("Error serving resume from GridFS:", err);
  }

  // Fallback: Serve bundled static resume.pdf from public/ if no PDF is uploaded to DB
  try {
    const fallbackPath = path.join(process.cwd(), "public", "resume.pdf");
    const fileBuffer = await fs.readFile(fallbackPath);
    return new NextResponse(fileBuffer, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Length": String(fileBuffer.length),
        "Content-Disposition": `attachment; filename="${PDF_FILENAME}"`,
        "Cache-Control": "no-cache, must-revalidate",
      },
    });
  } catch {
    return NextResponse.redirect(new URL("/resume", req.url));
  }
}
