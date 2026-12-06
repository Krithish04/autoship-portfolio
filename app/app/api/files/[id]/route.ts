import { NextRequest, NextResponse } from "next/server";
import { downloadFromGridFS } from "@/lib/gridfs";

const ALLOWED_BUCKETS = new Set(["uploads", "resumes"]);

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const fileId = params.id;
    if (!fileId) {
      return new NextResponse("File ID required", { status: 400 });
    }

    const requestedBucket = req.nextUrl.searchParams.get("bucket");
    const bucket =
      requestedBucket && ALLOWED_BUCKETS.has(requestedBucket)
        ? requestedBucket
        : "uploads";

    const file = await downloadFromGridFS(fileId, bucket);
    if (!file) {
      return new NextResponse("File not found", { status: 404 });
    }

    // Convert Node Readable to Web ReadableStream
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

    const headers: Record<string, string> = {
      "Content-Type": file.contentType,
      "Content-Length": String(file.length),
      "Cache-Control": "public, max-age=31536000, immutable",
    };

    if (bucket === "resumes") {
      const safeName = file.filename.replace(/["\r\n]/g, "");
      headers["Content-Disposition"] = `attachment; filename="${safeName}"`;
    }

    return new NextResponse(readable, { headers });
  } catch (error) {
    console.error("Error retrieving file from GridFS:", error);
    return new NextResponse("Error reading file", { status: 500 });
  }
}
